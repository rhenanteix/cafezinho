import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { goalReachedEmail, sendWeeklySummaries, supportReceivedEmail, weeklySummaryEmail } from "../src/services/notifications";

const creator = { name: "Helena Semana", email: "helena@example.com", slug: "helena-semana" };

describe("Templates de e-mail (puros, sem envio)", () => {
  it("apoio recebido: traz valor, nome e mensagem do apoiador", () => {
    const email = supportReceivedEmail(creator, { amountCents: 1500, supporterName: "Igor", message: "Valeu demais!" });
    expect(email.to).toBe("helena@example.com");
    expect(email.subject).toContain("R$ 15,00");
    expect(email.text).toContain("Igor");
    expect(email.text).toContain("Valeu demais!");
    expect(email.text).toContain("R$ 15,00");
  });

  it("apoio anônimo não quebra o template", () => {
    const email = supportReceivedEmail(creator, { amountCents: 500, supporterName: null, message: null });
    expect(email.text).toContain("Alguém");
    expect(email.subject).toContain("R$ 5,00");
  });

  it("meta batida: traz título e valores", () => {
    const email = goalReachedEmail(creator, { title: "Microfone novo", targetCents: 1000, raisedCents: 1000 });
    expect(email.subject).toContain("Microfone novo");
    expect(email.text).toContain("R$ 10,00");
  });

  it("resumo semanal: traz contagens e metas batidas", () => {
    const email = weeklySummaryEmail(creator, {
      confirmedCount: 2,
      confirmedAmountCents: 1200,
      pendingCount: 1,
      views: 30,
      goalsCompleted: ["Microfone novo"],
    });
    expect(email.subject).toContain("resumo semanal");
    expect(email.text).toContain("2 cafés confirmados");
    expect(email.text).toContain("R$ 12,00");
    expect(email.text).toContain("1 apoio aguardando confirmação");
    expect(email.text).toContain("30 visitas");
    expect(email.text).toContain("Microfone novo");
  });
});

describe("Outbox (mock) — e-mails de apoio, meta e resumo semanal", () => {
  const outboxFile = path.join(os.tmpdir(), `cafezinho-outbox-${process.pid}.jsonl`);

  beforeAll(() => {
    process.env.MAIL_OUTBOX_PATH = outboxFile;
  });

  beforeEach(() => {
    fs.rmSync(outboxFile, { force: true });
  });

  function readOutbox(): Array<{ to: string; subject: string; text?: string }> {
    if (!fs.existsSync(outboxFile)) return [];
    return fs
      .readFileSync(outboxFile, "utf8")
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { to: string; subject: string; text?: string });
  }

  async function setupCreator(email: string, slug: string, name: string, weeklySummary = false) {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name,
        email,
        password: "segredo123",
        area: "Ilustradora",
        bio: "Desenho tirinhas sobre o dia a dia de quem trabalha de casa.",
        slug,
        socials: {},
        paymentLinks: [{ url: "https://nubank.com.br/cobrar/x", label: "Pagar um café (R$ 5,00)", amountCents: 500 }],
        pixKey: "529.982.247-25",
        pixKeyType: "cpf",
        pixName: name,
        pixCity: "São Paulo",
        acceptedTerms: true,
      });
    expect(res.status).toBe(201);
    const token = res.body.token as string;
    if (weeklySummary) {
      // O resumo semanal é Pro (Fase 5 — §5.3): upgrade mock antes de ligar.
      const plan = await request(app).post("/api/me/plan").set("Authorization", `Bearer ${token}`).send({ plan: "pro" });
      expect(plan.status).toBe(200);
      const updated = await request(app).put("/api/me").set("Authorization", `Bearer ${token}`).send({ weeklySummary: true });
      expect(updated.status).toBe(200);
      expect(updated.body.weeklySummary).toBe(true);
    }
    return token;
  }

  it("confirmar apoio registra o e-mail 'apoio recebido' no outbox", async () => {
    const token = await setupCreator("helena@example.com", "helena-semana", "Helena Semana");
    const support = await request(app)
      .post("/api/creators/helena-semana/supports")
      .send({ amountCents: 500, supporterName: "Igor", message: "Valeu demais!", idempotencyKey: "outbox-igor-1" });
    expect(support.status).toBe(201);
    // Só o e-mail de verificação do cadastro está no outbox até aqui.
    expect(readOutbox().map((e) => e.subject)).toEqual(["Confirme seu e-mail no Cafezinho"]);

    const decided = await request(app)
      .patch(`/api/me/supports/${support.body.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "confirmed" });
    expect(decided.status).toBe(200);

    const subjects = readOutbox().map((e) => e.subject);
    expect(subjects).toContain("Você recebeu R$ 5,00 no Cafezinho");
    const received = readOutbox().find((e) => e.subject.includes("Você recebeu"));
    expect(received?.to).toBe("helena@example.com");
    expect(received?.text).toContain("Igor");
  });

  it("meta batida registra o e-mail 'meta batida' no outbox (aceite da Fase 2)", async () => {
    const token = await setupCreator("helena-meta@example.com", "helena-meta", "Helena Meta");
    const goal = await request(app)
      .post("/api/me/goals")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Microfone novo", targetCents: 1000 });
    expect(goal.status).toBe(201);

    for (const [name, key] of [
      ["Ana", "outbox-meta-ana-1"],
      ["Beto", "outbox-meta-beto-1"],
    ] as const) {
      const support = await request(app)
        .post("/api/creators/helena-meta/supports")
        .send({ amountCents: 500, supporterName: name, goalId: goal.body.id, idempotencyKey: key });
      await request(app).patch(`/api/me/supports/${support.body.id}`).set("Authorization", `Bearer ${token}`).send({ status: "confirmed" });
    }

    const mine = await request(app).get("/api/me/goals").set("Authorization", `Bearer ${token}`);
    expect(mine.body[0]).toMatchObject({ raisedCents: 1000, percent: 100, status: "completed" });

    const emails = readOutbox();
    expect(emails.filter((e) => e.subject.includes("Você recebeu")).length).toBe(2);
    const goalEmail = emails.find((e) => e.subject.includes("Meta batida"));
    expect(goalEmail?.to).toBe("helena-meta@example.com");
    expect(goalEmail?.subject).toContain("Microfone novo");
  });

  it("resumo semanal: só para quem optou e só com algo para contar", async () => {
    const optedIn = await setupCreator("semana-sim@example.com", "semana-sim", "Semana Sim", true);
    const optedOut = await setupCreator("semana-nao@example.com", "semana-nao", "Semana Não", false);
    await setupCreator("semana-calma@example.com", "semana-calma", "Semana Calma", true);

    // Atividade só para quem optou e para quem não optou.
    for (const [slug, token, key] of [
      ["semana-sim", optedIn, "resumo-sim-1"],
      ["semana-nao", optedOut, "resumo-nao-1"],
    ] as const) {
      const support = await request(app)
        .post(`/api/creators/${slug}/supports`)
        .send({ amountCents: 1000, supporterName: "Apoiador", idempotencyKey: key });
      await request(app).patch(`/api/me/supports/${support.body.id}`).set("Authorization", `Bearer ${token}`).send({ status: "confirmed" });
    }

    const { sent } = await sendWeeklySummaries();
    expect(sent).toBe(1); // só "Semana Sim": optou e tem atividade
    const summaries = readOutbox().filter((e) => e.subject.includes("resumo semanal"));
    expect(summaries).toHaveLength(1);
    expect(summaries[0].to).toBe("semana-sim@example.com");
    expect(summaries[0].text).toContain("1 café confirmado");
    expect(summaries[0].text).toContain("R$ 10,00");
    expect(readOutbox().some((e) => e.to === "semana-nao@example.com" && e.subject.includes("resumo"))).toBe(false);
    expect(readOutbox().some((e) => e.to === "semana-calma@example.com" && e.subject.includes("resumo"))).toBe(false);
  });
});

describe("Landing sem números fictícios (guarda)", () => {
  const landing = fs.readFileSync(path.join(__dirname, "..", "..", "frontend", "src", "views", "screens", "LandingView.tsx"), "utf8");
  const demo = fs.readFileSync(path.join(__dirname, "..", "..", "frontend", "src", "views", "components", "LandingDemo.tsx"), "utf8");

  it("não contém os números e apoiadores inventados da versão anterior", () => {
    for (const forbidden of ["1284", "312", "+38 apoios", '"Ana"', '"Lucas"', '"Bia"', '"Rafa"', "SupportToast"]) {
      expect(landing).not.toContain(forbidden);
    }
  });

  it("tem a demonstração interativa, marcada como simulação sem pagamento real", () => {
    expect(landing).toContain("LandingDemo");
    expect(demo).toContain("Monte um café sem criar conta");
    expect(demo).toContain("nenhum pagamento");
    expect(demo).toContain("Demonstração");
  });
});
