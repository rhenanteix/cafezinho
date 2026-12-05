import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/database/prisma";
import { sendDueReminders } from "../src/services/recurrence";

const creator = {
  name: "Rosa Recorrente",
  email: "rosa-recorrente@example.com",
  password: "segredo123",
  area: "Podcaster",
  bio: "Faço um podcast semanal sobre futebol de várzea.",
  slug: "rosa-recorrente",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/rosa", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "rosa@example.com",
  pixKeyType: "email",
  pixName: "Rosa Recorrente",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const outboxFile = path.join(os.tmpdir(), `cafezinho-outbox-subs-${process.pid}.jsonl`);

beforeAll(() => {
  process.env.MAIL_OUTBOX_PATH = outboxFile;
});

beforeEach(() => {
  fs.rmSync(outboxFile, { force: true });
});

function readOutbox(): Array<{ to: string; subject: string; text?: string }> {
  if (!fs.existsSync(outboxFile)) return [];
  return fs
    .readFileSync(outboxFile, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { to: string; subject: string; text?: string });
}

async function upgradeToPro(token: string) {
  const res = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
  expect(res.status).toBe(200);
}

describe("Tiers de assinatura — café todo mês (Fase 5, P1-2)", () => {
  let token = "";
  let tierId = "";

  it("Free não cria tier (403) — recurso Pro", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    token = res.body.token;
    const blocked = await request(app)
      .post("/api/me/tiers")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Café simples", amountCents: 500 });
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toMatch(/plano Pro/i);
  });

  it("Pro cria até 3 tiers ativos, com nome, valor e benefícios", async () => {
    await upgradeToPro(token);
    const created = await request(app)
      .post("/api/me/tiers")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Café simples", amountCents: 500, benefits: ["Nome no mural", "Agradecimento especial"] });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: "Café simples", amountCents: 500, active: true });
    expect(created.body.benefits).toEqual(["Nome no mural", "Agradecimento especial"]);
    tierId = created.body.id;

    for (const [name, amount] of [["Café com pão de queijo", 1000], ["Café premium", 2500]] as const) {
      const t = await request(app).post("/api/me/tiers").set("Authorization", `Bearer ${token}`).send({ name, amountCents: amount });
      expect(t.status).toBe(201);
    }
    const fourth = await request(app)
      .post("/api/me/tiers")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Café demais", amountCents: 5000 });
    expect(fourth.status).toBe(403);
    expect(fourth.body.message).toMatch(/3 planos mensais/i);
  });

  it("valida nome, valor e benefícios do tier", async () => {
    expect((await request(app).post("/api/me/tiers").set("Authorization", `Bearer ${token}`).send({ name: "x", amountCents: 500 })).status).toBe(422);
    expect((await request(app).post("/api/me/tiers").set("Authorization", `Bearer ${token}`).send({ name: "Ok", amountCents: 50 })).status).toBe(422);
    expect(
      (await request(app).post("/api/me/tiers").set("Authorization", `Bearer ${token}`).send({ name: "Ok", amountCents: 500, benefits: ["a", "b", "c", "d", "e", "f"] })).status,
    ).toBe(422);
  });

  it("página pública lista só os tiers ativos; painel lista todos", async () => {
    const pub = await request(app).get("/api/creators/rosa-recorrente/tiers");
    expect(pub.status).toBe(200);
    expect(pub.body).toHaveLength(3);
    expect(pub.body[0]).toMatchObject({ name: "Café simples", amountCents: 500 });
    expect(pub.body[0]).not.toHaveProperty("active");

    const mine = await request(app).get("/api/me/tiers").set("Authorization", `Bearer ${token}`);
    expect(mine.body).toHaveLength(3);

    const updated = await request(app)
      .patch(`/api/me/tiers/${tierId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ amountCents: 700 });
    expect(updated.status).toBe(200);
    expect(updated.body.amountCents).toBe(700);

    const removed = await request(app).delete(`/api/me/tiers/${tierId}`).set("Authorization", `Bearer ${token}`);
    expect(removed.status).toBe(200);
    expect(removed.body.active).toBe(false);

    const pubAfter = await request(app).get("/api/creators/rosa-recorrente/tiers");
    expect(pubAfter.body).toHaveLength(2);
  });
});

describe("Assinatura mensal — modo direto (lembrete, sem cobrança automática)", () => {
  let token = "";
  let tierId = "";
  let cancelUrl = "";
  let subscriptionId = "";

  it("criador Pro com tier ativo", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...creator, name: "Lia Lembrete", email: "lia-lembrete@example.com", slug: "lia-lembrete" });
    expect(res.status).toBe(201);
    token = res.body.token;
    await upgradeToPro(token);
    const tier = await request(app)
      .post("/api/me/tiers")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Café todo mês", amountCents: 1000, benefits: ["Conteúdo exclusivo"] });
    expect(tier.status).toBe(201);
    tierId = tier.body.id;
  });

  it("apoiador assina sem criar conta; e-mail de boas-vindas diz que não há cobrança automática", async () => {
    const res = await request(app).post("/api/creators/lia-lembrete/subscriptions").send({
      tierId,
      supporterName: "Bruno",
      supporterEmail: "bruno-apoiador@example.com",
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tierName: "Café todo mês", amountCents: 1000, status: "active", origin: "reminder" });
    expect(res.body.cancelUrl).toContain("/assinatura/");
    expect(res.body.cancelUrl).toContain("/cancelar");
    expect(res.body.duplicate).toBe(false);
    cancelUrl = res.body.cancelUrl as string;
    subscriptionId = res.body.id as string;
    const nextDue = new Date(res.body.nextDueAt as string);
    expect(nextDue.getTime() - Date.now()).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);

    const emails = readOutbox();
    const welcome = emails.find((e) => e.to === "bruno-apoiador@example.com");
    expect(welcome).toBeTruthy();
    expect(welcome!.subject).toContain("todo mês");
    expect(welcome!.text).toMatch(/não há cobrança automática/i);
    expect(welcome!.text).toContain("/assinatura/");
  });

  it("não duplica a assinatura do mesmo e-mail no mesmo tier", async () => {
    const res = await request(app).post("/api/creators/lia-lembrete/subscriptions").send({
      tierId,
      supporterName: "Bruno",
      supporterEmail: "bruno-apoiador@example.com",
    });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(subscriptionId);
    expect(res.body.duplicate).toBe(true);

    const mine = await request(app).get("/api/me/subscriptions").set("Authorization", `Bearer ${token}`);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({ supporterName: "Bruno", supporterEmail: "bruno-apoiador@example.com", status: "active" });
    expect(mine.body[0]).not.toHaveProperty("cancelToken");
  });

  it("exige e-mail válido e tier ativo; criador Free não recebe assinatura", async () => {
    const noEmail = await request(app).post("/api/creators/lia-lembrete/subscriptions").send({ tierId, supporterName: "Sem Email" });
    expect(noEmail.status).toBe(422);
    const badTier = await request(app)
      .post("/api/creators/lia-lembrete/subscriptions")
      .send({ tierId: "tier-que-nao-existe", supporterEmail: "x@example.com" });
    expect(badTier.status).toBe(404);
    const noCreator = await request(app)
      .post("/api/creators/ninguem/subscriptions")
      .send({ tierId, supporterEmail: "x@example.com" });
    expect(noCreator.status).toBe(404);
  });

  it("lembrete mensal: só para vencidos, com link Pix e cancelamento — e avança a próxima data", async () => {
    // Antes do vencimento, nada é enviado.
    expect((await sendDueReminders()).sent).toBe(0);

    // Vence a assinatura (mexe direto no banco, como o tempo faria).
    await prisma.subscription.update({ where: { id: subscriptionId }, data: { nextDueAt: new Date(Date.now() - 1000) } });
    const { sent } = await sendDueReminders();
    expect(sent).toBe(1);

    const emails = readOutbox();
    const reminder = emails.find((e) => e.to === "bruno-apoiador@example.com" && e.subject.includes("café mensal"));
    expect(reminder).toBeTruthy();
    expect(reminder!.text).toMatch(/só um lembrete — não houve cobrança automática/i);
    expect(reminder!.text).toContain("/lia-lembrete");
    expect(reminder!.text).toContain("/assinatura/");

    const updated = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
    expect(updated!.nextDueAt.getTime() - Date.now()).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
    // Não reenvia no mesmo dia: a próxima data já avançou.
    expect((await sendDueReminders()).sent).toBe(0);
  });

  it("pausar e retomar pelo painel; pausa não recebe lembrete", async () => {
    const paused = await request(app).post(`/api/me/subscriptions/${subscriptionId}/pause`).set("Authorization", `Bearer ${token}`);
    expect(paused.status).toBe(200);
    expect(paused.body.status).toBe("paused");

    await prisma.subscription.update({ where: { id: subscriptionId }, data: { nextDueAt: new Date(Date.now() - 1000) } });
    expect((await sendDueReminders()).sent).toBe(0);

    const resumed = await request(app).post(`/api/me/subscriptions/${subscriptionId}/resume`).set("Authorization", `Bearer ${token}`);
    expect(resumed.status).toBe(200);
    expect(resumed.body.status).toBe("active");
  });

  it("cancelamento em 1 clique pelo apoiador (link com token) funciona e é idempotente no link", async () => {
    const tokenFromUrl = cancelUrl.split("/assinatura/")[1].replace("/cancelar", "");
    const res = await request(app).post(`/api/subscriptions/${tokenFromUrl}/cancel`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, status: "cancelled" });

    const again = await request(app).post(`/api/subscriptions/${tokenFromUrl}/cancel`);
    expect(again.status).toBe(404);

    const bad = await request(app).post("/api/subscriptions/token-que-nao-existe/cancel");
    expect(bad.status).toBe(404);

    const mine = await request(app).get("/api/me/subscriptions").set("Authorization", `Bearer ${token}`);
    expect(mine.body[0].status).toBe("cancelled");
    expect(mine.body[0].cancelledAt).toBeTruthy();
  });

  it("cancelamento pelo criador e isolamento entre criadores", async () => {
    // Nova assinatura para cancelar pelo painel.
    const second = await request(app).post("/api/creators/lia-lembrete/subscriptions").send({
      tierId,
      supporterName: "Carla",
      supporterEmail: "carla-apoiadora@example.com",
    });
    expect(second.status).toBe(201);

    const other = await request(app)
      .post("/api/auth/register")
      .send({ ...creator, name: "Outro Criador", email: "outro-criador@example.com", slug: "outro-criador" });
    const otherToken = other.body.token as string;
    const foreign = await request(app)
      .post(`/api/me/subscriptions/${second.body.id}/cancel`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(foreign.status).toBe(404);

    const cancelled = await request(app)
      .post(`/api/me/subscriptions/${second.body.id}/cancel`)
      .set("Authorization", `Bearer ${token}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe("cancelled");
    expect((await request(app).get("/api/me/subscriptions").set("Authorization", `Bearer ${token}`)).body).toHaveLength(2);
  });
});
