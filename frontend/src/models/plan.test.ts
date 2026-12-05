import { describe, expect, it } from "vitest";
import { FREE_ANALYTICS_DAYS, PRO_FEATURES, PRO_PRICE_CENTS, isPro, planLabel } from "./plan";
import { nextDueLabel, subscriptionOriginHint, subscriptionOriginLabel, subscriptionStatusLabel } from "./subscriptions";

describe("Plano Free/Pro (Fase 5 — §5.3)", () => {
  it("Pro custa R$ 19/mês e o Free vê só 7 dias de analytics", () => {
    expect(PRO_PRICE_CENTS).toBe(1900);
    expect(FREE_ANALYTICS_DAYS).toBe(7);
    expect(isPro("pro")).toBe(true);
    expect(isPro("free")).toBe(false);
    expect(isPro(null)).toBe(false);
    expect(planLabel("pro")).toBe("Pro");
    expect(planLabel("free")).toBe("Free");
  });

  it("a lista do Pro cobre metas, widget, recorrência, analytics, temas e notificações", () => {
    const titles = PRO_FEATURES.map((f) => f.title);
    expect(titles).toContain("Metas ilimitadas");
    expect(titles).toContain("Widget insistente");
    expect(titles).toContain("Café todo mês");
    expect(titles).toContain("Analytics completo + CSV");
    expect(titles).toContain("Temas e capa");
    expect(titles).toContain("Notificações avançadas");
  });
});

describe("Recorrência — rótulos e textos (Fase 5 — P1-2)", () => {
  it("status e origem têm rótulo em pt-BR", () => {
    expect(subscriptionStatusLabel("active")).toBe("Ativa");
    expect(subscriptionStatusLabel("paused")).toBe("Pausada");
    expect(subscriptionStatusLabel("cancelled")).toBe("Cancelada");
    expect(subscriptionOriginLabel("reminder")).toBe("Lembrete mensal (Pix direto)");
    expect(subscriptionOriginLabel("psp_mock")).toBe("PSP (simulação)");
  });

  it("o modo direto nunca promete cobrança automática", () => {
    expect(subscriptionOriginHint("reminder")).toMatch(/sem cobrança automática/i);
    expect(subscriptionOriginHint("reminder")).toMatch(/lembrete/i);
    expect(subscriptionOriginHint("psp_mock")).toMatch(/simula/i);
    expect(subscriptionOriginHint("psp_mock")).toMatch(/nenhum dinheiro real/i);
  });

  it("próxima data formata em pt-BR", () => {
    expect(nextDueLabel("2027-01-12T00:00:00.000Z")).toBe("12/01/2027");
    expect(nextDueLabel("não-data")).toBe("não-data");
  });
});
