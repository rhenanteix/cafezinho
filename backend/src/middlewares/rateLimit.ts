import rateLimit from "express-rate-limit";
import type { Request } from "express";

/**
 * Rate limits da Fase 0 (revisados — ver plano §1.3 S6):
 * - auth: rotas de criação/recuperação de conta, por IP.
 * - login: mais apertado e por IP+e-mail, para não travar um IP
 *   compartilhado (CGNAT) por causa de um único e-mail sob ataque.
 * - public: teto generoso contra flood nas rotas públicas; a proteção
 *   real contra inflação de contadores é o dedupe (EventDedupeModel).
 * - upload: igual ao auth (evita encher o disco).
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Muitas tentativas. Aguarde alguns minutos e tente de novo." },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  // express-rate-limit v8 exige desativar a validação de fallback de IP
  // quando o keyGenerator usa req.ip explicitamente.
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req: Request) => {
    const email = typeof req.body?.email === "string" ? req.body.email.toLowerCase() : "";
    return `${req.ip ?? "unknown"}:${email}`;
  },
  message: { message: "Muitas tentativas de login. Aguarde alguns minutos e tente de novo." },
});

export const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Muitas requisições. Tente de novo em instantes." },
});

export const uploadLimiter = authLimiter;
