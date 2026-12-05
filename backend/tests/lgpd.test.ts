import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

let n = 0;

async function registerAgent() {
  n += 1;
  const data = {
    name: "Carla LGPD",
    email: `carla-lgpd-${n}@example.com`,
    password: "senha-segura123",
    area: "Escritora",
    bio: "Escrevo crônicas sobre o cotidiano da cidade.",
    slug: `carla-lgpd-${n}`,
    socials: { instagram: "instagram.com/carla" },
    paymentLinks: [{ url: "https://nubank.com.br/cobrar/carla", label: "Um café (R$ 5,00)", amountCents: 500 }],
    acceptedTerms: true,
  };
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send(data);
  expect(res.status).toBe(201);
  return { agent, data, token: res.body.token as string };
}

describe("LGPD — Fase 0", () => {
  it("exports all account data without secrets", async () => {
    const { agent, token, data } = await registerAgent();
    const res = await agent.get("/api/me/export").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.account.email).toBe(data.email);
    expect(res.body.account.slug).toBe(data.slug);
    expect(res.body.account.termsVersion).toBe("1.0");
    expect(res.body.socials.instagram).toBe("https://instagram.com/carla");
    expect(res.body.paymentLinks).toHaveLength(1);
    expect(res.body.stats).toEqual({ views: 0, clicks: 0, supports: { confirmedCount: 0, confirmedAmountCents: 0, pendingCount: 0, confirmedPspCount: 0, confirmedPspAmountCents: 0 } });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|senha-segura123|cafezinho\.refresh/i);
  });

  it("requires auth for export", async () => {
    const res = await request(app).get("/api/me/export");
    expect(res.status).toBe(401);
  });

  it("deletes the account: anonymizes, frees the slug and blocks login", async () => {
    const { agent, token, data } = await registerAgent();

    const wrong = await agent.delete("/api/me").set("Authorization", `Bearer ${token}`).send({ password: "errada" });
    expect(wrong.status).toBe(401);

    const ok = await agent.delete("/api/me").set("Authorization", `Bearer ${token}`).send({ password: data.password });
    expect(ok.status).toBe(200);

    const login = await request(app).post("/api/auth/login").send({ email: data.email, password: data.password });
    expect(login.status).toBe(401);

    const page = await request(app).get(`/api/creators/${data.slug}`);
    expect(page.status).toBe(404);

    const free = await request(app).get(`/api/slugs/${data.slug}/availability`);
    expect(free.body.available).toBe(true);

    // O access token antigo não abre mais a conta.
    const me = await agent.get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.status).toBe(401);
    const refresh = await agent.post("/api/auth/refresh");
    expect(refresh.status).toBe(401);
  });
});
