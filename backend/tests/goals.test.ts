import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const creator = {
  name: "Duda Meta",
  email: "duda@example.com",
  password: "segredo123",
  area: "Ilustradora",
  bio: "Desenho tirinhas sobre o dia a dia de quem trabalha de casa.",
  slug: "duda-meta",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/duda", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "529.982.247-25",
  pixKeyType: "cpf",
  pixName: "Duda Meta",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const otherCreator = {
  ...creator,
  name: "Elisa Outra",
  email: "elisa@example.com",
  slug: "elisa-outra",
  pixKey: "elisa@example.com",
  pixKeyType: "email",
  pixName: "Elisa Outra",
  pixCity: "Recife",
};

async function createSupport(slug: string, body: Record<string, unknown>) {
  const res = await request(app).post(`/api/creators/${slug}/supports`).send(body);
  expect(res.status).toBe(201);
  return res.body as { id: string };
}

async function confirmSupport(token: string, id: string) {
  const res = await request(app).patch(`/api/me/supports/${id}`).set("Authorization", `Bearer ${token}`).send({ status: "confirmed" });
  expect(res.status).toBe(200);
  return res.body;
}

describe("Metas — CRUD e gate do plano Free", () => {
  let token = "";
  let otherToken = "";
  let goalId = "";

  it("cria o segundo criador e faz login nos dois", async () => {
    const res = await request(app).post("/api/auth/register").send(otherCreator);
    expect(res.status).toBe(201);
    otherToken = res.body.token;
    const me = await request(app).post("/api/auth/register").send(creator);
    expect(me.status).toBe(201);
    token = me.body.token;
    expect(me.body.user.plan).toBe("free");
    expect(me.body.user.weeklySummary).toBe(false);
  });

  it("exige auth para criar/listar metas do criador", async () => {
    expect((await request(app).post("/api/me/goals").send({ title: "X", targetCents: 1000 })).status).toBe(401);
    expect((await request(app).get("/api/me/goals")).status).toBe(401);
  });

  it("cria uma meta ativa com progresso zerado", async () => {
    const res = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Microfone novo", targetCents: 1000, deadline: "2099-12-31" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Microfone novo",
      targetCents: 1000,
      raisedCents: 0,
      confirmedCount: 0,
      percent: 0,
      status: "active",
    });
    expect(res.body.deadline).toContain("2099-12-31");
    goalId = res.body.id;
  });

  it("valida título, alvo e prazo da meta", async () => {
    const low = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Outra", targetCents: 50 });
    expect(low.status).toBe(422);
    const noTitle = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "X", targetCents: 1000 });
    expect(noTitle.status).toBe(422);
    const past = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Outra", targetCents: 1000, deadline: "2020-01-01" });
    expect(past.status).toBe(422);
  });

  it("o plano Free permite só 1 meta ativa", async () => {
    const second = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Segunda meta", targetCents: 5000 });
    expect(second.status).toBe(403);
  });

  it("lista pública mostra a meta com progresso zerado", async () => {
    const pub = await request(app).get("/api/creators/duda-meta/goals");
    expect(pub.status).toBe(200);
    expect(pub.body).toHaveLength(1);
    expect(pub.body[0]).toMatchObject({ id: goalId, raisedCents: 0, percent: 0, status: "active" });
    expect((await request(app).get("/api/creators/ninguem/goals")).status).toBe(404);
  });

  it("apoio pendente não soma no progresso; confirmado soma", async () => {
    const support = await createSupport("duda-meta", { amountCents: 500, supporterName: "Ana", goalId, idempotencyKey: "meta-ana-1" });
    const before = await request(app).get("/api/creators/duda-meta/goals");
    expect(before.body[0]).toMatchObject({ raisedCents: 0, percent: 0, confirmedCount: 0 });

    await confirmSupport(token, support.id);
    const after = await request(app).get("/api/creators/duda-meta/goals");
    expect(after.body[0]).toMatchObject({ raisedCents: 500, percent: 50, confirmedCount: 1 });
  });

  it("o segundo apoio confirmado bate a meta e ela vira concluída", async () => {
    const support = await createSupport("duda-meta", { amountCents: 500, supporterName: "Beto", goalId, idempotencyKey: "meta-beto-1" });
    await confirmSupport(token, support.id);

    const pub = await request(app).get("/api/creators/duda-meta/goals");
    expect(pub.body[0]).toMatchObject({ raisedCents: 1000, percent: 100, confirmedCount: 2, status: "completed" });

    const mine = await request(app).get("/api/me/goals").set("Authorization", `Bearer ${token}`);
    expect(mine.body[0].status).toBe("completed");
  });

  it("meta concluída não conta no limite: dá para criar outra meta ativa", async () => {
    const res = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Cadeira nova", targetCents: 5000 });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("active");
  });

  it("arquivar libera o limite; reativar com outra ativa é recusado", async () => {
    const mine = await request(app).get("/api/me/goals").set("Authorization", `Bearer ${token}`);
    const active = mine.body.find((g: { status: string }) => g.status === "active");
    const archived = await request(app)
      .patch(`/api/me/goals/${active.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "archived" });
    expect(archived.body.status).toBe("archived");

    // Arquivada some da lista pública.
    const pub = await request(app).get("/api/creators/duda-meta/goals");
    expect(pub.body.map((g: { id: string }) => g.id)).not.toContain(active.id);

    const third = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Terceira meta", targetCents: 2000 });
    expect(third.status).toBe(201);

    const reactivate = await request(app)
      .patch(`/api/me/goals/${active.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "active" });
    expect(reactivate.status).toBe(403);

    // Arquiva a terceira e reativa a segunda.
    await request(app).patch(`/api/me/goals/${third.body.id}`).set("Authorization", `Bearer ${token}`).send({ status: "archived" });
    const reactivated = await request(app)
      .patch(`/api/me/goals/${active.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "active" });
    expect(reactivated.body.status).toBe("active");
  });

  it("baixar o alvo abaixo do arrecadado conclui a meta; subir reabre", async () => {
    const mine = await request(app).get("/api/me/goals").set("Authorization", `Bearer ${token}`);
    const goal = mine.body.find((g: { title: string }) => g.title === "Cadeira nova");
    const support = await createSupport("duda-meta", { amountCents: 500, supporterName: "Cris", goalId: goal.id, idempotencyKey: "meta-cris-1" });
    await confirmSupport(token, support.id);

    const lowered = await request(app)
      .patch(`/api/me/goals/${goal.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ targetCents: 500 });
    expect(lowered.body).toMatchObject({ raisedCents: 500, percent: 100, status: "completed" });

    const raised = await request(app)
      .patch(`/api/me/goals/${goal.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ targetCents: 5000 });
    expect(raised.body).toMatchObject({ raisedCents: 500, percent: 10, status: "active" });
  });

  it("outro criador não edita, arquiva nem apaga a meta", async () => {
    const mine = await request(app).get("/api/me/goals").set("Authorization", `Bearer ${token}`);
    const goal = mine.body[0];
    expect((await request(app).patch(`/api/me/goals/${goal.id}`).set("Authorization", `Bearer ${otherToken}`).send({ title: "Roubada" })).status).toBe(404);
    expect((await request(app).delete(`/api/me/goals/${goal.id}`).set("Authorization", `Bearer ${otherToken}`)).status).toBe(404);
  });

  it("apoio com meta de outro criador (ou inexistente) é recusado", async () => {
    const mine = await request(app).get("/api/me/goals").set("Authorization", `Bearer ${otherToken}`);
    expect(mine.body).toEqual([]);
    const bad = await request(app)
      .post("/api/creators/duda-meta/supports")
      .send({ amountCents: 500, goalId: "meta-que-nao-existe" });
    expect(bad.status).toBe(404);
  });

  it("apagar a meta mantém os apoios, só desvincula (goalId null)", async () => {
    const mine = await request(app).get("/api/me/goals").set("Authorization", `Bearer ${token}`);
    const goal = mine.body.find((g: { title: string }) => g.title === "Cadeira nova");
    const deleted = await request(app).delete(`/api/me/goals/${goal.id}`).set("Authorization", `Bearer ${token}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.ok).toBe(true);

    const supports = await request(app).get("/api/me/supports").set("Authorization", `Bearer ${token}`);
    const cris = supports.body.find((s: { supporterName: string }) => s.supporterName === "Cris");
    expect(cris.goalId).toBeNull();
    expect((await request(app).delete(`/api/me/goals/${goal.id}`).set("Authorization", `Bearer ${token}`)).status).toBe(404);
  });
});
