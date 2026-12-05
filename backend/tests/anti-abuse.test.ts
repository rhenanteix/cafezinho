import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { cleanupOrphanUploads } from "../src/services/cleanup";

let n = 0;

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

async function registerCreator() {
  n += 1;
  const data = {
    name: "Davi Dedupe",
    email: `davi-dedupe-${n}@example.com`,
    password: "senha-segura123",
    area: "Ilustrador",
    bio: "Desenho tirinhas sobre o dia a dia de quem trabalha.",
    slug: `davi-dedupe-${n}`,
    socials: {},
    paymentLinks: [{ url: "https://nubank.com.br/cobrar/davi", label: "Um café (R$ 5,00)", amountCents: 500 }],
    acceptedTerms: true,
  };
  const res = await request(app).post("/api/auth/register").send(data);
  expect(res.status).toBe(201);
  return { data, token: res.body.token as string, linkId: res.body.user.paymentLinks[0].id as string };
}

async function stats(token: string) {
  const me = await request(app).get("/api/me").set("Authorization", `Bearer ${token}`);
  return me.body.stats as { views: number; clicks: number };
}

describe("Anti-inflação, uploads e health — Fase 0", () => {
  it("counts a view once per visitor per day, then again for another visitor", async () => {
    const { data, token } = await registerCreator();
    await request(app).get(`/api/creators/${data.slug}`).set("User-Agent", "visitante-a");
    await request(app).get(`/api/creators/${data.slug}`).set("User-Agent", "visitante-a");
    await request(app).get(`/api/creators/${data.slug}`).set("User-Agent", "visitante-a");
    expect((await stats(token)).views).toBe(1);
    await request(app).get(`/api/creators/${data.slug}`).set("User-Agent", "visitante-b");
    expect((await stats(token)).views).toBe(2);
  });

  it("counts a click once per visitor per day", async () => {
    const { data, token, linkId } = await registerCreator();
    for (let i = 0; i < 3; i++) {
      const click = await request(app).post(`/api/creators/${data.slug}/links/${linkId}/click`).set("User-Agent", "clicador-a");
      expect(click.status).toBe(200);
      expect(click.body.url).toBe("https://nubank.com.br/cobrar/davi");
    }
    expect((await stats(token)).clicks).toBe(1);
    await request(app).post(`/api/creators/${data.slug}/links/${linkId}/click`).set("User-Agent", "clicador-b");
    expect((await stats(token)).clicks).toBe(2);
  });

  it("health check reports the database", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "ok" });
  });

  it("deletes the old avatar file when the avatar changes", async () => {
    const { data, token } = await registerCreator();
    const auth = (req: request.Test) => req.set("Authorization", `Bearer ${token}`);

    const up1 = await auth(request(app).post("/api/uploads")).attach("file", PNG, { filename: "a.png", contentType: "image/png" });
    expect(up1.status).toBe(201);
    const url1 = up1.body.url as string;
    const file1 = path.resolve("uploads-test", path.basename(url1));
    expect(fs.existsSync(file1)).toBe(true);

    const set1 = await auth(
      request(app).put("/api/me").send({ avatarUrl: url1 }),
    );
    expect(set1.status).toBe(200);

    const up2 = await auth(request(app).post("/api/uploads")).attach("file", PNG, { filename: "b.png", contentType: "image/png" });
    const url2 = up2.body.url as string;
    const file2 = path.resolve("uploads-test", path.basename(url2));
    await auth(request(app).put("/api/me").send({ avatarUrl: url2 }));
    expect(fs.existsSync(file1)).toBe(false); // antigo apagado
    expect(fs.existsSync(file2)).toBe(true); // novo preservado
    expect(data.slug).toBeTruthy();
  });

  it("cleanup removes orphan uploads but keeps referenced avatars", async () => {
    const { token } = await registerCreator();
    const auth = (req: request.Test) => req.set("Authorization", `Bearer ${token}`);

    const orphan = await auth(request(app).post("/api/uploads")).attach("file", PNG, { filename: "o.png", contentType: "image/png" });
    const orphanFile = path.resolve("uploads-test", path.basename(orphan.body.url as string));
    const kept = await auth(request(app).post("/api/uploads")).attach("file", PNG, { filename: "k.png", contentType: "image/png" });
    const keptFile = path.resolve("uploads-test", path.basename(kept.body.url as string));
    await auth(request(app).put("/api/me").send({ avatarUrl: kept.body.url as string }));

    // Envelhece os arquivos para passar da margem de 1h da limpeza.
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    fs.utimesSync(orphanFile, old, old);
    fs.utimesSync(keptFile, old, old);

    const removed = await cleanupOrphanUploads();
    expect(removed).toBeGreaterThanOrEqual(1);
    expect(fs.existsSync(orphanFile)).toBe(false);
    expect(fs.existsSync(keptFile)).toBe(true);
  });
});
