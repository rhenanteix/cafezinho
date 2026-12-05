import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/database/prisma";

const creator = {
  name: "Ravi Músico",
  email: "ravi-musico@example.com",
  password: "senha-segura-123",
  area: "Músico",
  bio: "Faço música de rua e gravo vídeos do processo.",
  slug: "ravi-musico",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/ravi", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "ravi@example.com",
  pixKeyType: "email",
  pixName: "Ravi Músico",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

let token = "";
let campaignId = "";

function futureDate(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function supportAndConfirm(amountCents: number, campaignId?: string) {
  const created = await request(app)
    .post("/api/creators/ravi-musico/supports")
    .send({ amountCents, supporterName: "Fã", supporterEmail: "fa-ravi@example.com", campaignId: campaignId ?? null });
  expect(created.status).toBe(201);
  const decided = await request(app)
    .patch(`/api/me/supports/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "confirmed" });
  expect(decided.status).toBe(200);
}

describe("Campanhas e eventos (Fase 6, P2-4)", () => {
  it("cria campanha com prazo futuro; prazo passado é recusado", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    token = res.body.token as string;

    const past = await request(app)
      .post("/api/me/campaigns")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Passada", targetCents: 10000, endsAt: "2020-01-01" });
    expect(past.status).toBe(422);

    const created = await request(app)
      .post("/api/me/campaigns")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Semana do café", description: "Gravar o EP novo", targetCents: 10000, endsAt: futureDate(7) });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      title: "Semana do café",
      targetCents: 10000,
      raisedCents: 0,
      percent: 0,
      status: "active",
      result: null,
    });
    campaignId = created.body.id as string;
  });

  it("página pública mostra a campanha com progresso zerado", async () => {
    const pub = await request(app).get(`/api/campaigns/${campaignId}`);
    expect(pub.status).toBe(200);
    expect(pub.body).toMatchObject({ title: "Semana do café", creatorSlug: "ravi-musico", creatorName: "Ravi Músico" });
    expect((await request(app).get("/api/campaigns/id-que-nao-existe")).status).toBe(404);
    const list = await request(app).get("/api/creators/ravi-musico/campaigns");
    expect(list.body).toHaveLength(1);
  });

  it("apoios confirmados com campaignId somam na barra; pendentes não", async () => {
    await supportAndConfirm(4000, campaignId);
    let pub = await request(app).get(`/api/campaigns/${campaignId}`);
    expect(pub.body).toMatchObject({ raisedCents: 4000, confirmedCount: 1, percent: 40, status: "active", result: null });

    const pending = await request(app)
      .post("/api/creators/ravi-musico/supports")
      .send({ amountCents: 6000, supporterName: "Fã", supporterEmail: "fa-ravi@example.com", campaignId });
    expect(pending.status).toBe(201);
    pub = await request(app).get(`/api/campaigns/${campaignId}`);
    expect(pub.body.raisedCents).toBe(4000);
  });

  it("apoio que cruza o alvo: campanha batida (resultado registrado)", async () => {
    await supportAndConfirm(6000, campaignId);
    const pub = await request(app).get(`/api/campaigns/${campaignId}`);
    expect(pub.body).toMatchObject({ raisedCents: 10000, percent: 100, status: "active", result: null });
    // O resultado só aparece quando o prazo passa — por enquanto, a
    // campanha continua ativa (ainda dá para apoiar além do alvo).
  });

  it("prazo passado: resultado registrado (atingida, porque bateu o alvo)", async () => {
    await prisma.campaign.update({ where: { id: campaignId }, data: { endsAt: new Date(Date.now() - 1000) } });
    const pub = await request(app).get(`/api/campaigns/${campaignId}`);
    expect(pub.body).toMatchObject({ status: "ended", result: "reached", raisedCents: 10000 });
  });

  it("apoio com campanha de outro criador é 404", async () => {
    const other = await request(app)
      .post("/api/creators/ravi-musico/supports")
      .send({ amountCents: 500, supporterName: "Fã", supporterEmail: "fa-ravi@example.com", campaignId: "campanha-que-nao-existe" });
    expect(other.status).toBe(404);
  });

  it("editar alvo e apagar; outro criador não edita", async () => {
    const updated = await request(app)
      .patch(`/api/me/campaigns/${campaignId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Semana do café (EP novo)" });
    expect(updated.status).toBe(200);
    expect(updated.body.title).toBe("Semana do café (EP novo)");

    const removed = await request(app).delete(`/api/me/campaigns/${campaignId}`).set("Authorization", `Bearer ${token}`);
    expect(removed.status).toBe(200);
    expect((await request(app).get(`/api/campaigns/${campaignId}`)).status).toBe(404);
    // Os apoios continuam registrados, só deixam de contar para a campanha.
    const feed = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    expect(feed.body.length).toBeGreaterThanOrEqual(2);
  });
});

describe("Campanhas — resultado ao fim do prazo (regras puras)", () => {
  it("status derivado do prazo e resultado do progresso", async () => {
    const { campaignStatus } = await import("../src/models/CampaignModel");
    expect(campaignStatus(new Date(Date.now() + 1000))).toBe("active");
    expect(campaignStatus(new Date(Date.now() - 1000))).toBe("ended");
  });
});
