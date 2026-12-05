import { prisma } from "../database/prisma";

/**
 * Gamificação do apoiador (Fase 6 — P2-1): selos, ranking e streak.
 *
 * Tudo é calculado na hora a partir dos apoios CONFIRMADOS — nunca um
 * contador guardado. Selos: "primeiro café" (≥1), "5 cafés" (≥5),
 * "10 cafés" (≥10) e "apoiador do mês" (maior valor confirmado no mês
 * corrente, entre os apoiadores que consentiram exibição).
 *
 * Consentimento: o ranking público e os selos no mural só incluem
 * apoiadores com pelo menos um apoio confirmado com showPublic=true
 * (o mesmo consentimento do mural, P0-4). Sem consentimento, o
 * apoiador não aparece em lugar público — o criador, no painel, vê
 * todos os apoiadores (com e-mail), porque são dados dele.
 * Streak: cafés em meses consecutivos (mês corrente ou anterior para
 * trás, sem buraco).
 */

export const BADGE_IDS = ["first_coffee", "five_coffees", "ten_coffees", "supporter_of_month"] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

export const BADGE_LABELS: Record<BadgeId, string> = {
  first_coffee: "Primeiro café",
  five_coffees: "5 cafés",
  ten_coffees: "10 cafés",
  supporter_of_month: "Apoiador do mês",
};

export interface SupporterStats {
  supporterId: string;
  name: string | null;
  email: string | null;
  /** Consentiu exibição pública (≥1 apoio confirmado com showPublic). */
  consented: boolean;
  confirmedCount: number;
  totalCents: number;
  badges: BadgeId[];
  streakMonths: number;
}

export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Selos por quantidade de cafés confirmados (+ apoiador do mês, se for o caso). */
export function badgesForCount(confirmedCount: number, isSupporterOfMonth: boolean): BadgeId[] {
  const badges: BadgeId[] = [];
  if (confirmedCount >= 1) badges.push("first_coffee");
  if (confirmedCount >= 5) badges.push("five_coffees");
  if (confirmedCount >= 10) badges.push("ten_coffees");
  if (isSupporterOfMonth) badges.push("supporter_of_month");
  return badges;
}

/**
 * Streak de meses consecutivos com apoio confirmado. Recebe os meses
 * ("AAAA-MM") em que houve apoio e a data de referência. Se o mês
 * corrente ainda não tem apoio, a sequência começa no mês anterior
 * (o streak ainda está vivo); um mês sem apoio quebra a sequência.
 */
export function computeStreak(months: string[], now: Date = new Date()): number {
  const set = new Set(months);
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  if (!set.has(monthKey(cursor))) cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  let streak = 0;
  while (set.has(monthKey(cursor))) {
    streak += 1;
    cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }
  return streak;
}

interface ConfirmedSupportRow {
  supporterId: string | null;
  amountCents: number;
  showPublic: boolean;
  createdAt: Date;
}

async function confirmedSupports(creatorId: string): Promise<ConfirmedSupportRow[]> {
  return prisma.support.findMany({
    where: { creatorId, status: "confirmed", supporterId: { not: null } },
    select: { supporterId: true, amountCents: true, showPublic: true, createdAt: true },
  });
}

function aggregate(rows: ConfirmedSupportRow[]) {
  const bySupporter = new Map<string, { count: number; total: number; consented: boolean; months: string[]; monthTotal: number }>();
  const now = new Date();
  const currentMonth = monthKey(now);
  for (const row of rows) {
    const id = row.supporterId!;
    const entry = bySupporter.get(id) ?? { count: 0, total: 0, consented: false, months: [], monthTotal: 0 };
    entry.count += 1;
    entry.total += row.amountCents;
    if (row.showPublic) entry.consented = true;
    entry.months.push(monthKey(row.createdAt));
    if (monthKey(row.createdAt) === currentMonth && row.showPublic) entry.monthTotal += row.amountCents;
    bySupporter.set(id, entry);
  }
  return bySupporter;
}

function supporterOfMonthId(bySupporter: ReturnType<typeof aggregate>): string | null {
  let best: { id: string; monthTotal: number } | null = null;
  for (const [id, entry] of bySupporter) {
    if (!entry.consented || entry.monthTotal <= 0) continue;
    if (!best || entry.monthTotal > best.monthTotal) best = { id, monthTotal: entry.monthTotal };
  }
  return best?.id ?? null;
}

export const GamificationService = {
  /**
   * Ranking do criador. Público: só apoiadores que consentiram
   * exibição. Painel: todos (o criador vê os dados dos próprios
   * apoiadores). Ordenado por valor total confirmado.
   */
  async ranking(creatorId: string, publicOnly: boolean, limit = 10): Promise<SupporterStats[]> {
    const rows = await confirmedSupports(creatorId);
    const bySupporter = aggregate(rows);
    const ofMonth = supporterOfMonthId(bySupporter);
    const ids = [...bySupporter.keys()];
    const supporters = ids.length
      ? await prisma.supporter.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } })
      : [];
    const byId = new Map(supporters.map((s) => [s.id, s]));
    const stats = ids
      .map((id) => {
        const entry = bySupporter.get(id)!;
        const supporter = byId.get(id);
        return {
          supporterId: id,
          name: supporter?.name ?? null,
          email: supporter?.email ?? null,
          consented: entry.consented,
          confirmedCount: entry.count,
          totalCents: entry.total,
          badges: badgesForCount(entry.count, ofMonth === id),
          streakMonths: computeStreak(entry.months),
        } satisfies SupporterStats;
      })
      .filter((s) => !publicOnly || s.consented)
      .sort((a, b) => b.totalCents - a.totalCents || b.confirmedCount - a.confirmedCount);
    return stats.slice(0, limit);
  },

  /**
   * Selos de vários apoiadores de uma vez (para o mural público):
   * só entram selos de quem consentiu exibição; sem consentimento,
   * o apoiador fica sem selos no mural.
   */
  async badgesForSupporters(creatorId: string, supporterIds: string[]): Promise<Record<string, BadgeId[]>> {
    const unique = [...new Set(supporterIds)];
    if (unique.length === 0) return {};
    const rows = await prisma.support.findMany({
      where: { creatorId, status: "confirmed", supporterId: { in: unique } },
      select: { supporterId: true, showPublic: true, createdAt: true, amountCents: true },
    });
    const bySupporter = aggregate(rows as ConfirmedSupportRow[]);
    const ofMonth = supporterOfMonthId(bySupporter);
    const out: Record<string, BadgeId[]> = {};
    for (const id of unique) {
      const entry = bySupporter.get(id);
      out[id] = entry?.consented ? badgesForCount(entry.count, ofMonth === id) : [];
    }
    return out;
  },
};
