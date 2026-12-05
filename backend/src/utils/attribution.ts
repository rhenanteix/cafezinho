import type { Request } from "express";

/**
 * Origem de um evento (Fase 3 — P1-4): parâmetros UTM da URL e o
 * cabeçalho Referer. Só guardamos a origem — nunca IP, User-Agent ou
 * qualquer identificador do visitante.
 */
export interface Attribution {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
}

function clean(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

/** Lê a origem da requisição: `?utm_source=...` e o `Referer`. */
export function parseAttribution(req: Request): Attribution {
  return {
    utmSource: clean(req.query.utm_source, 100),
    utmMedium: clean(req.query.utm_medium, 100),
    utmCampaign: clean(req.query.utm_campaign, 100),
    referrer: clean(req.headers.referer ?? req.headers.referrer, 500),
  };
}

/** Rótulo legível da origem: UTM, senão o domínio do referrer, senão "Direto". */
export function sourceLabel(attribution: Pick<Attribution, "utmSource" | "referrer">): string {
  if (attribution.utmSource) return attribution.utmSource;
  if (attribution.referrer) {
    try {
      return new URL(attribution.referrer).hostname.replace(/^www\./, "");
    } catch {
      return "Direto";
    }
  }
  return "Direto";
}
