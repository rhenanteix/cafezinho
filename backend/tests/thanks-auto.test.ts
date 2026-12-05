import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { buildThankShareText, renderThankMessage, thankCardSvg } from "../src/services/thankYou";

const creator = {
  name: "Nina Poeta",
  email: "nina-poeta@example.com",
  password: "senha-segura-123",
  area: "Escritora",
  bio: "Escrevo poemas curtos sobre a cidade e o café da manhã.",
  slug: "nina-poeta",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/nina", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "nina@example.com",
  pixKeyType: "email",
  pixName: "Nina Poeta",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

let token = "";
let supportId = "";

async function createSupport(amountCents = 500, name = "Rui", email = "rui@example.com", showPublic = true) {
  const created = await request(app)
    .post("/api/creators/nina-poeta/supports")
    .send({ amountCents, supporterName: name, supporterEmail: email, showPublic });
  expect(created.status).toBe(201);
  return created.body.id as string;
}

async function confirmSupport(id: string) {
  const decided = await request(app)
    .patch(`/api/me/supports/${id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "confirmed" });
  expect(decided.status).toBe(200);
  return decided.body;
}

describe("Agradecimento automático (Fase 6, P2-2)", () => {
  it("desligado por padrão; ligar e configurar a mensagem com placeholders", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    token = res.body.token as string;

    const before = await request(app).get("/api/me/thank-settings").set("Authorization", `Bearer ${token}`);
    expect(before.body).toEqual({ enabled: false, message: null });

    const updated = await request(app)
      .put("/api/me/thank-settings")
      .set("Authorization", `Bearer ${token}`)
      .send({ enabled: true, message: "Valeu, {nome}! Seu café de {valor} chegou quentinho." });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({ enabled: true, message: "Valeu, {nome}! Seu café de {valor} chegou quentinho." });

    // Mensagem longa demais é recusada.
    const tooLong = await request(app)
      .put("/api/me/thank-settings")
      .set("Authorization", `Bearer ${token}`)
      .send({ enabled: true, message: "x".repeat(281) });
    expect(tooLong.status).toBe(422);
  });

  it("ao confirmar o apoio, o agradecimento automático já vem preenchido", async () => {
    supportId = await createSupport();
    const confirmed = await confirmSupport(supportId);
    expect(confirmed.thankedAt).toBeTruthy();
    expect(confirmed.thankMessage).toBe("Valeu, Rui! Seu café de R$ 5,00 chegou quentinho.");
  });

  it("desligado: confirmar não agradece sozinho", async () => {
    await request(app).put("/api/me/thank-settings").set("Authorization", `Bearer ${token}`).send({ enabled: false, message: null });
    const id = await createSupport(700, "Lia", "lia2@example.com");
    const confirmed = await confirmSupport(id);
    expect(confirmed.thankedAt).toBeNull();
  });

  it("sem mensagem configurada: usa o texto pronto de sempre", async () => {
    await request(app).put("/api/me/thank-settings").set("Authorization", `Bearer ${token}`).send({ enabled: true, message: null });
    const id = await createSupport(1000, "Téo", "teo2@example.com");
    const confirmed = await confirmSupport(id);
    expect(confirmed.thankMessage).toBe("Obrigado pelo café! Você fez meu dia.");
  });

  it("agradecimento manual continua podendo atualizar o texto automático", async () => {
    const thanked = await request(app)
      .post(`/api/me/supports/${supportId}/thank`)
      .set("Authorization", `Bearer ${token}`)
      .send({ message: "Obrigado de coração, Rui!" });
    expect(thanked.status).toBe(200);
    expect(thanked.body.thankMessage).toBe("Obrigado de coração, Rui!");
  });
});

describe("Cartão de agradecimento compartilhável (Fase 6, P2-2)", () => {
  it("apoio confirmado e público: SVG com nome, valor e agradecimento", async () => {
    const res = await request(app).get(`/api/creators/nina-poeta/supports/${supportId}/thank-card`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/image\/svg\+xml/);
    // O supertest não preenche res.text para image/svg+xml: o corpo vem como buffer.
    const svg = res.text ?? Buffer.from(res.body as ArrayBuffer).toString("utf8");
    expect(svg).toContain("Rui");
    expect(svg).toContain("R$ 5,00");
    expect(svg).toContain("Obrigado de coração, Rui!");
    expect(svg).toContain("Nina Poeta");
  });

  it("sem consentimento ou pendente: 404, sem expor dados", async () => {
    const hiddenId = await createSupport(500, "Oculto", "oculto@example.com", false);
    await confirmSupport(hiddenId);
    expect((await request(app).get(`/api/creators/nina-poeta/supports/${hiddenId}/thank-card`)).status).toBe(404);
    const pendingId = await createSupport(500, "Pendente", "pendente@example.com");
    expect((await request(app).get(`/api/creators/nina-poeta/supports/${pendingId}/thank-card`)).status).toBe(404);
    expect((await request(app).get("/api/creators/nina-poeta/supports/id-que-nao-existe/thank-card")).status).toBe(404);
  });
});

describe("Agradecimento automático — regras puras", () => {
  it("renderThankMessage: {nome} e {valor}, anônimo vira 'você'", () => {
    expect(renderThankMessage("Valeu, {nome}! {valor} bem-vindos.", "Bia", 1500)).toBe("Valeu, Bia! R$ 15,00 bem-vindos.");
    expect(renderThankMessage("Obrigado, {nome}!", null, 500)).toBe("Obrigado, você!");
    expect(renderThankMessage(null, "Bia", 500)).toBe("Obrigado pelo café! Você fez meu dia.");
    expect(renderThankMessage("   ", "Bia", 500)).toBe("Obrigado pelo café! Você fez meu dia.");
  });

  it("buildThankShareText: texto pronto para compartilhar", () => {
    expect(buildThankShareText("Nina Poeta", "Rui", 500)).toBe("Rui pagou R$ 5,00 para Nina Poeta no Cafezinho. Obrigado pelo café!");
    expect(buildThankShareText("Nina Poeta", null, 500)).toContain("um apoiador pagou R$ 5,00");
  });

  it("thankCardSvg: escapa HTML/XML nos dados do apoio", () => {
    const svg = thankCardSvg({ creatorName: "Nina", supporterName: "<script>alert(1)</script>", amountCents: 500, message: "a & b" });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("a &amp; b");
    expect(svg).toContain('width="1080"');
  });
});
