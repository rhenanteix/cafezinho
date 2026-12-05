import type { NextFunction, Request, Response } from "express";

/**
 * CORS aberto para os endpoints públicos do widget (Fase 4 — P1-1).
 * O script roda em sites de terceiros, então o fetch da config e o POST
 * de "já paguei" precisam de `Access-Control-Allow-Origin: *`. Não há
 * credencial envolvida: a config é pública e o apoio não exige login.
 * Preflight (OPTIONS) responde 204 direto.
 */
export function widgetCors(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (_req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
}
