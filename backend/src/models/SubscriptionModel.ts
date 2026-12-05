import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../database/prisma";
import { AppError } from "../utils/AppError";
import { MAX_TIERS_PER_CREATOR } from "../services/plan";

export type SubscriptionStatus = "active" | "paused" | "cancelled";
export type SubscriptionOrigin = "reminder" | "psp_mock";

export const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ["active", "paused", "cancelled"];

/** Um "mês" de assinatura = 30 dias (documentado na UI e nos e-mails). */
export const SUBSCRIPTION_PERIOD_DAYS = 30;

export function nextDueDate(from: Date = new Date()): Date {
  return new Date(from.getTime() + SUBSCRIPTION_PERIOD_DAYS * 24 * 60 * 60 * 1000);
}

const withSupporter = { supporter: true } satisfies Prisma.SubscriptionInclude;
const withTierSupporter = { supporter: true, tier: true } satisfies Prisma.SubscriptionInclude;

export type SubscriptionWithSupporter = Prisma.SubscriptionGetPayload<{ include: typeof withSupporter }>;
export type TierWithCount = Prisma.SubscriptionTierGetPayload<{ include: { _count: { select: { subscriptions: true } } } }>;

export interface TierData {
  id: string;
  creatorId: string;
  name: string;
  amountCents: number;
  benefits: string[];
  position: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function parseBenefits(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((b): b is string => typeof b === "string") : [];
  } catch {
    return [];
  }
}

function toTierData(tier: Prisma.SubscriptionTierGetPayload<Record<string, never>>): TierData {
  return { ...tier, benefits: parseBenefits(tier.benefits) };
}

export interface CreateTierInput {
  name: string;
  amountCents: number;
  benefits?: string[];
}

export interface UpdateTierInput {
  name?: string;
  amountCents?: number;
  benefits?: string[];
  active?: boolean;
}

export interface CreateSubscriptionInput {
  creatorId: string;
  tierId: string;
  supporterName?: string | null;
  supporterEmail: string;
  origin: SubscriptionOrigin;
}

/**
 * Recorrência — "café todo mês" (P1-2).
 *
 * O criador define até 3 tiers (recurso Pro). O apoiador assina sem
 * criar conta; o e-mail dele é obrigatório porque é o canal do lembrete
 * mensal. No modo direto NÃO há cobrança automática: a assinatura é um
 * compromisso + lembrete mensal (ver services/recurrence.ts). No modo
 * PSP (mock), a primeira cobrança é criada junto (ver services/psp.ts).
 */
export const SubscriptionModel = {
  // ---- Tiers ----

  async listTiersForCreator(creatorId: string): Promise<TierData[]> {
    const tiers = await prisma.subscriptionTier.findMany({ where: { creatorId }, orderBy: { position: "asc" } });
    return tiers.map(toTierData);
  },

  async listPublicTiers(creatorId: string): Promise<TierData[]> {
    const tiers = await prisma.subscriptionTier.findMany({ where: { creatorId, active: true }, orderBy: { position: "asc" } });
    return tiers.map(toTierData);
  },

  async findTierForCreator(id: string, creatorId: string) {
    const tier = await prisma.subscriptionTier.findFirst({ where: { id, creatorId } });
    return tier ? toTierData(tier) : null;
  },

  async createTier(creatorId: string, input: CreateTierInput): Promise<TierData> {
    const activeCount = await prisma.subscriptionTier.count({ where: { creatorId, active: true } });
    if (activeCount >= MAX_TIERS_PER_CREATOR) {
      throw new AppError(`Você já tem ${MAX_TIERS_PER_CREATOR} planos mensais ativos. Desative um para criar outro.`, 403);
    }
    const position = await prisma.subscriptionTier.count({ where: { creatorId } });
    const tier = await prisma.subscriptionTier.create({
      data: {
        creatorId,
        name: input.name.trim(),
        amountCents: input.amountCents,
        benefits: JSON.stringify(input.benefits ?? []),
        position,
      },
    });
    return toTierData(tier);
  },

  async updateTier(id: string, creatorId: string, input: UpdateTierInput): Promise<TierData | null> {
    const current = await prisma.subscriptionTier.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    if (input.active === true) {
      const activeCount = await prisma.subscriptionTier.count({ where: { creatorId, active: true, id: { not: id } } });
      if (activeCount >= MAX_TIERS_PER_CREATOR) {
        throw new AppError(`Você já tem ${MAX_TIERS_PER_CREATOR} planos mensais ativos. Desative um para reativar este.`, 403);
      }
    }
    const updated = await prisma.subscriptionTier.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.amountCents !== undefined ? { amountCents: input.amountCents } : {}),
        ...(input.benefits !== undefined ? { benefits: JSON.stringify(input.benefits) } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });
    return toTierData(updated);
  },

  /**
   * Apagar um tier desativa (não apaga de verdade): as assinaturas
   * existentes continuam valendo com o retrato do tier (tierName/valor).
   */
  async deactivateTier(id: string, creatorId: string): Promise<TierData | null> {
    const current = await prisma.subscriptionTier.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    const updated = await prisma.subscriptionTier.update({ where: { id }, data: { active: false } });
    return toTierData(updated);
  },

  // ---- Assinaturas ----

  /**
   * Cria a assinatura. Com o mesmo e-mail + tier já ativo, devolve a
   * assinatura existente sem criar outra (anti-duplicação).
   */
  async create(input: CreateSubscriptionInput): Promise<{ subscription: SubscriptionWithSupporter; duplicate: boolean; tier: TierData }> {
    const tier = await prisma.subscriptionTier.findFirst({ where: { id: input.tierId, creatorId: input.creatorId, active: true } });
    if (!tier) throw new AppError("Plano mensal não encontrado ou inativo", 404);
    const tierData = toTierData(tier);

    const name = input.supporterName?.trim() || null;
    const email = input.supporterEmail.trim().toLowerCase();

    const subscription = await prisma.$transaction(async (tx) => {
      let supporterId: string | null = null;
      const existingSupporter = await tx.supporter.findFirst({ where: { name, email } });
      if (existingSupporter) supporterId = existingSupporter.id;
      else supporterId = (await tx.supporter.create({ data: { name, email } })).id;

      const existingActive = await tx.subscription.findFirst({
        where: { creatorId: input.creatorId, tierId: tier.id, supporterId, status: "active" },
        include: withSupporter,
      });
      if (existingActive) return { subscription: existingActive, duplicate: true };

      const created = await tx.subscription.create({
        data: {
          creatorId: input.creatorId,
          tierId: tier.id,
          supporterId,
          tierName: tier.name,
          amountCents: tier.amountCents,
          status: "active",
          origin: input.origin,
          nextDueAt: nextDueDate(),
          cancelToken: crypto.randomBytes(32).toString("hex"),
        },
        include: withSupporter,
      });
      return { subscription: created, duplicate: false };
    });
    return { ...subscription, tier: tierData };
  },

  listForCreator(creatorId: string) {
    return prisma.subscription.findMany({
      where: { creatorId },
      include: withTierSupporter,
      orderBy: { createdAt: "desc" },
    });
  },

  findByCancelToken(cancelToken: string) {
    return prisma.subscription.findUnique({ where: { cancelToken }, include: withSupporter });
  },

  findForCreator(id: string, creatorId: string) {
    return prisma.subscription.findFirst({ where: { id, creatorId }, include: withSupporter });
  },

  /** Cancelamento: vale para ativa ou pausada; já cancelada não muda. */
  async cancel(id: string, creatorId?: string) {
    const current = await prisma.subscription.findFirst({
      where: creatorId ? { id, creatorId } : { id },
    });
    if (!current || current.status === "cancelled") return null;
    return prisma.subscription.update({
      where: { id },
      data: { status: "cancelled", cancelledAt: new Date() },
      include: withSupporter,
    });
  },

  async pause(id: string, creatorId: string) {
    const current = await prisma.subscription.findFirst({ where: { id, creatorId } });
    if (!current || current.status !== "active") return null;
    return prisma.subscription.update({ where: { id }, data: { status: "paused" }, include: withSupporter });
  },

  async resume(id: string, creatorId: string) {
    const current = await prisma.subscription.findFirst({ where: { id, creatorId } });
    if (!current || current.status !== "paused") return null;
    return prisma.subscription.update({ where: { id }, data: { status: "active" }, include: withSupporter });
  },

  /** Avança a próxima data em 1 mês (30 dias) após lembrete/cobrança. */
  async advanceNextDue(id: string) {
    const current = await prisma.subscription.findUnique({ where: { id } });
    if (!current) return null;
    return prisma.subscription.update({
      where: { id },
      data: { nextDueAt: nextDueDate(current.nextDueAt) },
      include: withSupporter,
    });
  },

  /** Contagem de assinantes ativos (para o painel e o /explorar futuro). */
  countActive(creatorId: string) {
    return prisma.subscription.count({ where: { creatorId, status: "active" } });
  },
};
