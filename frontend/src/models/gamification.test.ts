import { describe, expect, it } from "vitest";
import { BADGE_LABELS, computeStreakMonths, monthKey, streakLabel } from "./gamification";

describe("gamificação — regras puras (Fase 6, P2-1)", () => {
  it("rótulos dos selos em pt-BR", () => {
    expect(BADGE_LABELS.first_coffee).toBe("Primeiro café");
    expect(BADGE_LABELS.five_coffees).toBe("5 cafés");
    expect(BADGE_LABELS.ten_coffees).toBe("10 cafés");
    expect(BADGE_LABELS.supporter_of_month).toBe("Apoiador do mês");
  });

  it("monthKey usa UTC no formato AAAA-MM", () => {
    expect(monthKey(new Date("2026-12-04T23:00:00.000Z"))).toBe("2026-12");
    expect(monthKey(new Date("2026-01-31T23:00:00.000Z"))).toBe("2026-01");
  });

  it("streak: meses consecutivos até o mês corrente", () => {
    const now = new Date("2026-12-15T12:00:00.000Z");
    expect(computeStreakMonths(["2026-10", "2026-11", "2026-12"], now)).toBe(3);
    expect(computeStreakMonths(["2026-12"], now)).toBe(1);
    expect(computeStreakMonths([], now)).toBe(0);
  });

  it("streak: sobrevive sem apoio no mês corrente, quebra com buraco", () => {
    const now = new Date("2026-12-15T12:00:00.000Z");
    expect(computeStreakMonths(["2026-10", "2026-11"], now)).toBe(2);
    expect(computeStreakMonths(["2026-09", "2026-11"], now)).toBe(1);
    expect(computeStreakMonths(["2026-09", "2026-10"], now)).toBe(0);
  });

  it("streakLabel: singular, plural e vazio", () => {
    expect(streakLabel(0)).toBe("");
    expect(streakLabel(1)).toBe("1 mês seguido");
    expect(streakLabel(4)).toBe("4 meses seguidos");
  });
});
