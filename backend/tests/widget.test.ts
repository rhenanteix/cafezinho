import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const withPix = {
  name: "Helena Widget",
  email: "helena-widget@example.com",
  password: "senha-segura-123",
  area: "Podcaster",
  bio: "Gravo um podcast sobre a vida no interior e as histórias da feira.",
  slug: "helena-widget",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/helena", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "helena@example.com",
  pixKeyType: "email",
  pixName: "Helena Widget",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

describe("Widget insistente — config do criador", () => {
  let token = "";

  it("exige login para ler e salvar a config", async () => {
    expect((await request(app).get("/api/me/widget")).status).toBe(401);
    expect((await request(app).put("/api/me/widget").send({ enabled: true })).status).toBe(401);
  });

  it("cria a config com os padrões conservadores (desligado)", async () => {
    const res = await request(app).post("/api/auth/register").send(withPix);
    expect(res.status).toBe(201);
    token = res.body.token;
    // O widget é Pro (Fase 5 — §5.3): upgrade mock antes de ligar.
    const plan = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    expect(plan.status).toBe(200);
    expect(plan.body.plan).toBe("pro");

    const config = await request(app).get("/api/me/widget").set("Authorization", `Bearer ${token}`);
    expect(config.status).toBe(200);
    expect(config.body).toMatchObject({
      enabled: false,
      firstDelaySeconds: 12,
      intervalSeconds: 45,
      maxPerVisit: 2,
      remindAfterDays: 3,
      maxTotal: 10,
      format: "corner",
      showBadge: true,
      showUrls: [],
      hideUrls: [],
    });
    expect(config.body.phrases).toHaveLength(8);
    expect(config.body.phrases[0]).toContain("xícara");
    expect(config.body.phrases.join(" ")).not.toMatch(/mandolate|pirralho/i);
  });

  it("rejeita frases, frequência e formato inválidos", async () => {
    const auth = { Authorization: `Bearer ${token}` };
    expect((await request(app).put("/api/me/widget").set(auth).send({ phrases: Array(9).fill("Oi") })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ phrases: ["x".repeat(141)] })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ phrases: [] })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ maxPerVisit: 0 })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ maxPerVisit: 6 })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ intervalSeconds: 5 })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ firstDelaySeconds: 121 })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ remindAfterDays: 31 })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ maxTotal: 51 })).status).toBe(422);
    expect((await request(app).put("/api/me/widget").set(auth).send({ format: "popup" })).status).toBe(422);
  });

  it("salva a config (parcial) e devolve o que foi salvo", async () => {
    const saved = await request(app)
      .put("/api/me/widget")
      .set("Authorization", `Bearer ${token}`)
      .send({
        enabled: true,
        phrases: ["Oi! Um café para {nome}?", "Ainda dá tempo de apoiar."],
        firstDelaySeconds: 20,
        format: "banner",
        showBadge: false,
        hideUrls: ["/checkout", "privacidade"],
      });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({
      enabled: true,
      phrases: ["Oi! Um café para {nome}?", "Ainda dá tempo de apoiar."],
      firstDelaySeconds: 20,
      intervalSeconds: 45,
      format: "banner",
      showBadge: false,
      hideUrls: ["/checkout", "privacidade"],
    });

    const again = await request(app).get("/api/me/widget").set("Authorization", `Bearer ${token}`);
    expect(again.body).toMatchObject({ enabled: true, format: "banner" });
  });
});

describe("Widget insistente — config pública, script e QR", () => {
  let token = "";
  let noPixToken = "";

  it("config pública desligada quando o widget não está ativo", async () => {
    const res = await request(app).post("/api/auth/register").send({
      ...withPix,
      name: "Igor Sem Widget",
      email: "igor-semwidget@example.com",
      slug: "igor-semwidget",
      pixKey: "igor@example.com",
      pixName: "Igor Sem Widget",
    });
    expect(res.status).toBe(201);
    token = res.body.token;
    // O widget é Pro (Fase 5 — §5.3): upgrade mock para ligar o widget abaixo.
    const plan = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    expect(plan.status).toBe(200);

    const config = await request(app).get("/api/widget/igor-semwidget/config");
    expect(config.status).toBe(200);
    expect(config.body).toEqual({ slug: "igor-semwidget", enabled: false });
    expect(config.headers["access-control-allow-origin"]).toBe("*");
  });

  it("config pública desligada quando o criador não tem Pix", async () => {
    const res = await request(app).post("/api/auth/register").send({
      ...withPix,
      name: "Júlia Sem Pix",
      email: "julia-sempix@example.com",
      slug: "julia-sempix",
      pixKey: undefined,
      pixKeyType: undefined,
      pixName: undefined,
      pixCity: undefined,
    });
    expect(res.status).toBe(201);
    noPixToken = res.body.token;
    // Upgrade Pro para o teste valer: sem Pix, a config pública continua
    // desligada mesmo com o widget ligado.
    const plan = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${noPixToken}`).send({ plan: "pro" });
    expect(plan.status).toBe(200);
    await request(app).put("/api/me/widget").set("Authorization", `Bearer ${noPixToken}`).send({ enabled: true });
    const config = await request(app).get("/api/widget/julia-sempix/config");
    expect(config.body).toEqual({ slug: "julia-sempix", enabled: false });
  });

  it("config pública traz Pix, frases, frequência, valores e meta ativa", async () => {
    await request(app)
      .put("/api/me/widget")
      .set("Authorization", `Bearer ${token}`)
      .send({ enabled: true, phrases: ["Café para {nome}?"] });
    const goal = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Microfone novo", targetCents: 30000 });
    expect(goal.status).toBe(201);

    const config = await request(app).get("/api/widget/igor-semwidget/config");
    expect(config.status).toBe(200);
    expect(config.body).toMatchObject({
      enabled: true,
      slug: "igor-semwidget",
      name: "Igor Sem Widget",
      pix: { key: "igor@example.com", keyType: "email", name: "Igor Sem Widget", city: "São Paulo" },
      phrases: ["Café para {nome}?"],
      firstDelaySeconds: 12,
      maxPerVisit: 2,
      format: "corner",
      amountsCents: [300, 500, 700, 1000, 1500],
      goal: { title: "Microfone novo", targetCents: 30000, raisedCents: 0, percent: 0 },
    });
  });

  it("criador inexistente na config pública = 404", async () => {
    expect((await request(app).get("/api/widget/ninguem-aqui/config")).status).toBe(404);
  });

  it("serve o script do widget como JavaScript", async () => {
    const res = await request(app).get("/api/widget.js");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("javascript");
    expect(res.text).toContain("cafezinho:widget:");
    expect(res.text).toContain("data-slug");
    expect(res.text).toContain("localStorage");
    expect(res.text).toContain("Copiar código Pix");
    expect(res.text).not.toMatch(/mandolate|pirralho/i);
  });

  it("QR do widget: sem payload = 400, com payload = SVG", async () => {
    expect((await request(app).get("/api/widget/qr")).status).toBe(400);
    expect((await request(app).get(`/api/widget/qr?payload=${"x".repeat(251)}`)).status).toBe(400);
    const res = await request(app).get("/api/widget/qr?payload=00020126580014br.gov.bcb.pix0136teste5204000053039865802BR5913Fulano6008Brasilia62070503***6304ABCD");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("svg");
    // SVG não é text/*: o superagent devolve Buffer, não res.text.
    const body = Buffer.isBuffer(res.body) ? res.body.toString("utf-8") : res.text;
    expect(body).toContain("<svg");
  });

  it("o 'já paguei' do widget registra o apoio (CORS aberto)", async () => {
    const created = await request(app).post("/api/widget/igor-semwidget/supports").send({
      amountCents: 500,
      supporterName: "Visitante do blog",
      message: "Adorei o post!",
      idempotencyKey: "widget-igor-1",
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ amountCents: 500, status: "pending" });
    expect(created.headers["access-control-allow-origin"]).toBe("*");

    const preflight = await request(app).options("/api/widget/igor-semwidget/supports");
    expect(preflight.status).toBe(204);
    expect(preflight.headers["access-control-allow-origin"]).toBe("*");
  });
});
