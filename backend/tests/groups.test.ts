import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

const owner = {
  name: "Pod Um",
  email: "pod-um@example.com",
  password: "senha-segura-123",
  area: "Podcaster",
  bio: "Podcast sobre cultura pop gravado em dupla.",
  slug: "pod-um",
  socials: {},
  paymentLinks: [{ url: "https://nubank.com.br/cobrar/podum", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
  pixKey: "pod-um@example.com",
  pixKeyType: "email",
  pixName: "Pod Um",
  pixCity: "São Paulo",
  acceptedTerms: true,
};

const member = { ...owner, name: "Pod Dois", email: "pod-dois@example.com", slug: "pod-dois" };
const stranger = { ...owner, name: "Forasteiro", email: "forasteiro@example.com", slug: "forasteiro" };

let ownerToken = "";
let memberToken = "";
let strangerToken = "";
let groupId = "";

async function supportAndConfirm(slug: string, token: string, amountCents: number, goalId?: string) {
  const created = await request(app)
    .post(`/api/creators/${slug}/supports`)
    .send({ amountCents, supporterName: "Ouvinte", supporterEmail: "ouvinte@example.com", goalId: goalId ?? null });
  expect(created.status).toBe(201);
  const decided = await request(app)
    .patch(`/api/me/supports/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "confirmed" });
  expect(decided.status).toBe(200);
}

describe("Equipes / coletivos (Fase 6, P2-7)", () => {
  it("cria grupo com slug próprio; slug inválido, reservado e duplicado são recusados", async () => {
    for (const [data, key] of [
      [owner, "ownerToken"],
      [member, "memberToken"],
      [stranger, "strangerToken"],
    ] as const) {
      const res = await request(app).post("/api/auth/register").send(data);
      expect(res.status).toBe(201);
      if (key === "ownerToken") ownerToken = res.body.token as string;
      if (key === "memberToken") memberToken = res.body.token as string;
      if (key === "strangerToken") strangerToken = res.body.token as string;
    }

    expect((await request(app).post("/api/me/groups").set("Authorization", `Bearer ${ownerToken}`).send({ name: "X", slug: "ab" })).status).toBe(422);
    expect((await request(app).post("/api/me/groups").set("Authorization", `Bearer ${ownerToken}`).send({ name: "X", slug: "explorar" })).status).toBe(422);

    const created = await request(app)
      .post("/api/me/groups")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Coletivo Café com Pauta", slug: "cafe-com-pauta", description: "Podcast em dupla sobre cultura pop." });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: "Coletivo Café com Pauta", slug: "cafe-com-pauta" });
    groupId = created.body.id as string;

    const duplicate = await request(app)
      .post("/api/me/groups")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ name: "Outro nome", slug: "cafe-com-pauta" });
    expect(duplicate.status).toBe(422);
  });

  it("só o dono convida; convite para slug desconhecido é 404; duplicado é 422", async () => {
    const notOwner = await request(app)
      .post(`/api/me/groups/${groupId}/invite`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ slug: "pod-dois" });
    expect(notOwner.status).toBe(404);

    const unknown = await request(app)
      .post(`/api/me/groups/${groupId}/invite`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ slug: "ninguem-aqui" });
    expect(unknown.status).toBe(404);

    const invited = await request(app)
      .post(`/api/me/groups/${groupId}/invite`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ slug: "pod-dois" });
    expect(invited.status).toBe(201);
    expect(invited.body.status).toBe("invited");

    const again = await request(app)
      .post(`/api/me/groups/${groupId}/invite`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ slug: "pod-dois" });
    expect(again.status).toBe(422);
  });

  it("o convidado vê o convite e aceita; outro criador não aceita por ele", async () => {
    const mine = await request(app).get("/api/me/groups").set("Authorization", `Bearer ${memberToken}`);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({ slug: "cafe-com-pauta", myStatus: "invited" });

    const wrong = await request(app).post(`/api/me/groups/${groupId}/accept`).set("Authorization", `Bearer ${strangerToken}`);
    expect(wrong.status).toBe(404);

    const accepted = await request(app).post(`/api/me/groups/${groupId}/accept`).set("Authorization", `Bearer ${memberToken}`);
    expect(accepted.status).toBe(200);
    expect(accepted.body.status).toBe("active");
  });

  it("página pública: membros e metas agregadas somam os apoios dos dois", async () => {
    const goalOwner = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: "Microfone novo", targetCents: 20000 });
    const goalMember = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ title: "Mesa de som", targetCents: 30000 });
    await supportAndConfirm("pod-um", ownerToken, 5000, goalOwner.body.id);
    await supportAndConfirm("pod-dois", memberToken, 10000, goalMember.body.id);
    // Apoio sem meta também soma no total do grupo.
    await supportAndConfirm("pod-um", ownerToken, 2000);

    const page = await request(app).get("/api/groups/cafe-com-pauta");
    expect(page.status).toBe(200);
    expect(page.body.group).toMatchObject({ name: "Coletivo Café com Pauta" });
    expect(page.body.members).toHaveLength(2);
    const ownerEntry = page.body.members.find((m: { slug: string }) => m.slug === "pod-um");
    expect(ownerEntry).toMatchObject({ status: "owner", confirmedCount: 2, totalConfirmedCents: 7000 });
    expect(ownerEntry.goals).toHaveLength(1);
    expect(ownerEntry.goals[0]).toMatchObject({ title: "Microfone novo", raisedCents: 5000, percent: 25 });
    const memberEntry = page.body.members.find((m: { slug: string }) => m.slug === "pod-dois");
    expect(memberEntry.goals[0]).toMatchObject({ title: "Mesa de som", raisedCents: 10000 });
    expect(page.body.totals).toMatchObject({
      raisedCents: 15000,
      targetCents: 50000,
      confirmedCount: 3,
      totalConfirmedCents: 17000,
    });

    const list = await request(app).get("/api/groups");
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ slug: "cafe-com-pauta", memberCount: 2 });
    expect((await request(app).get("/api/groups/grupo-que-nao-existe")).status).toBe(404);
  });

  it("membro sai do grupo; dono não sai, só apaga; só o dono apaga", async () => {
    const ownerCantLeave = await request(app).post(`/api/me/groups/${groupId}/leave`).set("Authorization", `Bearer ${ownerToken}`);
    expect(ownerCantLeave.status).toBe(422);

    const strangerCantDelete = await request(app).delete(`/api/me/groups/${groupId}`).set("Authorization", `Bearer ${strangerToken}`);
    expect(strangerCantDelete.status).toBe(404);

    const left = await request(app).post(`/api/me/groups/${groupId}/leave`).set("Authorization", `Bearer ${memberToken}`);
    expect(left.status).toBe(200);
    const page = await request(app).get("/api/groups/cafe-com-pauta");
    expect(page.body.members).toHaveLength(1);

    const removed = await request(app).delete(`/api/me/groups/${groupId}`).set("Authorization", `Bearer ${ownerToken}`);
    expect(removed.status).toBe(200);
    expect((await request(app).get("/api/groups/cafe-com-pauta")).status).toBe(404);
  });
});
