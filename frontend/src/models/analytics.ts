/**
 * Analytics (Fase 3 — P1-4): tipos da resposta de GET /me/analytics e as
 * contas puras que o painel usa para exibir os números. Os números vêm
 * prontos do backend (agregados da tabela Event); aqui só formatamos.
 */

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
  /** Free vê só 7 dias: o backend limita e avisa (Fase 5 — §5.3). */
  limitedToDays?: number;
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

export const ANALYTICS_PERIODS = [7, 30, 90] as const;

/** Taxa de conversão clique → apoio confirmado, em %; null sem cliques. */
export function conversionRate(clicks: number, confirmed: number): number | null {
  if (clicks <= 0) return null;
  return Math.round((confirmed / clicks) * 1000) / 10;
}

/** Variação percentual do período atual contra o anterior; null sem base. */
export function deltaPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Rótulo da variação: "+25%" / "-10%" / "—" (sem período anterior). */
export function deltaLabel(current: number, previous: number): string {
  const delta = deltaPercent(current, previous);
  if (delta === null) return "—";
  return `${delta > 0 ? "+" : ""}${delta.toLocaleString("pt-BR")}%`;
}

/** Data ISO (AAAA-MM-DD) em formato curto pt-BR (ex.: 04/12). */
export function shortDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
}

/** CSV da série diária — mesmo formato do endpoint de exportação. */
export function toAnalyticsCsv(analytics: Analytics): string {
  const lines = ["data,visitas,cliques,apoios_registrados,apoios_confirmados,valor_confirmado_centavos"];
  for (const point of analytics.series) {
    lines.push(
      [point.date, point.views, point.clicks, point.supportsCreated, point.supportsConfirmed, point.confirmedAmountCents].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}
