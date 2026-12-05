import { prisma } from "../database/prisma";
import type { Attribution } from "../utils/attribution";

export type EventType = "view" | "click" | "support_created" | "support_confirmed";

/**
 * Série temporal de eventos (Fase 1). As estatísticas do painel
 * (visitas, cliques) são agregações sobre esta tabela — os contadores
 * soltos User.views / PaymentLink.clicks foram migrados para cá com
 * backfill (ver migration 20261204220500_fase1_pix_supports).
 */
export const EventModel = {
  record(data: {
    type: EventType;
    creatorId: string;
    paymentLinkId?: string | null;
    supportId?: string | null;
    attribution?: Attribution;
  }) {
    return prisma.event.create({
      data: {
        type: data.type,
        creatorId: data.creatorId,
        paymentLinkId: data.paymentLinkId ?? null,
        supportId: data.supportId ?? null,
        utmSource: data.attribution?.utmSource ?? null,
        utmMedium: data.attribution?.utmMedium ?? null,
        utmCampaign: data.attribution?.utmCampaign ?? null,
        referrer: data.attribution?.referrer ?? null,
      },
    });
  },

  async counts(creatorId: string) {
    const [views, clicks] = await Promise.all([
      prisma.event.count({ where: { creatorId, type: "view" } }),
      prisma.event.count({ where: { creatorId, type: "click" } }),
    ]);
    return { views, clicks };
  },

  /** Cliques por botão (id do link → total), para o painel. */
  async clicksByLink(creatorId: string): Promise<Record<string, number>> {
    const rows = await prisma.event.groupBy({
      by: ["paymentLinkId"],
      where: { creatorId, type: "click", paymentLinkId: { not: null } },
      _count: { _all: true },
    });
    return Object.fromEntries(rows.map((r) => [r.paymentLinkId as string, r._count._all]));
  },
};
