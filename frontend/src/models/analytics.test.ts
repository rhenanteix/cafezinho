import { describe, expect, it } from "vitest";
import { conversionRate, deltaLabel, deltaPercent, shortDate, toAnalyticsCsv, type Analytics } from "./analytics";

const analytics: Analytics = {
  days: 7,
  period: { start: "2026-12-01T00:00:00.000Z", end: "2026-12-07T00:00:00.000Z" },
  previousPeriod: { start: "2026-11-24T00:00:00.000Z", end: "2026-12-01T00:00:00.000Z" },
  totals: { views: 10, clicks: 4, supportsCreated: 2, supportsConfirmed: 1, confirmedAmountCents: 500 },
  previousTotals: { views: 5, clicks: 2, supportsCreated: 0, supportsConfirmed: 0, confirmedAmountCents: 0 },
  series: [
    { date: "2026-12-06", views: 6, clicks: 3, supportsCreated: 2, supportsConfirmed: 1, confirmedAmountCents: 500 },
    { date: "2026-12-07", views: 4, clicks: 1, supportsCreated: 0, supportsConfirmed: 0, confirmedAmountCents: 0 },
  ],
  conversionByLink: [],
  conversionByAmount: [],
  origins: [],
  recentSupports: [],
};

describe("conversionRate", () => {
  it("é null sem cliques — nunca inventa conversão", () => {
    expect(conversionRate(0, 0)).toBeNull();
    expect(conversionRate(0, 3)).toBeNull();
  });

  it("calcula clique → apoio confirmado em %", () => {
    expect(conversionRate(4, 1)).toBe(25);
    expect(conversionRate(3, 1)).toBe(33.3);
    expect(conversionRate(10, 10)).toBe(100);
  });
});

describe("deltaPercent / deltaLabel", () => {
  it("é null sem período anterior para comparar", () => {
    expect(deltaPercent(10, 0)).toBeNull();
    expect(deltaLabel(10, 0)).toBe("—");
  });

  it("mostra a variação com sinal", () => {
    expect(deltaPercent(10, 5)).toBe(100);
    expect(deltaLabel(10, 5)).toBe("+100%");
    expect(deltaLabel(4, 5)).toBe("-20%");
    expect(deltaLabel(5, 5)).toBe("0%");
  });
});

describe("shortDate", () => {
  it("formata AAAA-MM-DD como DD/MM sem depender do fuso local", () => {
    expect(shortDate("2026-12-04")).toBe("04/12");
    expect(shortDate("2026-01-09")).toBe("09/01");
  });
});

describe("toAnalyticsCsv", () => {
  it("gera o mesmo formato do endpoint de exportação", () => {
    expect(toAnalyticsCsv(analytics)).toBe(
      "data,visitas,cliques,apoios_registrados,apoios_confirmados,valor_confirmado_centavos\n" +
        "2026-12-06,6,3,2,1,500\n" +
        "2026-12-07,4,1,0,0,0\n",
    );
  });
});
