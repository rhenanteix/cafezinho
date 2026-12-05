import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

const isProduction = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET é obrigatório em produção (gere com: openssl rand -hex 32)");
}
const jwtSecret = required("JWT_SECRET", isProduction ? undefined : "dev-secret");
if (isProduction && (jwtSecret.length < 32 || jwtSecret === "troque-este-segredo")) {
  throw new Error("JWT_SECRET must be a unique random value with at least 32 characters in production");
}
if (!isProduction && !isTest && jwtSecret === "dev-secret") {
  console.warn("[cafezinho] JWT_SECRET não definido — usando segredo de desenvolvimento. Nunca use em produção.");
}

export const env = {
  isProduction,
  isTest,
  port: Number(process.env.PORT ?? 3333),
  jwtSecret,
  // Access token curto (Fase 0): a sessão longa vive no refresh token HttpOnly.
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "15m",
  refreshTokenExpiresDays: Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS ?? 30),
  // Cookie do refresh token: HttpOnly + SameSite=Lax; Secure só em produção
  // (em dev o front e a API rodam em http://localhost).
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : isProduction,
  corsOrigin: (process.env.CORS_ORIGIN ?? "http://localhost:3000").split(","),
  publicUrl: (process.env.PUBLIC_URL ?? "").replace(/\/$/, ""),
  uploadDir: process.env.UPLOAD_DIR ?? "uploads",
  // Versão corrente dos termos de uso / privacidade aceitos no cadastro.
  // Suba este valor quando os termos mudarem; o aceite fica registrado por usuário.
  termsVersion: process.env.TERMS_VERSION ?? "1.0",
  // Verificação de e-mail / recuperação de senha
  emailVerificationExpiresHours: Number(process.env.EMAIL_VERIFICATION_EXPIRES_HOURS ?? 24),
  passwordResetExpiresMinutes: Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES ?? 60),
  // E-mail transacional (Fase 2 — P0-5): sem provedor real, os e-mails vão
  // para um arquivo local de outbox (JSONL) — ver docs/EMAIL.md.
  mailOutboxPath: process.env.MAIL_OUTBOX_PATH ?? "outbox/emails.jsonl",
};
