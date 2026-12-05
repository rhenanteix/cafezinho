import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const creator = {
  name: "Paulo Plano",
  email: "paulo-plano@example.com",
  password: "segredo123",
  area: "Escritor",
  bio: "Escrevo crônicas sobre a vida no interior.",
  slug: "paulo-plano",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/paulo", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "paulo@example.com",
  pixKeyType: "email",
  pixName: "Paulo Plano",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

describe("Plano da plataforma — Free/Pro (Fase 5, §5.3)", () => {
  let token = "";

  it("começa no Free, com limites e preço do Pro visíveis (mock)", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    token = res.body.token;

    const plan = await request(app).get("/api/me/plan").set("Authorization", `Bearer ${token}`);
    expect(plan.status).toBe(200);
    expect(plan.body).toMatchObject({
      plan: "free",
      proSince: null,
      pspMode: "direct",
      priceCents: 1900,
      mock: true,
    });
    expect(plan.body.limits).toMatchObject({ activeGoals: 1, analyticsDays: 7, csvExport: false, widget: false, recurrence: false });
  });

  it("upgrade para o Pro é mock: muda o plano sem nenhuma cobrança real", async () => {
    const res = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    expect(res.status).toBe(200);
    expect(res.body.plan).toBe("pro");
    expect(res.body.mock).toBe(true);
    expect(res.body.proSince).toBeTruthy();
    expect(res.body.message).toMatch(/nenhuma cobrança real/i);

    const plan = await request(app).get("/api/me/plan").set("Authorization", `Bearer ${token}`);
    expect(plan.body.limits).toMatchObject({ activeGoals: null, analyticsDays: 90, csvExport: true, widget: true, recurrence: true });
  });

  it("downgrade volta para o Free e limpa o proSince", async () => {
    const res = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "free" });
    expect(res.status).toBe(200);
    expect(res.body.plan).toBe("free");
    expect(res.body.proSince).toBeNull();

    const bad = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "premium" });
    expect(bad.status).toBe(422);
    expect((await request(app).get("/api/me/plan")).status).toBe(401);
  });

  it("modo de recebimento: alterna entre Pix direto e PSP simulado (opt-in)", async () => {
    const mock = await request(app).post("/api/me/psp-mode").set("Authorization", `Bearer ${token}`).send({ pspMode: "mock" });
    expect(mock.status).toBe(200);
    expect(mock.body.pspMode).toBe("mock");
    expect(mock.body.message).toMatch(/simula/i);

    const direct = await request(app).post("/api/me/psp-mode").set("Authorization", `Bearer ${token}`).send({ pspMode: "direct" });
    expect(direct.status).toBe(200);
    expect(direct.body.pspMode).toBe("direct");
    expect(direct.body.message).toMatch(/direto para a sua conta/i);

    const bad = await request(app).post("/api/me/psp-mode").set("Authorization", `Bearer ${token}`).send({ pspMode: "stripe" });
    expect(bad.status).toBe(422);
  });
});

describe("Gates do plano Pro (Fase 5, §5.3)", () => {
  let token = "";

  it("cria um criador Free", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...creator, name: "Rita Free", email: "rita-free@example.com", slug: "rita-free" });
    expect(res.status).toBe(201);
    token = res.body.token;
  });

  it("Free não liga o widget (403) — e liga depois do upgrade", async () => {
    const blocked = await request(app).put("/api/me/widget").set("Authorization", `Bearer ${token}`).send({ enabled: true });
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toMatch(/plano Pro/i);

    const config = await request(app).get("/api/widget/rita-free/config");
    expect(config.body).toEqual({ slug: "rita-free", enabled: false });

    await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    const enabled = await request(app).put("/api/me/widget").set("Authorization", `Bearer ${token}`).send({ enabled: true });
    expect(enabled.status).toBe(200);
    expect(enabled.body.enabled).toBe(true);

    const publicConfig = await request(app).get("/api/widget/rita-free/config");
    expect(publicConfig.body.enabled).toBe(true);
  });

  it("Free não muda tema/capa/layout/café do dia nem liga o resumo semanal (403)", async () => {
    // Volta para o Free para testar os gates.
    await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "free" });
    for (const payload of [
      { theme: "oceano" },
      { coverUrl: "/uploads/capa.png" },
      { layout: "list" },
      { coffeeOfDayCents: 700 },
      { weeklySummary: true },
    ]) {
      const res = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send(payload);
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/plano Pro/i);
    }
    // Voltar ao padrão continua livre no Free.
    const plain = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ theme: "uva", layout: "card" });
    expect(plain.status).toBe(200);
  });

  it("Free vê só 7 dias de analytics (limitado, não recusado) e não exporta CSV", async () => {
    const analytics = await request(app).get("/api/me/analytics?days=30").set("Authorization", `Bearer ${token}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.days).toBe(7);
    expect(analytics.body.limitedToDays).toBe(7);

    const csv = await request(app).get("/api/me/analytics/export?days=7").set("Authorization", `Bearer ${token}`);
    expect(csv.status).toBe(403);

    await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    const csvPro = await request(app).get("/api/me/analytics/export?days=7").set("Authorization", `Bearer ${token}`);
    expect(csvPro.status).toBe(200);
    expect(csvPro.headers["content-type"]).toContain("text/csv");
  });
});
