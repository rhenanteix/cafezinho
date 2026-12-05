import { describe, expect, it } from "vitest";
import type { ProfileForm } from "./entities";
import { defaultLabel, formatBRL, formToPreview, parseBRL, slugify, toPayload } from "./payment";

const form: ProfileForm = {
  name: "Marina Lopes",
  area: "Ilustradora",
  bio: "Desenho tirinhas sobre o dia a dia.",
  avatarUrl: "/uploads/avatar.png",
  slug: "marina",
  socials: {},
  paymentLinks: [],
  pixKey: "marina@example.com",
  pixKeyType: "email",
  pixName: "Marina Lopes",
  pixCity: "São Paulo",
  showSupports: true,
  weeklySummary: false,
  theme: "oceano",
  coverUrl: "/uploads/capa.png",
  layout: "list",
  coffeeOfDayCents: 700,
  pixVerified: true,
  category: "ilustracao",
  discoverable: true,
};

describe("formatBRL / parseBRL", () => {
  it("formata centavos em reais pt-BR", () => {
    expect(formatBRL(500)).toBe("R$ 5,00");
    expect(formatBRL(0)).toBe("R$ 0,00");
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
  });

  it("lê valores digitados com vírgula", () => {
    expect(parseBRL("12,50")).toBe(12.5);
    expect(parseBRL("1.234,56")).toBe(1234.56);
    expect(parseBRL("abc")).toBe(0);
  });
});

describe("defaultLabel / slugify", () => {
  it("monta o texto do botão com o valor", () => {
    expect(defaultLabel(500)).toBe("Pagar um café (R$ 5,00)");
    expect(defaultLabel(null)).toBe("Pagar um café");
  });

  it("normaliza o slug (acentos, maiúsculas, espaços)", () => {
    expect(slugify("João da Silva!")).toBe("joao-da-silva");
    expect(slugify("  Café   com Leite  ")).toBe("cafe-com-leite");
  });
});

describe("personalização no payload e na prévia", () => {
  it("toPayload envia tema, capa, layout, café do dia e selo", () => {
    expect(toPayload(form)).toMatchObject({
      theme: "oceano",
      coverUrl: "/uploads/capa.png",
      layout: "list",
      coffeeOfDayCents: 700,
      pixVerified: true,
    });
  });

  it("formToPreview reflete a personalização no cartão de prévia", () => {
    expect(formToPreview(form)).toMatchObject({
      theme: "oceano",
      coverUrl: "/uploads/capa.png",
      layout: "list",
      coffeeOfDayCents: 700,
      pixVerified: true,
    });
  });
});
