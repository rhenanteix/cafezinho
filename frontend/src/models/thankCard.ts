import { DEFAULT_THANK_MESSAGE } from "./entities";
import { formatBRL } from "./payment";

/**
 * Agradecimento automático (Fase 6 — P2-2): as mesmas regras do backend
 * (services/thankYou.ts) para a prévia no painel — placeholders {nome}
 * (nome do apoiador, ou "você") e {valor} (R$ 5,00). Sem mensagem, o
 * texto pronto de sempre.
 */

export const THANK_MESSAGE_MAX_LENGTH = 280;

export function renderThankMessage(template: string | null | undefined, supporterName: string | null, amountCents: number): string {
  const base = template?.trim() || DEFAULT_THANK_MESSAGE;
  return base
    .replaceAll("{nome}", supporterName?.trim() || "você")
    .replaceAll("{valor}", formatBRL(amountCents))
    .slice(0, THANK_MESSAGE_MAX_LENGTH);
}

/** Texto pronto para compartilhar (WhatsApp/Instagram) com o cartão. */
export function buildThankShareText(creatorName: string, supporterName: string | null, amountCents: number): string {
  const who = supporterName?.trim() || "um apoiador";
  return `${who} pagou ${formatBRL(amountCents)} para ${creatorName} no Cafezinho. Obrigado pelo café!`;
}

/** URL pública do cartão de agradecimento (SVG) de um apoio. */
export function thankCardUrl(origin: string, slug: string, supportId: string): string {
  return `${origin}/api/creators/${encodeURIComponent(slug)}/supports/${encodeURIComponent(supportId)}/thank-card`;
}
