import crypto from "node:crypto";
import { prisma } from "../database/prisma";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";

/**
 * Webhook do criador (Fase 6 — P2-5): o criador cadastra uma URL e os
 * eventos que quer receber; a plataforma faz um POST JSON assinado com
 * HMAC-SHA256 (cabeçalho x-cafezinho-signature) a cada evento.
 *
 * Eventos: "support_confirmed" (apoio confirmado), "goal_reached"
 * (meta batida) e "subscription_created" (nova assinatura mensal).
 * O corpo é { event, createdAt, data } — "data" varia por evento.
 * A entrega nunca quebra o fluxo principal: falha vira só log + o
 * código HTTP guardado em lastStatus (para o criador ver no painel).
 */

export const CREATOR_WEBHOOK_EVENTS = ["support_confirmed", "goal_reached", "subscription_created"] as const;
export type CreatorWebhookEvent = (typeof CREATOR_WEBHOOK_EVENTS)[number];

export const CREATOR_WEBHOOK_EVENT_LABELS: Record<CreatorWebhookEvent, string> = {
  support_confirmed: "Apoio confirmado",
  goal_reached: "Meta batida",
  subscription_created: "Nova assinatura",
};

export const MAX_WEBHOOKS_PER_CREATOR = 5;

export interface CreateWebhookInput {
  url: string;
  events: CreatorWebhookEvent[];
}

export function signWebhookPayload(secret: string, body: string): string {
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

export const CreatorWebhookModel = {
  async create(creatorId: string, input: CreateWebhookInput) {
    const count = await prisma.creatorWebhook.count({ where: { creatorId } });
    if (count >= MAX_WEBHOOKS_PER_CREATOR) {
      throw new AppError(`No máximo ${MAX_WEBHOOKS_PER_CREATOR} webhooks por criador.`, 422);
    }
    return prisma.creatorWebhook.create({
      data: {
        creatorId,
        url: input.url.trim(),
        events: JSON.stringify([...new Set(input.events)]),
        secret: crypto.randomBytes(32).toString("hex"),
      },
    });
  },

  listForCreator(creatorId: string) {
    return prisma.creatorWebhook.findMany({ where: { creatorId }, orderBy: { createdAt: "desc" } });
  },

  async setActive(id: string, creatorId: string, active: boolean) {
    const current = await prisma.creatorWebhook.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    return prisma.creatorWebhook.update({ where: { id }, data: { active } });
  },

  async remove(id: string, creatorId: string) {
    const current = await prisma.creatorWebhook.findFirst({ where: { id, creatorId } });
    if (!current) return false;
    await prisma.creatorWebhook.delete({ where: { id } });
    return true;
  },

  async recordDelivery(id: string, status: number | null) {
    await prisma.creatorWebhook.update({ where: { id }, data: { lastStatus: status, lastDeliveredAt: new Date() } }).catch(() => undefined);
  },
};

export interface WebhookPayload {
  event: CreatorWebhookEvent;
  createdAt: string;
  data: Record<string, unknown>;
}

/**
 * Dispara os webhooks ativos do criador para um evento. Cada entrega
 * é independente (uma URL fora do ar não trava as outras) e tem
 * timeout de 5s. Nunca lança exceção.
 */
export async function deliverCreatorWebhooks(creatorId: string, event: CreatorWebhookEvent, data: Record<string, unknown>): Promise<void> {
  const webhooks = await prisma.creatorWebhook.findMany({ where: { creatorId, active: true } });
  if (webhooks.length === 0) return;
  const body = JSON.stringify({ event, createdAt: new Date().toISOString(), data } satisfies WebhookPayload);
  for (const webhook of webhooks) {
    const events = parseEvents(webhook.events);
    if (!events.includes(event)) continue;
    let status: number | null = null;
    try {
      const res = await fetch(webhook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-cafezinho-event": event,
          "x-cafezinho-signature": signWebhookPayload(webhook.secret, body),
        },
        body,
        signal: AbortSignal.timeout(5000),
      });
      status = res.status;
    } catch (err) {
      logger.error("falha ao entregar webhook do criador", { webhookId: webhook.id, event, err });
      status = 0;
    }
    await CreatorWebhookModel.recordDelivery(webhook.id, status);
  }
}

export function parseEvents(raw: string): CreatorWebhookEvent[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e): e is CreatorWebhookEvent => typeof e === "string" && (CREATOR_WEBHOOK_EVENTS as readonly string[]).includes(e));
  } catch {
    return [];
  }
}
