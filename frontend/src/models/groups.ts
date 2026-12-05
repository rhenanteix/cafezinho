import type { GroupMemberInfo } from "./entities";

/**
 * Equipes / coletivos (Fase 6 — P2-7): regras puras de apresentação —
 * totais agregados do grupo a partir dos membros (cada um com as
 * metas e os apoios confirmados dele). O backend calcula o mesmo;
 * aqui fica a versão para testes e para a prévia.
 */

export interface GroupTotals {
  raisedCents: number;
  targetCents: number;
  confirmedCount: number;
  totalConfirmedCents: number;
}

export function aggregateGroupTotals(members: GroupMemberInfo[]): GroupTotals {
  return {
    raisedCents: members.reduce((sum, m) => sum + m.goals.reduce((s, g) => s + g.raisedCents, 0), 0),
    targetCents: members.reduce((sum, m) => sum + m.goals.reduce((s, g) => s + g.targetCents, 0), 0),
    confirmedCount: members.reduce((sum, m) => sum + m.confirmedCount, 0),
    totalConfirmedCents: members.reduce((sum, m) => sum + m.totalConfirmedCents, 0),
  };
}

export function groupProgressPercent(totals: GroupTotals): number {
  if (totals.targetCents <= 0) return 0;
  return Math.min(100, Math.floor((totals.raisedCents / totals.targetCents) * 100));
}
