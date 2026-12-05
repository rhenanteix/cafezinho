import { describe, expect, it } from "vitest";
import { campaignResultLabel, campaignStatus, countdownLabel, countdownParts } from "./campaigns";

describe("campanhas — regras puras (Fase 6, P2-4)", () => {
  it("campaignStatus: ativa antes do fim, encerrada depois", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    expect(campaignStatus("2026-12-11T00:00:00.000Z", now)).toBe("active");
    expect(campaignStatus("2026-12-10T12:00:00.000Z", now)).toBe("ended");
    expect(campaignStatus("2026-12-01T00:00:00.000Z", now)).toBe("ended");
  });

  it("countdownParts: dias, horas, minutos e segundos", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    expect(countdownParts("2026-12-12T14:30:45.000Z", now)).toEqual({ days: 2, hours: 2, minutes: 30, seconds: 45, ended: false });
    expect(countdownParts("2026-12-10T12:00:30.000Z", now)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 30, ended: false });
    expect(countdownParts("2026-12-10T11:59:59.000Z", now)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, ended: true });
  });

  it("countdownLabel: texto em pt-BR por faixa", () => {
    expect(countdownLabel({ days: 3, hours: 5, minutes: 0, seconds: 0, ended: false })).toBe("3 dias e 5h restantes");
    expect(countdownLabel({ days: 1, hours: 2, minutes: 0, seconds: 0, ended: false })).toBe("1 dia e 2h restantes");
    expect(countdownLabel({ days: 0, hours: 4, minutes: 20, seconds: 0, ended: false })).toBe("4h 20min restantes");
    expect(countdownLabel({ days: 0, hours: 0, minutes: 9, seconds: 0, ended: false })).toBe("9min restantes");
    expect(countdownLabel({ days: 0, hours: 0, minutes: 0, seconds: 30, ended: false })).toBe("30s restantes");
    expect(countdownLabel({ days: 0, hours: 0, minutes: 0, seconds: 0, ended: true })).toBe("Campanha encerrada");
  });

  it("campaignResultLabel: batida, não atingida e ativa", () => {
    expect(campaignResultLabel("reached")).toBe("Campanha batida! Meta atingida.");
    expect(campaignResultLabel("not_reached")).toBe("Campanha encerrada sem atingir a meta.");
    expect(campaignResultLabel(null)).toBeNull();
  });
});
