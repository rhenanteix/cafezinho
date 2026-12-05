import { env } from "../config/env";

// Logger estruturado mínimo (JSON por linha em produção, legível em dev).
// Redaction: nunca registra valores de chaves sensíveis — nem em mensagens,
// nem em objetos anexados. Stack de erro só sai em ambiente não-produção.

const SENSITIVE_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "passwordhash",
  "token",
  "refreshtoken",
  "accesstoken",
  "authorization",
  "secret",
  "jwtsecret",
  "cookie",
  "set-cookie",
]);

function redact(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated]";
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEYS.has(key.toLowerCase()) ? "[redacted]" : redact(v, depth + 1);
    }
    return out;
  }
  if (typeof value === "string" && /^(Bearer |Basic )/i.test(value)) return "[redacted]";
  return value;
}

function write(level: "info" | "warn" | "error", message: string, meta?: unknown) {
  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    msg: message,
    ...(meta !== undefined ? { meta: redact(meta) } : {}),
  };
  const line = env.isProduction ? JSON.stringify(entry) : `${entry.ts} [${level}] ${message}${meta !== undefined ? ` ${JSON.stringify(entry.meta)}` : ""}`;
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info(message: string, meta?: unknown) {
    write("info", message, meta);
  },
  warn(message: string, meta?: unknown) {
    write("warn", message, meta);
  },
  // Em produção registra a mensagem + código, nunca a stack completa.
  error(message: string, error?: unknown) {
    const meta =
      error instanceof Error
        ? { name: error.name, message: error.message, ...(env.isProduction ? {} : { stack: error.stack }) }
        : error !== undefined
          ? { error }
          : undefined;
    write("error", message, meta);
  },
};
