import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { SupportModel } from "../models/SupportModel";
import { formatBRLCents } from "../services/notifications";
import { AppError } from "../utils/AppError";

/**
 * Alerta para OBS/Streamlabs (Fase 6 — P2-5): endpoint público com os
 * últimos apoios confirmados do criador, para overlay de live.
 * `?format=json` devolve JSON; sem ele, uma página HTML simples e
 * escura (fundo transparente de verdade não existe em HTML puro — o
 * OBS usa o chroma key ou o fundo da fonte) que atualiza sozinha a
 * cada 30s (meta refresh). Só apoios confirmados e com consentimento
 * aparecem — o mesmo consentimento do mural.
 */
export const OverlayController = {
  async show(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const supports = await SupportModel.listPublic(user.id);
    const latest = supports.slice(0, 5).map((s) => ({
      supporterName: s.supporter?.name ?? "Anônimo",
      amountCents: s.amountCents,
      message: s.message,
      createdAt: s.createdAt,
    }));
    if (req.query.format === "json") {
      return res.json({ creator: { slug: user.slug, name: user.name }, supports: latest });
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(overlayHtml(user.name, latest));
  },
};

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function overlayHtml(
  creatorName: string,
  supports: { supporterName: string; amountCents: number; message: string | null; createdAt: Date }[],
): string {
  const items = supports
    .map(
      (s) =>
        `<li><strong>${escapeHtml(s.supporterName)}</strong> pagou <strong>${escapeHtml(formatBRLCents(s.amountCents))}</strong>${s.message ? ` — “${escapeHtml(s.message)}”` : ""}</li>`,
    )
    .join("\n");
  return [
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">`,
    `<meta http-equiv="refresh" content="30">`,
    `<title>Últimos cafés — ${escapeHtml(creatorName)}</title>`,
    `<style>body{margin:0;background:#1c0f2e;color:#fff;font-family:system-ui,sans-serif;padding:24px}h1{font-size:28px;margin:0 0 16px}ul{list-style:none;margin:0;padding:0}li{font-size:24px;padding:10px 0;border-top:1px solid rgba(255,255,255,.15)}li:first-child{border-top:0}.empty{font-size:22px;opacity:.7}</style>`,
    `</head><body><h1>☕ Últimos cafés — ${escapeHtml(creatorName)}</h1>`,
    supports.length === 0 ? `<p class="empty">Nenhum café confirmado ainda.</p>` : `<ul>${items}</ul>`,
    `</body></html>`,
  ].join("\n");
}
