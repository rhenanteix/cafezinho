import { Prisma } from "@prisma/client";
import { prisma } from "../database/prisma";
import type { Attribution } from "../utils/attribution";

export type SupportStatus = "pending" | "confirmed" | "failed";

export const SUPPORT_STATUSES: SupportStatus[] = ["pending", "confirmed", "failed"];

/** Texto pronto do agradecimento em 1 clique (o criador pode escrever o próprio). */
export const DEFAULT_THANK_MESSAGE = "Obrigado pelo café! Você fez meu dia.";

const withSupporter = { supporter: true } satisfies Prisma.SupportInclude;

export type SupportWithSupporter = Prisma.SupportGetPayload<{ include: typeof withSupporter }>;

export interface CreateSupportInput {
  creatorId: string;
  amountCents: number;
  supporterName?: string | null;
  supporterEmail?: string | null;
  message?: string | null;
  showPublic?: boolean;
  paymentLinkId?: string | null;
  goalId?: string | null;
  /** Campanha (Fase 6 — P2-4): o apoio pode contar para uma campanha. */
  campaignId?: string | null;
  /** Assinatura mensal que originou o apoio (Fase 5 — P1-2/P1-3). */
  subscriptionId?: string | null;
  idempotencyKey?: string | null;
  source?: string;
  /** Origem do apoio (UTM/referrer) — vai para o analytics (Fase 3). */
  attribution?: Attribution;
}

/**
 * Apoios (P0-2). O apoiador nunca tem conta: ele só diz que pagou
 * ("já paguei") e o criador confirma o recebimento no painel.
 * `pending` é o status padrão; só `confirmed` conta como apoio recebido.
 */
export const SupportModel = {
  /**
   * Cria um apoio. Com `idempotencyKey` repetida, devolve o apoio original
   * sem criar outro (anti-duplicação: duplo clique, reenvio, retry).
   * O apoiador é criado/reutilizado por (nome, e-mail).
   */
  async create(input: CreateSupportInput): Promise<{ support: SupportWithSupporter; duplicate: boolean }> {
    if (input.idempotencyKey) {
      const existing = await prisma.support.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: withSupporter,
      });
      if (existing) return { support: existing, duplicate: true };
    }

    const name = input.supporterName?.trim() || null;
    const email = input.supporterEmail?.trim().toLowerCase() || null;

    try {
      const support = await prisma.$transaction(async (tx) => {
      let supporterId: string | null = null;
      if (name || email) {
        const existing = await tx.supporter.findFirst({ where: { name, email } });
        if (existing) supporterId = existing.id;
        else supporterId = (await tx.supporter.create({ data: { name, email } })).id;
      }
      const created = await tx.support.create({
        data: {
          creatorId: input.creatorId,
          supporterId,
          amountCents: input.amountCents,
          message: input.message?.trim() || null,
          status: "pending",
          source: input.source ?? "pix_direct",
          paymentLinkId: input.paymentLinkId ?? null,
          goalId: input.goalId ?? null,
          campaignId: input.campaignId ?? null,
          subscriptionId: input.subscriptionId ?? null,
          showPublic: input.showPublic ?? true,
          idempotencyKey: input.idempotencyKey ?? null,
        },
        include: withSupporter,
      });
      await tx.event.create({
        data: {
          type: "support_created",
          creatorId: input.creatorId,
          supportId: created.id,
          paymentLinkId: input.paymentLinkId ?? null,
          utmSource: input.attribution?.utmSource ?? null,
          utmMedium: input.attribution?.utmMedium ?? null,
          utmCampaign: input.attribution?.utmCampaign ?? null,
          referrer: input.attribution?.referrer ?? null,
        },
      });
      return created;
      });
      return { support, duplicate: false };
    } catch (err) {
      // Corrida: outro envio com a mesma idempotencyKey criou o apoio entre
      // o findUnique acima e o create — devolve o original como duplicata.
      if (input.idempotencyKey && err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const existing = await prisma.support.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: withSupporter });
        if (existing) return { support: existing, duplicate: true };
      }
      throw err;
    }
  },

  /** Feed do criador (painel): todos os apoios, mais recentes primeiro. */
  listForCreator(creatorId: string) {
    return prisma.support.findMany({
      where: { creatorId },
      include: withSupporter,
      orderBy: { createdAt: "desc" },
    });
  },

  /** Feed público ("últimos cafés"): só confirmados, com exibição consentida. */
  listPublic(creatorId: string) {
    return prisma.support.findMany({
      where: { creatorId, status: "confirmed", showPublic: true },
      include: withSupporter,
      orderBy: { createdAt: "desc" },
      take: 20,
    });
  },

  findForCreator(id: string, creatorId: string) {
    return prisma.support.findFirst({ where: { id, creatorId }, include: withSupporter });
  },

  /**
   * Confirma (o criador viu o Pix cair) ou rejeita um apoio pendente.
   * Só sai de `pending`; apoio já decidido não muda de status.
   */
  async decide(id: string, creatorId: string, status: Exclude<SupportStatus, "pending">, showPublic?: boolean) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.support.findFirst({ where: { id, creatorId } });
      if (!current || current.status !== "pending") return null;
      const updated = await tx.support.update({
        where: { id },
        data: { status, ...(showPublic !== undefined ? { showPublic } : {}) },
        include: withSupporter,
      });
      if (status === "confirmed") {
        await tx.event.create({ data: { type: "support_confirmed", creatorId, supportId: id } });
      }
      return updated;
    });
  },

  /**
   * Marca a origem do apoio (Fase 5 — P1-3): quando o webhook do PSP
   * confirma um apoio que nasceu como "já paguei" direto, a origem vira
   * "psp_mock" — é assim que a receita confirmada via PSP se separa da
   * confirmada manualmente no painel.
   */
  async setSource(id: string, creatorId: string, source: string) {
    const current = await prisma.support.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    return prisma.support.update({ where: { id }, data: { source }, include: withSupporter });
  },

  /**
   * Totais do painel: só apoios confirmados somam como "recebido".
   * A Fase 5 (P1-3) separa a receita confirmada por origem: "pix_direct"
   * (o criador confirmou manualmente que o Pix caiu) e "psp_mock"
   * (confirmação automática via webhook do PSP simulado).
   */
  async totals(creatorId: string) {
    const [confirmed, pendingCount, pspConfirmed] = await Promise.all([
      prisma.support.aggregate({
        where: { creatorId, status: "confirmed" },
        _count: { _all: true },
        _sum: { amountCents: true },
      }),
      prisma.support.count({ where: { creatorId, status: "pending" } }),
      prisma.support.aggregate({
        where: { creatorId, status: "confirmed", source: "psp_mock" },
        _count: { _all: true },
        _sum: { amountCents: true },
      }),
    ]);
    return {
      confirmedCount: confirmed._count._all,
      confirmedAmountCents: confirmed._sum.amountCents ?? 0,
      pendingCount,
      confirmedPspCount: pspConfirmed._count._all,
      confirmedPspAmountCents: pspConfirmed._sum.amountCents ?? 0,
    };
  },

  /**
   * Agradecimento em 1 clique (P0-4): só para apoio confirmado — agradecer
   * um apoio que ainda não caiu não faz sentido. Sem mensagem, usa o
   * texto pronto. Agradecer de novo atualiza o texto (e a data).
   */
  async thank(id: string, creatorId: string, message?: string | null) {
    const current = await prisma.support.findFirst({ where: { id, creatorId } });
    if (!current || current.status !== "confirmed") return null;
    const thankMessage = message?.trim() || DEFAULT_THANK_MESSAGE;
    return prisma.support.update({
      where: { id },
      data: { thankedAt: new Date(), thankMessage },
      include: withSupporter,
    });
  },

  /**
   * Ocultar/exibir a mensagem no mural público (P0-4). Vale para qualquer
   * status — o mural só mostra confirmados, então ocultar um pendente
   * só tem efeito quando ele for confirmado.
   */
  async setVisibility(id: string, creatorId: string, showPublic: boolean) {
    const current = await prisma.support.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    return prisma.support.update({
      where: { id },
      data: { showPublic },
      include: withSupporter,
    });
  },
};
