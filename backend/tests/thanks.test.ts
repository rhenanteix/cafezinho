import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const creator = {
  name: "Fátima Agradece",
  email: "fatima@example.com",
  password: "segredo123",
  area: "Podcaster",
  bio: "Faço um podcast semanal sobre futebol de várzea.",
  slug: "fatima-agradece",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/fatima", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "529.982.247-25",
  pixKeyType: "cpf",
  pixName: "Fátima Agradece",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const otherCreator = {
  ...creator,
  name: "Gustavo Outro",
  email: "gustavo@example.com",
  slug: "gustavo-outro",
  pixKey: "gustavo@example.com",
  pixKeyType: "email",
  pixName: "Gustavo Outro",
  pixCity: "Recife",
};

async function confirmSupport(token: string, id: string) {
  const res = await request(app).patch(`/api/me/supports/${id}`).set("Authorization", `Bearer ${token}`).send({ status: "confirmed" });
  expect(res.status).toBe(200);
  return res.body;
}

describe("Mensagens de apoio — limite de 140 caracteres", () => {
  it("rejeita mensagem com 141 caracteres e aceita com 140", async () => {
    await request(app).post("/api/auth/register").send(creator);
    const long = await request(app)
      .post("/api/creators/fatima-agradece/supports")
      .send({ amountCents: 500, message: "x".repeat(141), idempotencyKey: "msg-141" });
    expect(long.status).toBe(422);
    const ok = await request(app)
      .post("/api/creators/fatima-agradece/supports")
      .send({ amountCents: 500, supporterName: "Lia", message: "x".repeat(140), idempotencyKey: "msg-140" });
    expect(ok.status).toBe(201);
    expect(ok.body.message).toHaveLength(140);
  });
});

describe("Agradecimento em 1 clique + ocultar/exibir mensagem", () => {
  let token = "";
  let otherToken = "";
  let pendingId = "";
  let confirmedId = "";

  it("cria o segundo criador, apoios pendente e confirmado", async () => {
    const res = await request(app).post("/api/auth/register").send(otherCreator);
    expect(res.status).toBe(201);
    otherToken = res.body.token;
    const login = await request(app).post("/api/auth/login").send({ email: creator.email, password: creator.password });
    token = login.body.token;

    const pending = await request(app)
      .post("/api/creators/fatima-agradece/supports")
      .send({ amountCents: 700, supporterName: "Pendente", message: "Ainda vou confirmar", idempotencyKey: "agrad-pendente-1" });
    pendingId = pending.body.id;
    const confirmed = await request(app)
      .post("/api/creators/fatima-agradece/supports")
      .send({ amountCents: 500, supporterName: "Rui", message: "Adoro o podcast!", idempotencyKey: "agrad-rui-1" });
    confirmedId = confirmed.body.id;
    await confirmSupport(token, confirmedId);
  });

  it("exige auth para agradecer e mudar visibilidade", async () => {
    expect((await request(app).post(`/api/me/supports/${confirmedId}/thank`).send({})).status).toBe(401);
    expect((await request(app).patch(`/api/me/supports/${confirmedId}/visibility`).send({ showPublic: false })).status).toBe(401);
  });

  it("não agradece apoio pendente nem de outro criador", async () => {
    expect((await request(app).post(`/api/me/supports/${pendingId}/thank`).set("Authorization", `Bearer ${token}`).send({})).status).toBe(404);
    expect((await request(app).post(`/api/me/supports/${confirmedId}/thank`).set("Authorization", `Bearer ${otherToken}`).send({})).status).toBe(404);
  });

  it("agradece em 1 clique com o texto pronto e registra data + texto", async () => {
    const res = await request(app).post(`/api/me/supports/${confirmedId}/thank`).set("Authorization", `Bearer ${token}`).send({});
    expect(res.status).toBe(200);
    expect(res.body.thankedAt).toBeTruthy();
    expect(res.body.thankMessage).toBe("Obrigado pelo café! Você fez meu dia.");
  });

  it("o agradecimento aparece no mural público junto com a mensagem", async () => {
    const pub = await request(app).get("/api/creators/fatima-agradece/supports");
    expect(pub.body).toHaveLength(1);
    expect(pub.body[0]).toMatchObject({
      supporterName: "Rui",
      message: "Adoro o podcast!",
      thankMessage: "Obrigado pelo café! Você fez meu dia.",
    });
    expect(pub.body[0].thankedAt).toBeTruthy();
  });

  it("agradece de novo com texto próprio (atualiza) e valida 140 caracteres", async () => {
    const long = await request(app)
      .post(`/api/me/supports/${confirmedId}/thank`)
      .set("Authorization", `Bearer ${token}`)
      .send({ message: "x".repeat(141) });
    expect(long.status).toBe(422);

    const custom = await request(app)
      .post(`/api/me/supports/${confirmedId}/thank`)
      .set("Authorization", `Bearer ${token}`)
      .send({ message: "Valeu, Rui! O episódio novo sai sexta." });
    expect(custom.status).toBe(200);
    expect(custom.body.thankMessage).toBe("Valeu, Rui! O episódio novo sai sexta.");
  });

  it("ocultar tira o apoio do mural; exibir traz de volta", async () => {
    const hidden = await request(app)
      .patch(`/api/me/supports/${confirmedId}/visibility`)
      .set("Authorization", `Bearer ${token}`)
      .send({ showPublic: false });
    expect(hidden.body.showPublic).toBe(false);
    expect(await request(app).get("/api/creators/fatima-agradece/supports")).toMatchObject({ body: [] });

    const shown = await request(app)
      .patch(`/api/me/supports/${confirmedId}/visibility`)
      .set("Authorization", `Bearer ${token}`)
      .send({ showPublic: true });
    expect(shown.body.showPublic).toBe(true);
    const pub = await request(app).get("/api/creators/fatima-agradece/supports");
    expect(pub.body).toHaveLength(1);

    // Outro criador não muda a visibilidade.
    expect(
      (await request(app).patch(`/api/me/supports/${confirmedId}/visibility`).set("Authorization", `Bearer ${otherToken}`).send({ showPublic: false })).status,
    ).toBe(404);
  });
});
