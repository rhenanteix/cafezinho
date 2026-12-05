import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const withPix = {
  name: "Catarina Tema",
  email: "catarina-tema@example.com",
  password: "senha-segura-123",
  area: "Música",
  bio: "Canto e componho músicas sobre a cidade.",
  slug: "catarina-tema",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/catarina", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "catarina@example.com",
  pixKeyType: "email",
  pixName: "Catarina Tema",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const withoutPix = {
  ...withPix,
  name: "Diego Sem Pix",
  email: "diego-sempix@example.com",
  slug: "diego-sempix",
  pixKey: undefined,
  pixKeyType: undefined,
  pixName: undefined,
  pixCity: undefined,
};

describe("Personalização da página — tema, capa, layout, café do dia e selo", () => {
  let token = "";

  it("cria a criadora com os padrões (tema uva, layout cartão, sem selo)", async () => {
    const res = await request(app).post("/api/auth/register").send(withPix);
    expect(res.status).toBe(201);
    token = res.body.token;
    // Temas/capa/layout são Pro (Fase 5 — §5.3): upgrade mock para os testes abaixo.
    const plan = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
    expect(plan.status).toBe(200);
    const page = await request(app).get("/api/creators/catarina-tema?preview=1");
    expect(page.body).toMatchObject({
      theme: "uva",
      coverUrl: null,
      layout: "card",
      coffeeOfDayCents: null,
      pixVerified: false,
    });
  });

  it("rejeita tema, layout, capa e café do dia inválidos", async () => {
    const badTheme = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ theme: "neon" });
    expect(badTheme.status).toBe(422);
    const badLayout = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ layout: "grade" });
    expect(badLayout.status).toBe(422);
    const badCover = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ coverUrl: "notaurl" });
    expect(badCover.status).toBe(422);
    const badCoffee = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ coffeeOfDayCents: 50 });
    expect(badCoffee.status).toBe(422);
  });

  it("salva tema, capa, layout e café do dia e expõe na página pública", async () => {
    const res = await request(app)
      .put("/api/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ theme: "oceano", coverUrl: "/uploads/capa.png", layout: "list", coffeeOfDayCents: 700 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ theme: "oceano", coverUrl: "/uploads/capa.png", layout: "list", coffeeOfDayCents: 700 });
    const page = await request(app).get("/api/creators/catarina-tema?preview=1");
    expect(page.body).toMatchObject({ theme: "oceano", coverUrl: "/uploads/capa.png", layout: "list", coffeeOfDayCents: 700 });
  });

  it("não deixa marcar o selo sem Pix configurado", async () => {
    const res = await request(app).post("/api/auth/register").send(withoutPix);
    expect(res.status).toBe(201);
    const noPixToken = res.body.token;
    const denied = await request(app).put("/api/me").set("Authorization", `Bearer ${noPixToken}`).send({ pixVerified: true });
    expect(denied.status).toBe(422);
    expect(denied.body.fields).toHaveProperty("pixVerified");
  });

  it("marca o selo manualmente quando há Pix e o apaga junto com o Pix", async () => {
    const marked = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ pixVerified: true });
    expect(marked.status).toBe(200);
    expect(marked.body.pixVerified).toBe(true);
    const page = await request(app).get("/api/creators/catarina-tema?preview=1");
    expect(page.body.pixVerified).toBe(true);

    const cleared = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ pixKey: "" });
    expect(cleared.status).toBe(200);
    expect(cleared.body.pix).toBeNull();
    expect(cleared.body.pixVerified).toBe(false);
  });

  it("marca o selo sozinho ao primeiro apoio confirmado", async () => {
    // Devolve o Pix (o selo continua apagado até haver apoio confirmado).
    const restored = await request(app)
      .put("/api/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ pixKey: "catarina@example.com", pixKeyType: "email", pixName: "Catarina Tema", pixCity: "São Paulo" });
    expect(restored.status).toBe(200);
    expect(restored.body.pixVerified).toBe(false);

    const created = await request(app).post("/api/creators/catarina-tema/supports").send({
      amountCents: 500,
      supporterName: "Fã",
      idempotencyKey: "apoio-catarina-1",
    });
    expect(created.status).toBe(201);
    const decided = await request(app)
      .patch(`/api/me/supports/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "confirmed" });
    expect(decided.status).toBe(200);

    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.pixVerified).toBe(true);
  });
});
