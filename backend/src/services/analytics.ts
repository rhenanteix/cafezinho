import { prisma } from "../database/prisma";
import { sourceLabel, type Attribution } from "../utils/attribution";
import { AppError } from "../utils/AppError";

/**
 * Analytics de verdade (Fase 3 — P1-4): tudo agregado da tabela Event
 * (+ Support para valores confirmados). Não há contador solto — quando
 * não há dados, os números são zero e a série vem com zeros.
 */

export const ANALYTICS_PERIODS = [7, 30, 90] as const;

export function parseAnalyticsDays(value: unknown): number {
  if (value === undefined) return 30;
  const days = typeof value === "string" ? Number(value) : NaN;
  if (!ANALYTICS_PERIODS.includes(days as (typeof ANALYTICS_PERIODS)[number])) {
    throw new AppError(`Período inválido: use ${ANALYTICS_PERIODS.join(", ")} dias`, 400);
  }
  return days;
}

/** Taxa de conversão clique → apoio confirmado; null sem cliques. */
export function conversionRate(clicks: number, confirmed: number): number | null {
  if (clicks <= 0) return null;
  return Math.round((confirmed / clicks) * 1000) / 10;
}

export interface DayPoint {
  date: string;
  views: number;
  clicks: number;
  supportsCreated: number;
  supportsConfirmed: number;
  confirmedAmountCents: number;
}

export interface AnalyticsTotals {
  views: number;
  clicks: number;
  supportsCreated: number;
  supportsConfirmed: number;
  confirmedAmountCents: number;
}

export interface Analytics {
  days: number;
  period: { start: string; end: string };
  previousPeriod: { start: string; end: string };
  totals: AnalyticsTotals;
  previousTotals: AnalyticsTotals;
  series: DayPoint[];
  conversionByLink: {
    paymentLinkId: string | null;
    label: string;
    clicks: number;
    confirmedCount: number;
    confirmedAmountCents: number;
    conversionRate: number | null;
  }[];
  conversionByAmount: { amountCents: number; confirmedCount: number; totalCents: number }[];
  origins: { source: string; views: number; clicks: number; confirmedCount: number; confirmedAmountCents: number }[];
  recentSupports: {
    id: string;
    amountCents: number;
    supporterName: string | null;
    source: string;
    createdAt: string;
  }[];
}

const EMPTY_TOTALS: AnalyticsTotals = { views: 0, clicks: 0, supportsCreated: 0, supportsConfirmed: 0, confirmedAmountCents: 0 };

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfDayUtc(date: Date): Date {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function emptySeries(days: number, start: Date): DayPoint[] {
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(start.getTime() + i * 86_400_000);
    return { date: dayKey(date), views: 0, clicks: 0, supportsCreated: 0, supportsConfirmed: 0, confirmedAmountCents: 0 };
  });
}

type EventRow = {
  type: string;
  createdAt: Date;
  paymentLinkId: string | null;
  supportId: string | null;
  utmSource: string | null;
  referrer: string | null;
};

function addToTotals(totals: AnalyticsTotals, type: string) {
  if (type === "view") totals.views += 1;
  else if (type === "click") totals.clicks += 1;
  else if (type === "support_created") totals.supportsCreated += 1;
  else if (type === "support_confirmed") totals.supportsConfirmed += 1;
}

export async function getAnalytics(creatorId: string, days: number, now = new Date()): Promise<Analytics> {
  const start = startOfDayUtc(new Date(now.getTime() - (days - 1) * 86_400_000));
  const end = now;
  const previousStart = new Date(start.getTime() - days * 86_400_000);

  const [events, supports, links] = await Promise.all([
    prisma.event.findMany({
      where: { creatorId, createdAt: { gte: previousStart } },
      select: { type: true, createdAt: true, paymentLinkId: true, supportId: true, utmSource: true, referrer: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.support.findMany({
      where: { creatorId, status: "confirmed", createdAt: { gte: previousStart } },
      select: { id: true, amountCents: true, createdAt: true, paymentLinkId: true, supporter: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.paymentLink.findMany({ where: { userId: creatorId }, orderBy: { position: "asc" } }),
  ]);

  const series = emptySeries(days, start);
  const byDate = new Map(series.map((point) => [point.date, point]));
  const totals: AnalyticsTotals = { ...EMPTY_TOTALS };
  const previousTotals: AnalyticsTotals = { ...EMPTY_TOTALS };

  // Origem de cada apoio confirmado: a origem do evento support_created dele.
  const supportSource = new Map<string, string>();
  for (const event of events) {
    if (event.type === "support_created" && event.supportId) {
      supportSource.set(event.supportId, sourceLabel(event));
    }
  }

  const origins = new Map<string, { source: string; views: number; clicks: number; confirmedCount: number; confirmedAmountCents: number }>();
  const originRow = (event: EventRow) => {
    const source = sourceLabel(event);
    let row = origins.get(source);
    if (!row) {
      row = { source, views: 0, clicks: 0, confirmedCount: 0, confirmedAmountCents: 0 };
      origins.set(source, row);
    }
    return row;
  };

  for (const event of events) {
    const inCurrent = event.createdAt >= start;
    addToTotals(inCurrent ? totals : previousTotals, event.type);
    if (event.type === "view" || event.type === "click") {
      const row = originRow(event);
      if (event.type === "view") row.views += 1;
      else row.clicks += 1;
    }
    if (inCurrent) {
      const point = byDate.get(dayKey(event.createdAt));
      if (point) addToTotals(point, event.type);
    }
  }

  // Valores confirmados por dia e por origem (vêm de Support, não de Event).
  const confirmedByLink = new Map<string | null, { confirmedCount: number; confirmedAmountCents: number }>();
  const byAmount = new Map<number, { confirmedCount: number; totalCents: number }>();
  for (const support of supports) {
    const inCurrent = support.createdAt >= start;
    const bucket = inCurrent ? totals : previousTotals;
    bucket.confirmedAmountCents += support.amountCents;
    if (inCurrent) {
      const point = byDate.get(dayKey(support.createdAt));
      if (point) point.confirmedAmountCents += support.amountCents;
      const linkRow = confirmedByLink.get(support.paymentLinkId) ?? { confirmedCount: 0, confirmedAmountCents: 0 };
      linkRow.confirmedCount += 1;
      linkRow.confirmedAmountCents += support.amountCents;
      confirmedByLink.set(support.paymentLinkId, linkRow);
      const amountRow = byAmount.get(support.amountCents) ?? { confirmedCount: 0, totalCents: 0 };
      amountRow.confirmedCount += 1;
      amountRow.totalCents += support.amountCents;
      byAmount.set(support.amountCents, amountRow);
      const source = supportSource.get(support.id) ?? "Direto";
      const row = origins.get(source) ?? { source, views: 0, clicks: 0, confirmedCount: 0, confirmedAmountCents: 0 };
      row.confirmedCount += 1;
      row.confirmedAmountCents += support.amountCents;
      origins.set(source, row);
    }
  }

  const clicksByLink = new Map<string | null, number>();
  for (const event of events) {
    if (event.type === "click" && event.createdAt >= start) {
      clicksByLink.set(event.paymentLinkId, (clicksByLink.get(event.paymentLinkId) ?? 0) + 1);
    }
  }

  const conversionByLink = [
    ...links.map((link) => {
      const confirmed = confirmedByLink.get(link.id) ?? { confirmedCount: 0, confirmedAmountCents: 0 };
      const clicks = clicksByLink.get(link.id) ?? 0;
      return {
        paymentLinkId: link.id,
        label: link.label,
        clicks,
        confirmedCount: confirmed.confirmedCount,
        confirmedAmountCents: confirmed.confirmedAmountCents,
        conversionRate: conversionRate(clicks, confirmed.confirmedCount),
      };
    }),
    {
      paymentLinkId: null,
      label: "Pix direto",
      clicks: clicksByLink.get(null) ?? 0,
      confirmedCount: confirmedByLink.get(null)?.confirmedCount ?? 0,
      confirmedAmountCents: confirmedByLink.get(null)?.confirmedAmountCents ?? 0,
      conversionRate: conversionRate(
        clicksByLink.get(null) ?? 0,
        confirmedByLink.get(null)?.confirmedCount ?? 0,
      ),
    },
  ];

  return {
    days,
    period: { start: start.toISOString(), end: end.toISOString() },
    previousPeriod: { start: previousStart.toISOString(), end: start.toISOString() },
    totals,
    previousTotals,
    series,
    conversionByLink,
    conversionByAmount: [...byAmount.entries()]
      .map(([amountCents, row]) => ({ amountCents, ...row }))
      .sort((a, b) => b.confirmedCount - a.confirmedCount || a.amountCents - b.amountCents),
    origins: [...origins.values()].sort((a, b) => b.views + b.clicks - (a.views + a.clicks)),
    recentSupports: supports
      .filter((support) => support.createdAt >= start)
      .slice(0, 10)
      .map((support) => ({
        id: support.id,
        amountCents: support.amountCents,
        supporterName: support.supporter?.name ?? null,
        source: supportSource.get(support.id) ?? "Direto",
        createdAt: support.createdAt.toISOString(),
      })),
  };
}

/** Exportação CSV da série diária (o criador baixa no painel). */
export function toAnalyticsCsv(analytics: Analytics): string {
  const lines = ["data,visitas,cliques,apoios_registrados,apoios_confirmados,valor_confirmado_centavos"];
  for (const point of analytics.series) {
    lines.push(
      [point.date, point.views, point.clicks, point.supportsCreated, point.supportsConfirmed, point.confirmedAmountCents].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

export type { Attribution };
