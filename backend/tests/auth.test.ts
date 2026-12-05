import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { prisma } from "../src/database/prisma";
import { VerificationTokenModel } from "../src/models/VerificationTokenModel";

let n = 0;

function creatorData() {
  n += 1;
  return {
    name: "Bia Auth",
    email: `bia-auth-${n}@example.com`,
    password: "senha-segura123",
    area: "Podcaster",
    bio: "Falo sobre livros e café em episódios semanais.",
    slug: `bia-auth-${n}`,
    socials: {},
    paymentLinks: [{ url: "https://nubank.com.br/cobrar/bia", label: "Um café (R$ 5,00)", amountCents: 500 }],
    acceptedTerms: true,
  };
}

async function registerAgent() {
  const data = creatorData();
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send(data);
  expect(res.status).toBe(201);
  return { agent, data, token: res.body.token as string, userId: res.body.user.id as string };
}

function refreshCookieOf(res: { headers: Record<string, unknown> }): string {
  const cookies = res.headers["set-cookie"] as unknown as string[];
  const found = cookies.find((c) => c.startsWith("cafezinho.refresh="));
  if (!found) throw new Error("refresh cookie não veio na resposta");
  return found.split(";")[0];
}

describe("Auth — Fase 0", () => {
  it("registers with a short access token, HttpOnly refresh cookie, termsVersion and unverified email", async () => {
    const { agent, token } = await registerAgent();
    expect(token).toBeTruthy();
    const me = await agent.get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.body.emailVerified).toBe(false);
    expect(me.body.termsVersion).toBe("1.0");
  });

  it("sets the refresh cookie as HttpOnly on register and login", async () => {
    const data = creatorData();
    const res = await request(app).post("/api/auth/register").send(data);
    expect(res.status).toBe(201);
    const cookies = res.headers["set-cookie"] as unknown as string[];
    expect(cookies.join(";")).toMatch(/cafezinho\.refresh=[^;]+;.*HttpOnly/i);

    const login = await request(app).post("/api/auth/login").send({ email: data.email, password: data.password });
    expect(login.status).toBe(200);
    const loginCookies = login.headers["set-cookie"] as unknown as string[];
    expect(loginCookies.join(";")).toMatch(/cafezinho\.refresh=[^;]+;.*HttpOnly/i);
  });

  it("rejects passwords shorter than 8 characters", async () => {
    const data = creatorData();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...data, password: "abc1234" });
    expect(res.status).toBe(422);
    expect(res.body.fields).toHaveProperty("password");
  });

  it("rotates the refresh token: the old cookie stops working", async () => {
    const { data } = await registerAgent();
    const login = await request(app).post("/api/auth/login").send({ email: data.email, password: data.password });
    expect(login.status).toBe(200);
    const originalCookie = refreshCookieOf(login);

    const first = await request(app).post("/api/auth/refresh").set("Cookie", originalCookie);
    expect(first.status).toBe(200);
    expect(first.body.token).toBeTruthy();

    const replay = await request(app).post("/api/auth/refresh").set("Cookie", originalCookie);
    expect(replay.status).toBe(401);

    const second = await request(app).post("/api/auth/refresh").set("Cookie", refreshCookieOf(first));
    expect(second.status).toBe(200);
  });

  it("rejects refresh without a cookie", async () => {
    const res = await request(app).post("/api/auth/refresh");
    expect(res.status).toBe(401);
  });

  it("revokes the refresh token on logout", async () => {
    const { agent } = await registerAgent();
    const logout = await agent.post("/api/auth/logout");
    expect(logout.status).toBe(200);
    const after = await agent.post("/api/auth/refresh");
    expect(after.status).toBe(401);
  });

  it("verifies email with a one-time token and rejects reuse", async () => {
    const { userId } = await registerAgent();
    const { raw } = await VerificationTokenModel.issue(userId, "email_verification");
    const ok = await request(app).post("/api/auth/verify-email").send({ token: raw });
    expect(ok.status).toBe(200);
    const reused = await request(app).post("/api/auth/verify-email").send({ token: raw });
    expect(reused.status).toBe(400);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.emailVerifiedAt).not.toBeNull();
  });

  it("rejects an expired verification token", async () => {
    const { userId } = await registerAgent();
    const { raw } = await VerificationTokenModel.issue(userId, "email_verification");
    await prisma.verificationToken.updateMany({
      where: { userId, purpose: "email_verification" },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const res = await request(app).post("/api/auth/verify-email").send({ token: raw });
    expect(res.status).toBe(400);
  });

  it("resends the verification email to an unverified account", async () => {
    const { agent, token } = await registerAgent();
    const res = await agent.post("/api/auth/resend-verification").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("forgot-password answers the same for known and unknown emails", async () => {
    const { data } = await registerAgent();
    const known = await request(app).post("/api/auth/forgot-password").send({ email: data.email });
    expect(known.status).toBe(200);
    const unknown = await request(app).post("/api/auth/forgot-password").send({ email: "ninguem@example.com" });
    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);
  });

  it("resets the password with a one-time token and revokes old sessions", async () => {
    const { userId, agent, data } = await registerAgent();
    const { raw } = await VerificationTokenModel.issue(userId, "password_reset");
    const ok = await request(app).post("/api/auth/reset-password").send({ token: raw, password: "nova-senha-456" });
    expect(ok.status).toBe(200);
    const reused = await request(app).post("/api/auth/reset-password").send({ token: raw, password: "outra-senha-789" });
    expect(reused.status).toBe(400);

    const oldLogin = await request(app).post("/api/auth/login").send({ email: data.email, password: data.password });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app).post("/api/auth/login").send({ email: data.email, password: "nova-senha-456" });
    expect(newLogin.status).toBe(200);
    // Sessões antigas foram revogadas: o refresh anterior não funciona mais.
    const staleRefresh = await agent.post("/api/auth/refresh");
    expect(staleRefresh.status).toBe(401);
  });

  it("changes password, invalidates the old access token and forces re-login", async () => {
    const { agent, token, data } = await registerAgent();
    const wrong = await agent
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "errada", password: "nova-senha-456" });
    expect(wrong.status).toBe(401);

    const ok = await agent
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: data.password, password: "nova-senha-456" });
    expect(ok.status).toBe(200);

    // O access token antigo morreu com a troca de senha.
    const me = await agent.get("/api/me").set("Authorization", `Bearer ${token}`);
    expect(me.status).toBe(401);
    const refresh = await agent.post("/api/auth/refresh");
    expect(refresh.status).toBe(401);

    const login = await request(app).post("/api/auth/login").send({ email: data.email, password: "nova-senha-456" });
    expect(login.status).toBe(200);
  });

  it("rate-limits repeated failed logins for the same email", async () => {
    const data = creatorData();
    const reg = await request(app).post("/api/auth/register").send(data);
    expect(reg.status).toBe(201);
    let last = 0;
    for (let i = 0; i < 11; i++) {
      const res = await request(app).post("/api/auth/login").send({ email: data.email, password: "errada" });
      last = res.status;
    }
    expect(last).toBe(429);
  });
});
