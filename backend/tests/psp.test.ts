import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { mockPsp } from "../src/services/psp";

const creator = {
  name: "Téo PSP",
  email: "teo-psp@example.com",
  password: "segredo123",
  area: "Músico",
  bio: "Canto e componho músicas sobre a cidade.",
  slug: "teo-psp",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/teo", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "teo@example.com",
  pixKeyType: "email",
  pixName: "Téo PSP",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

function postWebhook(payload: string, signature?: string) {
  const req = request(app).post("/api/webhooks/psp").set("Content-Type", "application/json");
  if (signature !== undefined) req.set("x-psp-signature", signature);
  return req.send(payload);
}

describe("PSP mock — assinatura mensal confirma via webhook (Fase 5, P1-3)", () => {
  let token = "";
  let subscriptionId = "";
  let chargeId = "";
  let externalId = "";

  it("criador Pro em modo mock: assinatura nasce com origem psp_mock", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    token = res.body.token;
    await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    const mode = await request(app).post("/api/me/psp-mode").set("Authorization", `Bearer ${token}`).send({ pspMode: "mock" });
    expect(mode.status).toBe(200);

    const tier = await request(app)
      .post("/api/me/tiers")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Café todo mês", amountCents: 1000 });
    const sub = await request(app).post("/api/creators/teo-psp/subscriptions").send({
      tierId: tier.body.id,
      supporterName: "Duda",
      supporterEmail: "duda-apoiadora@example.com",
    });
    expect(sub.status).toBe(201);
    expect(sub.body.origin).toBe("psp_mock");
    subscriptionId = sub.body.id as string;
    const nextDueBefore = new Date(sub.body.nextDueAt as string);

    // Ainda não há apoio confirmado nem cobrança: a cobrança do mês é
    // criada pelo criador no painel (simulação).
    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.stats.supports.confirmedCount).toBe(0);
    expect(nextDueBefore.getTime() - Date.now()).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
  });

  it("criador cria a cobrança do mês (mock) para a assinatura", async () => {
    const charge = await request(app)
      .post(`/api/me/subscriptions/${subscriptionId}/charge`)
      .set("Authorization", `Bearer ${token}`);
    expect(charge.status).toBe(201);
    expect(charge.body).toMatchObject({ status: "created", kind: "subscription", amountCents: 1000, mock: true });
    expect(charge.body.externalId as string).toMatch(/^mock_/);
    expect(charge.body.qrPayload as string).toMatch(/^mock-pix:\/\//);
    chargeId = charge.body.id as string;
    externalId = charge.body.externalId as string;

    const charges = await request(app).get("/api/me/psp/charges").set("Authorization", `Bearer ${token}`);
    expect(charges.body).toHaveLength(1);
    expect(charges.body[0].mock).toBe(true);
  });

  it("webhook rejeita assinatura ausente, errada e cobrança desconhecida", async () => {
    const payload = JSON.stringify({ event: "charge.paid", externalId });
    expect((await postWebhook(payload)).status).toBe(401);
    expect((await postWebhook(payload, "sha256=assinatura-falsa")).status).toBe(401);
    const unknown = JSON.stringify({ event: "charge.paid", externalId: "mock_que-nao-existe" });
    expect((await postWebhook(unknown, mockPsp.signWebhookPayload(unknown))).status).toBe(404);
    const otherEvent = JSON.stringify({ event: "charge.created", externalId });
    const ignored = await postWebhook(otherEvent, mockPsp.signWebhookPayload(otherEvent));
    expect(ignored.status).toBe(200);
    expect(ignored.body.ignored).toBe(true);
  });

  it("webhook assinado confirma o pagamento: apoio confirmado como receita confirmada", async () => {
    const payload = JSON.stringify({ event: "charge.paid", externalId });
    const res = await postWebhook(payload, mockPsp.signWebhookPayload(payload));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, status: "paid", externalId });
    expect(res.body.supportId).toBeTruthy();

    // O apoio aparece confirmado, com origem psp_mock, e soma na receita.
    const feed = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    expect(feed.body).toHaveLength(1);
    expect(feed.body[0]).toMatchObject({ amountCents: 1000, status: "confirmed", source: "psp_mock", supporterName: "Duda" });

    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.stats.supports).toMatchObject({
      confirmedCount: 1,
      confirmedAmountCents: 1000,
      pendingCount: 0,
      confirmedPspCount: 1,
      confirmedPspAmountCents: 1000,
    });
    expect(me.body.pixVerified).toBe(true);

    // O mural público mostra o café da assinatura.
    const pub = await request(app).get("/api/creators/teo-psp/supports");
    expect(pub.body).toHaveLength(1);

    // A próxima data da assinatura avançou 30 dias.
    const subs = await request(app).get("/api/me/subscriptions").set("Authorization", `Bearer ${token}`);
    const nextDue = new Date(subs.body[0].nextDueAt as string);
    expect(nextDue.getTime() - Date.now()).toBeGreaterThan(59 * 24 * 60 * 60 * 1000);
  });

  it("webhook repetido é idempotente: não duplica o apoio", async () => {
    const payload = JSON.stringify({ event: "charge.paid", externalId });
    const replay = await postWebhook(payload, mockPsp.signWebhookPayload(payload));
    expect(replay.status).toBe(200);
    expect(replay.body.duplicate).toBe(true);

    const feed = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    expect(feed.body).toHaveLength(1);
  });

  it("simular pagamento de cobrança já paga é recusado", async () => {
    const res = await request(app).post(`/api/me/psp/charges/${chargeId}/simulate`).set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(422);
  });
});

describe("PSP mock — apoio avulso e simulação pelo painel", () => {
  let token = "";
  let supportId = "";

  it("criador Pro em modo mock com apoio pendente", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...creator, name: "Vera Mock", email: "vera-mock@example.com", slug: "vera-mock" });
    expect(res.status).toBe(201);
    token = res.body.token;
    await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    await request(app).post("/api/me/psp-mode").set("Authorization", `Bearer ${token}`).send({ pspMode: "mock" });

    const support = await request(app).post("/api/creators/vera-mock/supports").send({
      amountCents: 500,
      supporterName: "Caio",
      idempotencyKey: "apoio-caio-mock-1",
    });
    expect(support.status).toBe(201);
    expect(support.body.status).toBe("pending");
    supportId = support.body.id as string;
  });

  it("cobrança mock exige modo mock; no modo direto é recusada", async () => {
    await request(app).post("/api/me/psp-mode").set("Authorization", `Bearer ${token}`).send({ pspMode: "direct" });
    const blocked = await request(app).post("/api/me/psp/charges").set("Authorization", `Bearer ${token}`).send({ supportId });
    expect(blocked.status).toBe(422);
    await request(app).post("/api/me/psp-mode").set("Authorization", `Bearer ${token}`).send({ pspMode: "mock" });

    const charge = await request(app).post("/api/me/psp/charges").set("Authorization", `Bearer ${token}`).send({ supportId });
    expect(charge.status).toBe(201);
    expect(charge.body).toMatchObject({ kind: "support", amountCents: 500, mock: true });
    expect(charge.body.externalId as string).toMatch(/^mock_/);
  });

  it("simular pagamento confirma o apoio avulso via webhook", async () => {
    const charges = await request(app).get("/api/me/psp/charges").set("Authorization", `Bearer ${token}`);
    const chargeId = charges.body[0].id as string;
    const simulated = await request(app).post(`/api/me/psp/charges/${chargeId}/simulate`).set("Authorization", `Bearer ${token}`);
    expect(simulated.status).toBe(200);
    expect(simulated.body).toMatchObject({ ok: true, status: "paid" });
    expect(simulated.body.mock).toBe(true);
    expect(simulated.body.message).toMatch(/nenhum dinheiro real/i);

    const feed = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    expect(feed.body[0]).toMatchObject({ id: supportId, status: "confirmed", source: "psp_mock" });
    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.stats.supports.confirmedPspAmountCents).toBe(500);
  });
});
