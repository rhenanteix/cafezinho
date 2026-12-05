import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { signWebhookPayload } from "../src/services/creatorWebhooks";

const creator = {
  name: "Kai Streamer",
  email: "kai-streamer@example.com",
  password: "senha-segura-123",
  area: "Streamer",
  bio: "Transmito jogos e converso com o chat toda noite.",
  slug: "kai-streamer",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/kai", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "kai@example.com",
  pixKeyType: "email",
  pixName: "Kai Streamer",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

interface Captured {
  event: string | undefined;
  signature: string | undefined;
  body: string;
}

let token = "";
let webhookId = "";
let webhookSecret = "";
let receiverUrl = "";
const captured: Captured[] = [];

function startReceiver(): Promise<http.Server> {
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      captured.push({
        event: req.headers["x-cafezinho-event"] as string | undefined,
        signature: req.headers["x-cafezinho-signature"] as string | undefined,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const port = (server.address() as AddressInfo).port;
      receiverUrl = `http://127.0.0.1:${port}/hook`;
      resolve(server);
    });
  });
}

function verifySignature(entry: Captured, secret: string): boolean {
  if (!entry.signature) return false;
  const expected = signWebhookPayload(secret, entry.body);
  const a = Buffer.from(entry.signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

describe("Integrações — webhook do criador (Fase 6, P2-5)", () => {
  let server: http.Server;

  it("cadastra webhook: segredo aparece só na criação; validação de URL e eventos", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    token = res.body.token as string;
    server = await startReceiver();

    const badUrl = await request(app)
      .post("/api/me/webhooks")
      .set("Authorization", `Bearer ${token}`)
      .send({ url: "nota-url", events: ["support_confirmed"] });
    expect(badUrl.status).toBe(422);

    const badEvent = await request(app)
      .post("/api/me/webhooks")
      .set("Authorization", `Bearer ${token}`)
      .send({ url: receiverUrl, events: ["evento_que_nao_existe"] });
    expect(badEvent.status).toBe(422);

    const created = await request(app)
      .post("/api/me/webhooks")
      .set("Authorization", `Bearer ${token}`)
      .send({ url: receiverUrl, events: ["support_confirmed", "goal_reached", "subscription_created"] });
    expect(created.status).toBe(201);
    expect(created.body.secret).toMatch(/^[0-9a-f]{64}$/);
    expect(created.body).toMatchObject({ url: receiverUrl, active: true, lastStatus: null });
    webhookId = created.body.id as string;
    webhookSecret = created.body.secret as string;

    const list = await request(app).get("/api/me/webhooks").set("Authorization", `Bearer ${token}`);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].secret).toBeUndefined();
  });

  it("apoio confirmado dispara o webhook com assinatura HMAC válida", async () => {
    const created = await request(app)
      .post("/api/creators/kai-streamer/supports")
      .send({ amountCents: 700, supporterName: "Mara", supporterEmail: "mara@example.com", message: "Boa live!" });
    expect(created.status).toBe(201);
    const decided = await request(app)
      .patch(`/api/me/supports/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "confirmed" });
    expect(decided.status).toBe(200);

    expect(captured).toHaveLength(1);
    expect(captured[0].event).toBe("support_confirmed");
    expect(verifySignature(captured[0], webhookSecret)).toBe(true);
    const payload = JSON.parse(captured[0].body) as { event: string; data: Record<string, unknown> };
    expect(payload.event).toBe("support_confirmed");
    expect(payload.data).toMatchObject({ amountCents: 700, supporterName: "Mara", message: "Boa live!" });

    const list = await request(app).get("/api/me/webhooks").set("Authorization", `Bearer ${token}`);
    expect(list.body[0].lastStatus).toBe(200);
  });

  it("meta batida dispara goal_reached; desativar pausa as entregas", async () => {
    const goal = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Webcam nova", targetCents: 500 });
    expect(goal.status).toBe(201);
    const created = await request(app)
      .post("/api/creators/kai-streamer/supports")
      .send({ amountCents: 500, supporterName: "Mara", supporterEmail: "mara@example.com", goalId: goal.body.id });
    await request(app).patch(`/api/me/supports/${created.body.id}`).set("Authorization", `Bearer ${token}`).send({ status: "confirmed" });

    const goalEvents = captured.filter((c) => c.event === "goal_reached");
    expect(goalEvents).toHaveLength(1);
    expect(verifySignature(goalEvents[0], webhookSecret)).toBe(true);
    expect(JSON.parse(goalEvents[0].body).data).toMatchObject({ title: "Webcam nova", targetCents: 500, raisedCents: 500 });

    const off = await request(app)
      .patch(`/api/me/webhooks/${webhookId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ active: false });
    expect(off.body.active).toBe(false);
    const before = captured.length;
    const created2 = await request(app)
      .post("/api/creators/kai-streamer/supports")
      .send({ amountCents: 500, supporterName: "Mara", supporterEmail: "mara@example.com" });
    await request(app).patch(`/api/me/supports/${created2.body.id}`).set("Authorization", `Bearer ${token}`).send({ status: "confirmed" });
    expect(captured.length).toBe(before);

    const removed = await request(app).delete(`/api/me/webhooks/${webhookId}`).set("Authorization", `Bearer ${token}`);
    expect(removed.status).toBe(200);
    server.close();
  });

  it("nova assinatura dispara subscription_created", async () => {
    server = await startReceiver();
    const created = await request(app)
      .post("/api/me/webhooks")
      .set("Authorization", `Bearer ${token}`)
      .send({ url: receiverUrl, events: ["subscription_created"] });
    expect(created.status).toBe(201);
    webhookSecret = created.body.secret as string;
    await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    const tier = await request(app)
      .post("/api/me/tiers")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Apoiador", amountCents: 1000 });
    expect(tier.status).toBe(201);
    captured.length = 0;
    const sub = await request(app)
      .post("/api/creators/kai-streamer/subscriptions")
      .send({ tierId: tier.body.id, supporterName: "Mara", supporterEmail: "mara@example.com" });
    expect(sub.status).toBe(201);
    expect(captured).toHaveLength(1);
    expect(captured[0].event).toBe("subscription_created");
    expect(verifySignature(captured[0], webhookSecret)).toBe(true);
    expect(JSON.parse(captured[0].body).data).toMatchObject({ tierName: "Apoiador", amountCents: 1000, supporterName: "Mara" });
    server.close();
  });
});

describe("Integrações — overlay para OBS/Streamlabs (Fase 6, P2-5)", () => {
  it("JSON com os últimos apoios confirmados; HTML simples para a fonte do OBS", async () => {
    const json = await request(app).get("/api/creators/kai-streamer/overlay?format=json");
    expect(json.status).toBe(200);
    expect(json.body.creator).toMatchObject({ slug: "kai-streamer", name: "Kai Streamer" });
    expect(json.body.supports.length).toBeGreaterThan(0);
    expect(json.body.supports[0]).toMatchObject({ supporterName: "Mara", amountCents: 500 });
    expect(json.body.supports[0].supporterEmail).toBeUndefined();

    const html = await request(app).get("/api/creators/kai-streamer/overlay");
    expect(html.status).toBe(200);
    expect(html.headers["content-type"]).toMatch(/text\/html/);
    expect(html.text).toContain("Últimos cafés");
    expect(html.text).toContain("Mara");
    expect((await request(app).get("/api/creators/slug-que-nao-existe/overlay")).status).toBe(404);
  });
});
