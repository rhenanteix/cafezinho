import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/database/prisma";

const creator = {
  name: "Ana Analytics",
  email: "ana-analytics@example.com",
  password: "senha-segura-123",
  area: "Escritora",
  bio: "Escrevo crônicas sobre a vida no interior.",
  slug: "ana-analytics",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/ana", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "ana@example.com",
  pixKeyType: "email",
  pixName: "Ana Analytics",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const DAY = 86_400_000;

async function registerAndLogin(body: Record<string, unknown>) {
  const res = await request(app).post("/api/auth/register").send(body);
  expect(res.status).toBe(201);
  return { token: res.body.token as string, user: res.body.user as { id: string; slug: string } };
}

describe("Analytics — série, conversão, origem e CSV", () => {
  let token = "";
  let creatorId = "";
  let linkId = "";

  it("cria a criadora e exige auth no analytics", async () => {
    const { token: t, user } = await registerAndLogin(creator);
    token = t;
    creatorId = user.id;
    // Analytics completo (30/90 dias) e CSV são Pro (Fase 5 — §5.3):
    // upgrade mock para os testes abaixo (o limite do Free é testado em plan.test.ts).
    const plan = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    expect(plan.status).toBe(200);
    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    linkId = me.body.paymentLinks[0].id;

    const noAuth = await request(app).get("/api/me/analytics");
    expect(noAuth.status).toBe(401);
    const noAuthCsv = await request(app).get("/api/me/analytics/export");
    expect(noAuthCsv.status).toBe(401);
  });

  it("rejeita período inválido e usa 30 dias por padrão", async () => {
    for (const days of ["5", "abc", "0", "365"]) {
      const res = await request(app).get(`/api/me/analytics?days=${days}`).set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(400);
    }
    const res = await request(app).get("/api/me/analytics").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.days).toBe(30);
  });

  it("mostra zeros quando não há dados (nada de número inventado)", async () => {
    const res = await request(app).get("/api/me/analytics?days=7").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ views: 0, clicks: 0, supportsCreated: 0, supportsConfirmed: 0, confirmedAmountCents: 0 });
    expect(res.body.previousTotals).toEqual(res.body.totals);
    expect(res.body.series).toHaveLength(7);
    expect(res.body.series.every((p: { views: number }) => p.views === 0)).toBe(true);
    expect(res.body.conversionByLink).toHaveLength(2); // 1 link + Pix direto
    expect(res.body.conversionByLink[0].conversionRate).toBeNull();
    expect(res.body.origins).toEqual([]);
    expect(res.body.recentSupports).toEqual([]);
  });

  it("agrega eventos por dia, compara com o período anterior e mostra a origem", async () => {
    const now = Date.now();
    const today = new Date(now);
    const tenDaysAgo = new Date(now - 10 * DAY);
    // Eventos inseridos direto (com data explícita): 2 visitas hoje (uma
    // via Instagram), 1 visita há 10 dias (período anterior de 7 dias),
    // 1 clique no link hoje.
    await prisma.event.createMany({
      data: [
        { type: "view", creatorId, utmSource: "instagram", utmMedium: "social", createdAt: today },
        { type: "view", creatorId, createdAt: today },
        { type: "view", creatorId, createdAt: tenDaysAgo },
        { type: "click", creatorId, paymentLinkId: linkId, createdAt: today },
      ],
    });
    // Apoio confirmado hoje (R$ 10,00) vindo do WhatsApp, sem link (Pix direto).
    const support = await prisma.support.create({
      data: { creatorId, amountCents: 1000, status: "confirmed", createdAt: today },
    });
    await prisma.event.createMany({
      data: [
        { type: "support_created", creatorId, supportId: support.id, utmSource: "whatsapp", createdAt: today },
        { type: "support_confirmed", creatorId, supportId: support.id, createdAt: today },
      ],
    });

    const res = await request(app).get("/api/me/analytics?days=7").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ views: 2, clicks: 1, supportsCreated: 1, supportsConfirmed: 1, confirmedAmountCents: 1000 });
    expect(res.body.previousTotals.views).toBe(1);
    expect(res.body.previousTotals.confirmedAmountCents).toBe(0);
    const todayPoint = res.body.series.find((p: { date: string }) => p.date === today.toISOString().slice(0, 10));
    expect(todayPoint).toMatchObject({ views: 2, clicks: 1, supportsCreated: 1, supportsConfirmed: 1, confirmedAmountCents: 1000 });

    const linkRow = res.body.conversionByLink.find((r: { paymentLinkId: string | null }) => r.paymentLinkId === linkId);
    expect(linkRow).toMatchObject({ clicks: 1, confirmedCount: 0, conversionRate: 0 });
    const pixRow = res.body.conversionByLink.find((r: { paymentLinkId: string | null }) => r.paymentLinkId === null);
    expect(pixRow).toMatchObject({ label: "Pix direto", confirmedCount: 1, confirmedAmountCents: 1000, conversionRate: null });
    expect(res.body.conversionByAmount).toEqual([{ amountCents: 1000, confirmedCount: 1, totalCents: 1000 }]);

    const sources = Object.fromEntries(res.body.origins.map((o: { source: string; views: number }) => [o.source, o]));
    expect(sources.instagram.views).toBe(1);
    expect(sources.whatsapp.confirmedCount).toBe(1);
    expect(sources.whatsapp.confirmedAmountCents).toBe(1000);
    expect(res.body.recentSupports[0]).toMatchObject({ id: support.id, amountCents: 1000, source: "whatsapp" });
  });

  it("captura UTM e referrer na visita real via HTTP", async () => {
    const { token: t2 } = await registerAndLogin({
      ...creator,
      name: "Bia Origem",
      email: "bia-origem@example.com",
      slug: "bia-origem",
      pixKey: "bia@example.com",
    });
    const visit = await request(app)
      .get("/api/creators/bia-origem?utm_source=instagram&utm_medium=social&utm_campaign=bio")
      .set("Referer", "https://www.instagram.com/bia");
    expect(visit.status).toBe(200);
    const analytics = await request(app).get("/api/me/analytics?days=7").set("Authorization", `Bearer ${t2}`);
    expect(analytics.body.totals.views).toBe(1);
    expect(analytics.body.origins).toContainEqual(
      expect.objectContaining({ source: "instagram", views: 1 }),
    );
    // A mesma visita repetida no dia não conta de novo (dedupe da Fase 0).
    await request(app).get("/api/creators/bia-origem?utm_source=instagram");
    const again = await request(app).get("/api/me/analytics?days=7").set("Authorization", `Bearer ${t2}`);
    expect(again.body.totals.views).toBe(1);
  });

  it("exporta a série em CSV", async () => {
    const res = await request(app).get("/api/me/analytics/export?days=7").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.headers["content-disposition"]).toContain("cafezinho-analytics-7d.csv");
    const lines = res.text.trim().split("\n");
    expect(lines[0]).toBe("data,visitas,cliques,apoios_registrados,apoios_confirmados,valor_confirmado_centavos");
    expect(lines).toHaveLength(8); // cabeçalho + 7 dias
    const todayLine = lines.find((line: string) => line.startsWith(new Date().toISOString().slice(0, 10)));
    expect(todayLine).toContain(",2,1,1,1,1000");
  });

  it("lista os criadores públicos para o sitemap", async () => {
    const res = await request(app).get("/api/creators");
    expect(res.status).toBe(200);
    const slugs = (res.body as { slug: string }[]).map((c) => c.slug);
    expect(slugs).toContain("ana-analytics");
    expect(slugs).toContain("bia-origem");
  });
});
