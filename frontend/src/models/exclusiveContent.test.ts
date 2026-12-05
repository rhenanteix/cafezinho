import { describe, expect, it } from "vitest";
import type { ExclusiveContent } from "./entities";
import { contentTokenUrl, isTokenExpired, tokenStatusLabel, usesRemaining } from "./exclusiveContent";

function content(overrides: Partial<ExclusiveContent> = {}): ExclusiveContent {
  return {
    id: "c1",
    title: "Bastidores",
    description: null,
    linkUrl: "https://exemplo.com/bastidores",
    accessToken: "abc123",
    tokenUrl: "http://localhost:3000/conteudo/abc123",
    tokenExpiresAt: new Date("2027-01-01T00:00:00.000Z").toISOString(),
    maxUses: 10,
    usesCount: 3,
    supportId: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("conteúdo exclusivo — regras puras (Fase 6, P2-3)", () => {
  it("contentTokenUrl: link público com o token", () => {
    expect(contentTokenUrl("https://cafezinho.dev", "abc123")).toBe("https://cafezinho.dev/conteudo/abc123");
  });

  it("usesRemaining: usos que faltam; null quando ilimitado", () => {
    expect(usesRemaining(content())).toBe(7);
    expect(usesRemaining(content({ usesCount: 10 }))).toBe(0);
    expect(usesRemaining(content({ maxUses: null }))).toBeNull();
  });

  it("isTokenExpired: compara com a data de referência", () => {
    const now = new Date("2026-12-04T12:00:00.000Z");
    expect(isTokenExpired(content(), now)).toBe(false);
    expect(isTokenExpired(content({ tokenExpiresAt: "2026-12-01T00:00:00.000Z" }), now)).toBe(true);
    expect(isTokenExpired(content({ tokenExpiresAt: null }), now)).toBe(false);
  });

  it("tokenStatusLabel: expirado, esgotado, restantes e ilimitado", () => {
    const now = new Date("2026-12-04T12:00:00.000Z");
    expect(tokenStatusLabel(content(), now)).toBe("7 usos restantes");
    expect(tokenStatusLabel(content({ usesCount: 9 }), now)).toBe("1 uso restante");
    expect(tokenStatusLabel(content({ usesCount: 10 }), now)).toBe("Usos esgotados");
    expect(tokenStatusLabel(content({ tokenExpiresAt: "2026-12-01T00:00:00.000Z" }), now)).toBe("Link expirado");
    expect(tokenStatusLabel(content({ maxUses: null }), now)).toBe("Usos ilimitados");
  });
});
