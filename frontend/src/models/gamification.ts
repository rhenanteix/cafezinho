/**
 * Gamificação do apoiador (Fase 6 — P2-1): selos, ranking e streak.
 * As regras de contagem vivem no backend (services/gamification.ts);
 * aqui ficam só as regras puras de apresentação — rótulos e o cálculo
 * do streak a partir dos meses com apoio (para a prévia e os testes).
 */

export const BADGE_LABELS: Record<string, string> = {
  first_coffee: "Primeiro café",
  five_coffees: "5 cafés",
  ten_coffees: "10 cafés",
  supporter_of_month: "Apoiador do mês",
};

export interface Badge {
  id: string;
  label: string;
}

/** "AAAA-MM" de uma data (UTC, como no backend). */
export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Streak de meses consecutivos com apoio. Se o mês corrente ainda não
 * tem apoio, a sequência começa no mês anterior; um mês sem apoio
 * quebra a sequência.
 */
export function computeStreakMonths(months: string[], now: Date = new Date()): number {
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

export function streakLabel(streakMonths: number): string {
  if (streakMonths <= 0) return "";
  if (streakMonths === 1) return "1 mês seguido";
  return `${streakMonths} meses seguidos`;
}
