import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/database/prisma";

const freeCreator = {
  name: "Duda Free",
  email: "duda-free@example.com",
  password: "senha-segura-123",
  area: "Podcaster",
  bio: "Podcast semanal sobre música brasileira e café.",
  slug: "duda-free",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/duda", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "duda@example.com",
  pixKeyType: "email",
  pixName: "Duda Free",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const proCreator = { ...freeCreator, name: "Duda Pro", email: "duda-pro@example.com", slug: "duda-pro" };

let freeToken = "";
let proToken = "";
let contentId = "";
let accessToken = "";
let supportId = "";

async function createSupportAndConfirm(slug: string, token: string, amountCents = 1000) {
  const created = await request(app)
    .post(`/api/creators/${slug}/supports`)
    .send({ amountCents, supporterName: "Fã", supporterEmail: "fa@example.com" });
  expect(created.status).toBe(201);
  const decided = await request(app)
    .patch(`/api/me/supports/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "confirmed" });
  expect(decided.status).toBe(200);
  return created.body.id as string;
}

describe("Conteúdo exclusivo (Fase 6, P2-3)", () => {
  it("Free não cria conteúdo exclusivo (gate do Pro)", async () => {
    const res = await request(app).post("/api/auth/register").send(freeCreator);
    expect(res.status).toBe(201);
    freeToken = res.body.token as string;
    const attempt = await request(app)
      .post("/api/me/exclusive-content")
      .set("Authorization", `Bearer ${freeToken}`)
      .send({ title: "Bastidores", linkUrl: "https://exemplo.com/bastidores" });
    expect(attempt.status).toBe(403);
    expect(attempt.body.message).toMatch(/Pro/);
  });

  it("Pro cria conteúdo com token, expiração padrão de 30 dias e 10 usos", async () => {
    const res = await request(app).post("/api/auth/register").send(proCreator);
    expect(res.status).toBe(201);
    proToken = res.body.token as string;
    await request(app).post("/api/me/plan").set("Authorization", `Bearer ${proToken}`).send({ plan: "pro" });

    const created = await request(app)
      .post("/api/me/exclusive-content")
      .set("Authorization", `Bearer ${proToken}`)
      .send({ title: "Bastidores do episódio", description: "Fotos e rascunhos", linkUrl: "https://exemplo.com/bastidores" });
    expect(created.status).toBe(201);
    expect(created.body.accessToken).toMatch(/^[0-9a-f]{48}$/);
    expect(created.body.tokenUrl).toContain(`/conteudo/${created.body.accessToken}`);
    expect(created.body.maxUses).toBe(10);
    expect(created.body.usesCount).toBe(0);
    const expiresIn = new Date(created.body.tokenExpiresAt as string).getTime() - Date.now();
    expect(expiresIn).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
    contentId = created.body.id as string;
    accessToken = created.body.accessToken as string;

    const list = await request(app).get("/api/me/exclusive-content").set("Authorization", `Bearer ${proToken}`);
    expect(list.body).toHaveLength(1);
  });

  it("vínculo a apoio pendente é recusado; a confirmado, devolve o link", async () => {
    const pending = await request(app)
      .post("/api/creators/duda-pro/supports")
      .send({ amountCents: 1000, supporterName: "Fã", supporterEmail: "fa@example.com" });
    const refused = await request(app)
      .post(`/api/me/exclusive-content/${contentId}/attach`)
      .set("Authorization", `Bearer ${proToken}`)
      .send({ supportId: pending.body.id });
    expect(refused.status).toBe(422);

    supportId = await createSupportAndConfirm("duda-pro", proToken);
    const attached = await request(app)
      .post(`/api/me/exclusive-content/${contentId}/attach`)
      .set("Authorization", `Bearer ${proToken}`)
      .send({ supportId });
    expect(attached.status).toBe(200);
    expect(attached.body.supportId).toBe(supportId);
    expect(attached.body.tokenUrl).toContain(accessToken);
  });

  it("resgate por token: conteúdo sem token exposto; cada acesso conta 1 uso", async () => {
    const first = await request(app).get(`/api/content/${accessToken}`);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ title: "Bastidores do episódio", linkUrl: "https://exemplo.com/bastidores", creatorName: "Duda Pro", creatorSlug: "duda-pro" });
    expect(first.body.accessToken).toBeUndefined();
    expect(first.body.usesRemaining).toBe(9);

    const second = await request(app).get(`/api/content/${accessToken}`);
    expect(second.body.usesRemaining).toBe(8);
  });

  it("limite de usos esgota o token (410) e token desconhecido é 404", async () => {
    const oneUse = await request(app)
      .post("/api/me/exclusive-content")
      .set("Authorization", `Bearer ${proToken}`)
      .send({ title: "Só uma vez", linkUrl: "https://exemplo.com/unico", maxUses: 1 });
    const token = oneUse.body.accessToken as string;
    expect((await request(app).get(`/api/content/${token}`)).status).toBe(200);
    const exhausted = await request(app).get(`/api/content/${token}`);
    expect(exhausted.status).toBe(410);
    expect((await request(app).get("/api/content/token-que-nao-existe")).status).toBe(404);
  });

  it("token expirado é 410", async () => {
    const created = await request(app)
      .post("/api/me/exclusive-content")
      .set("Authorization", `Bearer ${proToken}`)
      .send({ title: "Expirado", linkUrl: "https://exemplo.com/expirado", expiresInDays: 1 });
    await prisma.exclusiveContent.update({
      where: { id: created.body.id as string },
      data: { tokenExpiresAt: new Date(Date.now() - 1000) },
    });
    expect((await request(app).get(`/api/content/${created.body.accessToken}`)).status).toBe(410);
  });

  it("editar e apagar conteúdo; outro criador não vê nem edita", async () => {
    const updated = await request(app)
      .patch(`/api/me/exclusive-content/${contentId}`)
      .set("Authorization", `Bearer ${proToken}`)
      .send({ title: "Bastidores (atualizado)" });
    expect(updated.status).toBe(200);
    expect(updated.body.title).toBe("Bastidores (atualizado)");

    expect((await request(app).patch(`/api/me/exclusive-content/${contentId}`).set("Authorization", `Bearer ${freeToken}`).send({ title: "Titulo alheio" })).status).toBe(404);
    const removed = await request(app).delete(`/api/me/exclusive-content/${contentId}`).set("Authorization", `Bearer ${proToken}`);
    expect(removed.status).toBe(200);
    const list = await request(app).get("/api/me/exclusive-content").set("Authorization", `Bearer ${proToken}`);
    expect(list.body.map((c: { id: string }) => c.id)).not.toContain(contentId);
  });
});
