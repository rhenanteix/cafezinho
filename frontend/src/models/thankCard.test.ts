import { describe, expect, it } from "vitest";
import { buildThankShareText, renderThankMessage, thankCardUrl, THANK_MESSAGE_MAX_LENGTH } from "./thankCard";

describe("agradecimento automático — regras puras (Fase 6, P2-2)", () => {
  it("renderThankMessage: {nome} e {valor}, anônimo vira 'você'", () => {
    expect(renderThankMessage("Valeu, {nome}! {valor} bem-vindos.", "Bia", 1500)).toBe("Valeu, Bia! R$ 15,00 bem-vindos.");
    expect(renderThankMessage("Obrigado, {nome}!", null, 500)).toBe("Obrigado, você!");
    expect(renderThankMessage(null, "Bia", 500)).toBe("Obrigado pelo café! Você fez meu dia.");
    expect(renderThankMessage("   ", "Bia", 500)).toBe("Obrigado pelo café! Você fez meu dia.");
  });

  it("limite de 280 caracteres na mensagem automática", () => {
    expect(THANK_MESSAGE_MAX_LENGTH).toBe(280);
    expect(renderThankMessage("x".repeat(300), "Bia", 500)).toHaveLength(280);
  });

  it("buildThankShareText: texto pronto para compartilhar", () => {
    expect(buildThankShareText("Nina Poeta", "Rui", 500)).toBe("Rui pagou R$ 5,00 para Nina Poeta no Cafezinho. Obrigado pelo café!");
    expect(buildThankShareText("Nina Poeta", null, 500)).toContain("um apoiador pagou R$ 5,00");
  });

  it("thankCardUrl: URL pública do cartão do apoio", () => {
    expect(thankCardUrl("https://cafezinho.dev", "nina-poeta", "abc123")).toBe(
      "https://cafezinho.dev/api/creators/nina-poeta/supports/abc123/thank-card",
    );
  });
});
