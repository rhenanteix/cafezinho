import { describe, expect, it } from "vitest";
import type { GroupMemberInfo } from "./entities";
import { aggregateGroupTotals, groupProgressPercent } from "./groups";

function member(overrides: Partial<GroupMemberInfo> = {}): GroupMemberInfo {
  return {
    userId: "u1",
    slug: "um",
    name: "Um",
    avatarUrl: null,
    area: "Podcaster",
    status: "owner",
    joinedAt: null,
    goals: [{ id: "g1", title: "Meta", targetCents: 10000, raisedCents: 2500, percent: 25, status: "active" }],
    totalConfirmedCents: 5000,
    confirmedCount: 2,
    ...overrides,
  };
}

describe("equipes / coletivos — regras puras (Fase 6, P2-7)", () => {
  it("aggregateGroupTotals: soma metas e apoios de todos os membros", () => {
    const totals = aggregateGroupTotals([
      member(),
      member({
        userId: "u2",
        slug: "dois",
        name: "Dois",
        status: "active",
        goals: [{ id: "g2", title: "Outra", targetCents: 20000, raisedCents: 10000, percent: 50, status: "active" }],
        totalConfirmedCents: 10000,
        confirmedCount: 3,
      }),
    ]);
    expect(totals).toEqual({ raisedCents: 12500, targetCents: 30000, confirmedCount: 5, totalConfirmedCents: 15000 });
  });

  it("aggregateGroupTotals: grupo sem metas nem apoios zera tudo", () => {
    expect(aggregateGroupTotals([member({ goals: [], totalConfirmedCents: 0, confirmedCount: 0 })])).toEqual({
      raisedCents: 0,
      targetCents: 0,
      confirmedCount: 0,
      totalConfirmedCents: 0,
    });
    expect(aggregateGroupTotals([])).toEqual({ raisedCents: 0, targetCents: 0, confirmedCount: 0, totalConfirmedCents: 0 });
  });

  it("groupProgressPercent: percentual com teto de 100 e zero sem alvo", () => {
    expect(groupProgressPercent({ raisedCents: 12500, targetCents: 30000, confirmedCount: 5, totalConfirmedCents: 15000 })).toBe(41);
    expect(groupProgressPercent({ raisedCents: 50000, targetCents: 30000, confirmedCount: 5, totalConfirmedCents: 50000 })).toBe(100);
    expect(groupProgressPercent({ raisedCents: 0, targetCents: 0, confirmedCount: 0, totalConfirmedCents: 0 })).toBe(0);
  });
});
