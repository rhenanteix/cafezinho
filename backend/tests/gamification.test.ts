import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { computeStreak, badgesForCount } from "../src/services/gamification";

const creator = {
  name: "Lia Games",
  email: "lia-games@example.com",
  password: "senha-segura-123",
  area: "Streamer",
  bio: "Jogo e comento jogos independentes ao vivo.",
  slug: "lia-games",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/lia", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "lia@example.com",
  pixKeyType: "email",
  pixName: "Lia Games",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

let token = "";

async function supportAndConfirm(amountCents: number, name: string, email: string, showPublic = true) {
  const created = await request(app)
    .post("/api/creators/lia-games/supports")
    .send({ amountCents, supporterName: name, supporterEmail: email, showPublic });
  expect(created.status).toBe(201);
  const decided = await request(app)
    .patch(`/api/me/supports/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "confirmed" });
  expect(decided.status).toBe(200);
  return created.body.id as string;
}

describe("Gamificação — selos, ranking e streak (Fase 6, P2-1)", () => {
  it("ranking vazio para criador sem apoios confirmados", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    token = res.body.token as string;
    const ranking = await request(app).get("/api/creators/lia-games/ranking");
    expect(ranking.status).toBe(200);
    expect(ranking.body).toEqual([]);
    expect((await request(app).get("/api/creators/slug-que-nao-existe/ranking")).status).toBe(404);
  });

  it("1 café confirmado e consentido: selo 'primeiro café' no ranking público", async () => {
    await supportAndConfirm(500, "Bia", "bia@example.com");
    const ranking = await request(app).get("/api/creators/lia-games/ranking");
    expect(ranking.body).toHaveLength(1);
    expect(ranking.body[0]).toMatchObject({ name: "Bia", totalCents: 500, confirmedCount: 1, streakMonths: 1 });
    expect(ranking.body[0].badges).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "first_coffee", label: "Primeiro café" })]),
    );
  });

  it("sem consentimento de exibição: fora do ranking público, visível no painel", async () => {
    await supportAndConfirm(1500, "Cadu", "cadu@example.com", false);
    const ranking = await request(app).get("/api/creators/lia-games/ranking");
    expect(ranking.body.map((r: { name: string }) => r.name)).not.toContain("Cadu");
    const mine = await request(app).get("/api/me/gamification").set("Authorization", `Bearer ${token}`);
    expect(mine.status).toBe(200);
    const cadu = mine.body.find((r: { name: string }) => r.name === "Cadu");
    expect(cadu).toMatchObject({ totalCents: 1500, consented: false, supporterEmail: "cadu@example.com" });
  });

  it("5 cafés: selo '5 cafés'; 10 cafés: selo '10 cafés'", async () => {
    for (let i = 0; i < 4; i++) await supportAndConfirm(500, "Bia", "bia@example.com");
    let ranking = await request(app).get("/api/creators/lia-games/ranking");
    let bia = ranking.body.find((r: { name: string }) => r.name === "Bia");
    expect(bia.confirmedCount).toBe(5);
    expect(bia.badges).toEqual(expect.arrayContaining([expect.objectContaining({ id: "five_coffees" })]));
    for (let i = 0; i < 5; i++) await supportAndConfirm(500, "Bia", "bia@example.com");
    ranking = await request(app).get("/api/creators/lia-games/ranking");
    bia = ranking.body.find((r: { name: string }) => r.name === "Bia");
    expect(bia.confirmedCount).toBe(10);
    expect(bia.badges).toEqual(expect.arrayContaining([expect.objectContaining({ id: "ten_coffees" })]));
  });

  it("apoiador do mês: quem mais apoiou no mês corrente ganha o selo", async () => {
    const ranking = await request(app).get("/api/creators/lia-games/ranking");
    const bia = ranking.body.find((r: { name: string }) => r.name === "Bia");
    expect(bia.badges).toEqual(expect.arrayContaining([expect.objectContaining({ id: "supporter_of_month" })]));
  });

  it("mural público mostra os selos do apoiador no apoio", async () => {
    const feed = await request(app).get("/api/creators/lia-games/supports");
    expect(feed.status).toBe(200);
    expect(feed.body.length).toBeGreaterThan(0);
    const biaSupport = feed.body.find((s: { supporterName: string }) => s.supporterName === "Bia");
    expect(biaSupport.badges).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "first_coffee" }), expect.objectContaining({ id: "ten_coffees" })]),
    );
  });
});

describe("Gamificação — regras puras (streak e selos)", () => {
  it("streak conta meses consecutivos até o mês corrente", () => {
    const now = new Date("2026-12-15T12:00:00.000Z");
    expect(computeStreak(["2026-10", "2026-11", "2026-12"], now)).toBe(3);
    expect(computeStreak(["2026-11", "2026-12"], now)).toBe(2);
    expect(computeStreak(["2026-12"], now)).toBe(1);
  });

  it("streak sobrevive sem apoio no mês corrente, mas quebra com buraco", () => {
    const now = new Date("2026-12-15T12:00:00.000Z");
    expect(computeStreak(["2026-10", "2026-11"], now)).toBe(2);
    expect(computeStreak(["2026-09", "2026-11"], now)).toBe(1);
    expect(computeStreak(["2026-09", "2026-10"], now)).toBe(0);
    expect(computeStreak([], now)).toBe(0);
  });

  it("selos por quantidade: 0, 1, 5 e 10 cafés", () => {
    expect(badgesForCount(0, false)).toEqual([]);
    expect(badgesForCount(1, false)).toEqual(["first_coffee"]);
    expect(badgesForCount(5, false)).toEqual(["first_coffee", "five_coffees"]);
    expect(badgesForCount(10, true)).toEqual(["first_coffee", "five_coffees", "ten_coffees", "supporter_of_month"]);
  });
});
