import path from "node:path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { routes } from "./routes";
import { widgetCors } from "./middlewares/widgetCors";
import { errorHandler, notFound } from "./middlewares/errorHandler";

export const app = express();

// The Next.js proxy forwards the visitor IP in X-Forwarded-For; trust it so rate limits are per visitor.
app.set("trust proxy", process.env.TRUST_PROXY ?? "loopback");

// Preflight do widget (Fase 4 — P1-1): o cors global abaixo responderia
// 204 sem Access-Control-Allow-Origin para origens fora da lista — e o
// widget roda em sites de terceiros. O preflight dele precisa de ACAO: *,
// então é tratado aqui, antes do cors global.
app.options("/api/widget/*splat", widgetCors);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(cookieParser());
// Webhook do PSP (Fase 5 — P1-3): precisa do corpo CRU para validar a
// assinatura HMAC — o parser JSON abaixo consumiria o corpo antes.
// Só esta rota usa express.raw; o resto da API continua com JSON.
app.use("/api/webhooks/psp", express.raw({ type: "application/json", limit: "100kb" }));
app.use(express.json({ limit: "100kb" }));
if (process.env.NODE_ENV !== "test") {
  // Dev: log legível. Produção: access log estruturado via logger (sem dados sensíveis).
  if (env.isProduction) app.use(morgan("combined", { stream: { write: (msg) => logger.info(msg.trim()) } }));
  else app.use(morgan("dev"));
}

app.use("/uploads", express.static(path.resolve(env.uploadDir), { maxAge: "7d" }));
app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);
