import type { ExclusiveContent } from "./entities";

/**
 * Conteúdo exclusivo (Fase 6 — P2-3): regras puras de apresentação —
 * link com token, usos restantes e expiração. A validação do token
 * (usos/expiração) é do backend, no resgate.
 */

export const DEFAULT_TOKEN_DAYS = 30;
export const DEFAULT_MAX_USES = 10;

export function contentTokenUrl(origin: string, accessToken: string): string {
  return `${origin}/conteudo/${accessToken}`;
}

export function usesRemaining(content: ExclusiveContent): number | null {
  if (content.maxUses === null) return null;
  return Math.max(0, content.maxUses - content.usesCount);
}

export function isTokenExpired(content: ExclusiveContent, now: Date = new Date()): boolean {
  if (!content.tokenExpiresAt) return false;
  return new Date(content.tokenExpiresAt).getTime() < now.getTime();
}

export function tokenStatusLabel(content: ExclusiveContent, now: Date = new Date()): string {
  if (isTokenExpired(content, now)) return "Link expirado";
  const remaining = usesRemaining(content);
  if (remaining !== null && remaining === 0) return "Usos esgotados";
  if (remaining === null) return "Usos ilimitados";
  return `${remaining} ${remaining === 1 ? "uso restante" : "usos restantes"}`;
}
