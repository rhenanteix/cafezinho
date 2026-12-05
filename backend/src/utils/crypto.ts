import crypto from "node:crypto";

/** Token opaco aleatório (valor cru — só viaja por e-mail/link; no banco vai o hash). */
export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

/** Hash SHA-256 hex — é o que fica guardado no banco para refresh/verification tokens. */
export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/**
 * Impressão digital leve do visitante para dedupe de visitas/cliques:
 * hash de (alvo + dia UTC + IP + User-Agent). O IP cru e o UA nunca são
 * guardados — só o hash, que expira junto com a linha de dedupe.
 */
export function visitorFingerprint(target: string, req: { ip?: string; headers: Record<string, string | string[] | undefined> }): string {
  const day = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  const ua = req.headers["user-agent"];
  const ip = req.ip ?? "unknown";
  return sha256([target, day, ip, typeof ua === "string" ? ua : ""].join("|"));
}
