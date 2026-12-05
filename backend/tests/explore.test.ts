import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const base = {
  password: "senha-segura-123",
  area: "Criadora",
  bio: "Conteúdo feito com carinho para quem acompanha meu trabalho.",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/explore", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "explore@example.com",
  pixKeyType: "email",
  pixName: "Explore Teste",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

async function register(overrides: Record<string, unknown>) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ ...base, ...overrides });
  expect(res.status).toBe(201);
  return res.body.token as string;
}

async function confirmSupport(slug: string, token: string, amountCents: number, goalId?: string) {
  const created = await request(app)
    .post(`/api/creators/${slug}/supports`)
    .send({ amountCents, supporterName: "Apoiador", goalId: goalId ?? undefined, idempotencyKey: `explore-${slug}-${amountCents}-${Date.now()}` });
  expect(created.status).toBe(201);
  const decided = await request(app)
    .patch(`/api/me/supports/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "confirmed" });
  expect(decided.status).toBe(200);
}

describe("Explorar — vitrine pública de criadores", () => {
  let anaToken = "";

  it("só mostra criadores elegíveis (com Pix, com link, discoverable)", async () => {
    anaToken = await register({ name: "Ana Explora", email: "ana-explora@example.com", slug: "ana-explora", category: "musica" });
    await register({
      name: "Bruno Sem Pix",
      email: "bruno-sempix@example.com",
      slug: "bruno-sempix",
      category: "musica",
      pixKey: undefined,
      pixKeyType: undefined,
      pixName: undefined,
      pixCity: undefined,
    });
    const carlaToken = await register({ name: "Carla Escondida", email: "carla-escondida@example.com", slug: "carla-escondida", category: "musica" });
    await request(app).put("/api/me").set("Authorization", `Bearer ${carlaToken}`).send({ discoverable: false });
    await register({ name: "Diego Ilustra", email: "diego-ilustra@example.com", slug: "diego-ilustra", category: "ilustracao" });

    const res = await request(app).get("/api/creators/explore?category=musica");
    expect(res.status).toBe(200);
    const slugs = res.body.creators.map((c: { slug: string }) => c.slug);
    expect(slugs).toContain("ana-explora");
    expect(slugs).not.toContain("bruno-sempix");
    expect(slugs).not.toContain("carla-escondida");
    expect(res.body).toMatchObject({ page: 1, pageSize: 12, total: 1, totalPages: 1 });

    const all = await request(app).get("/api/creators/explore");
    const allSlugs = all.body.creators.map((c: { slug: string }) => c.slug);
    expect(allSlugs).toContain("ana-explora");
    expect(allSlugs).toContain("diego-ilustra");
    expect(allSlugs).not.toContain("bruno-sempix");
    expect(allSlugs).not.toContain("carla-escondida");
  });

  it("filtra por busca (nome, slug e área) e por categoria", async () => {
    const byName = await request(app).get("/api/creators/explore?q=ana%20explora");
    expect(byName.body.creators.map((c: { slug: string }) => c.slug)).toEqual(["ana-explora"]);

    const byArea = await request(app).get("/api/creators/explore?q=ilustra");
    expect(byArea.body.creators.map((c: { slug: string }) => c.slug)).toContain("diego-ilustra");

    const byCategory = await request(app).get("/api/creators/explore?category=ilustracao");
    const slugs = byCategory.body.creators.map((c: { slug: string }) => c.slug);
    expect(slugs).toContain("diego-ilustra");
    expect(slugs).not.toContain("ana-explora");
  });

  it("ordena por mais apoiados e por perto da meta", async () => {
    await register({ name: "Eva Cantora", email: "eva-cantora@example.com", slug: "eva-cantora", category: "musica" });
    await confirmSupport("ana-explora", anaToken, 500);
    // Ana tem 1 apoio confirmado; Eva, nenhum — "mais apoiados" põe Ana antes.
    const supported = await request(app).get("/api/creators/explore?category=musica&sort=supported");
    const supportedSlugs = supported.body.creators.map((c: { slug: string }) => c.slug);
    expect(supportedSlugs[0]).toBe("ana-explora");
    expect(supported.body.creators[0]).toMatchObject({ supportsCount: 1, confirmedAmountCents: 500 });

    const diegoToken = await register({ name: "Diego Meta", email: "diego-meta@example.com", slug: "diego-meta", category: "ilustracao" });
    const goal = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${diegoToken}`)
      .send({ title: "Mesa digitalizadora", targetCents: 1000 });
    expect(goal.status).toBe(201);
    await confirmSupport("diego-meta", diegoToken, 500, goal.body.id);

    const nearGoal = await request(app).get("/api/creators/explore?category=ilustracao&sort=near-goal");
    expect(nearGoal.body.creators[0]).toMatchObject({
      slug: "diego-meta",
      goal: { title: "Mesa digitalizadora", targetCents: 1000, raisedCents: 500, percent: 50 },
    });
    // Diego Ilustra não tem meta — fica depois de quem está perto da meta.
    expect(nearGoal.body.creators.map((c: { slug: string }) => c.slug)).toContain("diego-ilustra");
  });

  it("rejeita ordenação, categoria e página inválidas", async () => {
    expect((await request(app).get("/api/creators/explore?sort=aleatorio")).status).toBe(422);
    expect((await request(app).get("/api/creators/explore?category=esporte")).status).toBe(422);
    expect((await request(app).get("/api/creators/explore?page=0")).status).toBe(422);
  });

  it("o card traz meta, selo e progresso — e nunca e-mail ou senha", async () => {
    const res = await request(app).get("/api/creators/explore?category=ilustracao&sort=near-goal");
    const diego = res.body.creators.find((c: { slug: string }) => c.slug === "diego-meta");
    expect(diego).toMatchObject({
      name: "Diego Meta",
      category: "ilustracao",
      // Confirmar o apoio marca o selo "Pix verificado" sozinho (Fase 3).
      pixVerified: true,
      supportsCount: 1,
      confirmedAmountCents: 500,
    });
    expect(JSON.stringify(diego)).not.toMatch(/passwordHash|email|@example\.com/);
  });
});
