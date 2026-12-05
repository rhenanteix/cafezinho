import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const creator = {
  name: "Beto Silva",
  email: "beto@example.com",
  password: "segredo123",
  area: "Podcaster",
  bio: "Faço um podcast semanal sobre futebol de várzea.",
  slug: "beto-silva",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/beto", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "529.982.247-25",
  pixKeyType: "cpf",
  pixName: "Beto Silva",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const otherCreator = {
  ...creator,
  name: "Carla Dias",
  email: "carla@example.com",
  slug: "carla-dias",
  pixKey: "carla@example.com",
  pixKeyType: "email",
  pixName: "Carla Dias",
  pixCity: "Recife",
};

describe("Pix no perfil do criador", () => {
  it("salva o Pix no cadastro, normaliza a chave e expõe na página pública", async () => {
    const res = await request(app).post("/api/auth/register").send(creator);
    expect(res.status).toBe(201);
    expect(res.body.user.pix).toEqual({ key: "52998224725", keyType: "cpf", name: "Beto Silva", city: "São Paulo" });

    const page = await request(app).get("/api/creators/beto-silva");
    expect(page.status).toBe(200);
    expect(page.body.pix).toEqual({ key: "52998224725", keyType: "cpf", name: "Beto Silva", city: "São Paulo" });
    expect(page.body.showSupports).toBe(true);
  });

  it("rejeita chave Pix inválida para o tipo e Pix sem nome/cidade", async () => {
    const badKey = await request(app)
      .post("/api/auth/register")
      .send({ ...creator, email: "ruim1@example.com", slug: "ruim-um", pixKey: "111.111.111-11" });
    expect(badKey.status).toBe(422);
    expect(badKey.body.fields).toHaveProperty("pixKey");

    const noName = await request(app)
      .post("/api/auth/register")
      .send({ ...creator, email: "ruim2@example.com", slug: "ruim-dois", pixName: "" });
    expect(noName.status).toBe(422);
    expect(noName.body.fields).toHaveProperty("pixName");
  });

  it("detecta o tipo da chave quando não informado e limpa o Pix quando a chave é apagada", async () => {
    const login = await request(app).post("/api/auth/login").send({ email: creator.email, password: creator.password });
    const token = login.body.token;
    // Troca para e-mail sem informar o tipo: o backend detecta.
    const updated = await request(app)
      .put("/api/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ pixKey: "beto@novo.com", pixName: "Beto Silva", pixCity: "São Paulo" });
    expect(updated.status).toBe(200);
    expect(updated.body.pix).toEqual({ key: "beto@novo.com", keyType: "email", name: "Beto Silva", city: "São Paulo" });
    // Apagar a chave limpa nome/cidade/tipo junto.
    const cleared = await request(app)
      .put("/api/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ pixKey: "" });
    expect(cleared.status).toBe(200);
    expect(cleared.body.pix).toBeNull();
    // Devolve o Pix para os testes seguintes.
    const restored = await request(app)
      .put("/api/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ pixKey: "529.982.247-25", pixKeyType: "cpf", pixName: "Beto Silva", pixCity: "São Paulo" });
    expect(restored.body.pix.key).toBe("52998224725");
  });
});

describe("Fluxo de apoio (já paguei)", () => {
  let token = "";
  let otherToken = "";
  let supportId = "";

  it("cria o segundo criador e faz login nos dois", async () => {
    const res = await request(app).post("/api/auth/register").send(otherCreator);
    expect(res.status).toBe(201);
    otherToken = res.body.token;
    const login = await request(app).post("/api/auth/login").send({ email: creator.email, password: creator.password });
    token = login.body.token;
    expect(token).toBeTruthy();
  });

  it("registra um apoio pendente sem criar conta de apoiador", async () => {
    const res = await request(app).post("/api/creators/beto-silva/supports").send({
      amountCents: 500,
      supporterName: "Ana",
      message: "Adoro o podcast!",
      idempotencyKey: "apoio-ana-1",
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("pending");
    expect(res.body.amountCents).toBe(500);
    expect(res.body.supporterName).toBe("Ana");
    expect(res.body.message).toBe("Adoro o podcast!");
    expect(res.body.duplicate).toBe(false);
    expect(res.body).not.toHaveProperty("supporterEmail");
    supportId = res.body.id;
  });

  it("não duplica o apoio com a mesma chave de idempotência", async () => {
    const res = await request(app).post("/api/creators/beto-silva/supports").send({
      amountCents: 500,
      supporterName: "Ana",
      message: "Adoro o podcast!",
      idempotencyKey: "apoio-ana-1",
    });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(supportId);
    expect(res.body.duplicate).toBe(true);

    const feed = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    expect(feed.body).toHaveLength(1);
  });

  it("não mostra o apoio pendente no feed público nem soma como recebido", async () => {
    const pub = await request(app).get("/api/creators/beto-silva/supports");
    expect(pub.body).toEqual([]);

    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.stats.supports).toEqual({ confirmedCount: 0, confirmedAmountCents: 0, pendingCount: 1, confirmedPspCount: 0, confirmedPspAmountCents: 0 });
  });

  it("valida valor, mensagem e link do apoio", async () => {
    const small = await request(app).post("/api/creators/beto-silva/supports").send({ amountCents: 50 });
    expect(small.status).toBe(422);
    const long = await request(app).post("/api/creators/beto-silva/supports").send({ amountCents: 500, message: "x".repeat(141) });
    expect(long.status).toBe(422);
    const badLink = await request(app)
      .post("/api/creators/beto-silva/supports")
      .send({ amountCents: 500, paymentLinkId: "link-que-nao-existe" });
    expect(badLink.status).toBe(404);
    const noCreator = await request(app).post("/api/creators/ninguem/supports").send({ amountCents: 500 });
    expect(noCreator.status).toBe(404);
  });

  it("o criador confirma o apoio e ele aparece no feed público", async () => {
    const decided = await request(app)
      .patch(`/api/me/supports/${supportId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "confirmed" });
    expect(decided.status).toBe(200);
    expect(decided.body.status).toBe("confirmed");

    const pub = await request(app).get("/api/creators/beto-silva/supports");
    expect(pub.body).toHaveLength(1);
    expect(pub.body[0]).toMatchObject({ amountCents: 500, supporterName: "Ana", message: "Adoro o podcast!" });

    const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.stats.supports).toEqual({ confirmedCount: 1, confirmedAmountCents: 500, pendingCount: 0, confirmedPspCount: 0, confirmedPspAmountCents: 0 });
  });

  it("não deixa decidir o mesmo apoio duas vezes nem outro criador decidir", async () => {
    const again = await request(app)
      .patch(`/api/me/supports/${supportId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "failed" });
    expect(again.status).toBe(404);

    const other = await request(app)
      .patch(`/api/me/supports/${supportId}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ status: "failed" });
    expect(other.status).toBe(404);
  });

  it("rejeita um apoio e ele nunca aparece no feed público", async () => {
    const created = await request(app).post("/api/creators/beto-silva/supports").send({
      amountCents: 1000,
      supporterName: "Falso",
      idempotencyKey: "apoio-falso-1",
    });
    const rejected = await request(app)
      .patch(`/api/me/supports/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "failed" });
    expect(rejected.body.status).toBe("failed");

    const pub = await request(app).get("/api/creators/beto-silva/supports");
    expect(pub.body).toHaveLength(1); // só o da Ana
  });

  it("respeita o consentimento de exibição: apoio confirmado e oculto não vai ao público", async () => {
    const created = await request(app).post("/api/creators/beto-silva/supports").send({
      amountCents: 700,
      supporterName: "Tímido",
      message: "Prefiro não aparecer",
      showPublic: false,
      idempotencyKey: "apoio-timido-1",
    });
    await request(app)
      .patch(`/api/me/supports/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "confirmed" });
    const pub = await request(app).get("/api/creators/beto-silva/supports");
    expect(pub.body).toHaveLength(1);
    expect(pub.body.map((s: { supporterName: string | null }) => s.supporterName)).not.toContain("Tímido");
  });

  it("exige auth para o feed do criador e para decidir", async () => {
    expect((await request(app).get("/api/me/supports")).status).toBe(401);
    expect((await request(app).patch(`/api/me/supports/${supportId}`).send({ status: "confirmed" })).status).toBe(401);
  });

  it("permite apoio anônimo (sem nome nem mensagem)", async () => {
    const res = await request(app).post("/api/creators/beto-silva/supports").send({ amountCents: 300, idempotencyKey: "apoio-anon-1" });
    expect(res.status).toBe(201);
    expect(res.body.supporterName).toBeNull();
    expect(res.body.message).toBeNull();
  });

  it("não duplica o apoio nem com dois envios simultâneos da mesma chave", async () => {
    const before = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    const payload = {
      amountCents: 1500,
      supporterName: "Concorrente",
      idempotencyKey: "apoio-concorrente-1",
    };
    const [a, b] = await Promise.all([
      request(app).post("/api/creators/beto-silva/supports").send(payload),
      request(app).post("/api/creators/beto-silva/supports").send(payload),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.body.id).toBe(b.body.id);

    const after = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    expect(after.body).toHaveLength(before.body.length + 1);
    expect(after.body.filter((s: { id: string }) => s.id === a.body.id)).toHaveLength(1);
  });
});
