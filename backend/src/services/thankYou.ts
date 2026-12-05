import { prisma } from "../database/prisma";
import { SupportModel, DEFAULT_THANK_MESSAGE, type SupportWithSupporter } from "../models/SupportModel";
import { formatBRLCents } from "./notifications";

/**
 * Agradecimento automático (Fase 6 — P2-2): quando o criador liga, todo
 * apoio confirmado recebe na hora um agradecimento com a mensagem dele.
 * Placeholders: {nome} = nome do apoiador (ou "você", se anônimo) e
 * {valor} = valor formatado (ex.: R$ 5,00). Sem mensagem configurada,
 * usa o texto pronto de sempre. O agradecimento manual continua
 * funcionando depois (ele atualiza o texto).
 *
 * O cartão de agradecimento compartilhável é um SVG quadrado (1080×1080,
 * bom para WhatsApp/Instagram) com os dados do apoio — só existe para
 * apoios confirmados e com exibição consentida (showPublic). Sem
 * consentimento, não há cartão: nada do apoiador é exposto.
 */

export const THANK_MESSAGE_MAX_LENGTH = 280;

export function renderThankMessage(template: string | null | undefined, supporterName: string | null, amountCents: number): string {
  const base = template?.trim() || DEFAULT_THANK_MESSAGE;
  return base
    .replaceAll("{nome}", supporterName?.trim() || "você")
    .replaceAll("{valor}", formatBRLCents(amountCents))
    .slice(0, THANK_MESSAGE_MAX_LENGTH);
}

/** Texto pronto para compartilhar (WhatsApp/Instagram) com o cartão. */
export function buildThankShareText(creatorName: string, supporterName: string | null, amountCents: number): string {
  const who = supporterName?.trim() || "um apoiador";
  return `${who} pagou ${formatBRLCents(amountCents)} para ${creatorName} no Cafezinho. Obrigado pelo café!`;
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Cartão visual do agradecimento (SVG quadrado, 1080×1080). */
export function thankCardSvg(input: { creatorName: string; supporterName: string | null; amountCents: number; message: string | null }): string {
  const supporter = escapeXml(input.supporterName?.trim() || "Um apoiador");
  const creator = escapeXml(input.creatorName);
  const amount = escapeXml(formatBRLCents(input.amountCents));
  const message = escapeXml(input.message?.trim() || "");
  const messageLine = message ? `<text x="540" y="640" text-anchor="middle" font-family="system-ui, sans-serif" font-size="34" fill="#5b4a68">${message}</text>` : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">`,
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>`,
    `<rect width="1080" height="1080" fill="url(#bg)"/>`,
    `<circle cx="540" cy="300" r="120" fill="#ffffff" opacity="0.15"/>`,
    `<text x="540" y="335" text-anchor="middle" font-family="system-ui, sans-serif" font-size="110">☕</text>`,
    `<text x="540" y="480" text-anchor="middle" font-family="system-ui, sans-serif" font-size="64" font-weight="800" fill="#ffffff">Obrigado pelo café!</text>`,
    `<text x="540" y="560" text-anchor="middle" font-family="system-ui, sans-serif" font-size="52" font-weight="700" fill="#fde68a">${supporter} • ${amount}</text>`,
    messageLine,
    `<text x="540" y="760" text-anchor="middle" font-family="system-ui, sans-serif" font-size="36" fill="#ffffff" opacity="0.85">com carinho, ${creator}</text>`,
    `<text x="540" y="1000" text-anchor="middle" font-family="system-ui, sans-serif" font-size="30" fill="#ffffff" opacity="0.7">Pague meu Cafezinho</text>`,
    `</svg>`,
  ].join("\n");
}

/**
 * Aplica o agradecimento automático a um apoio recém-confirmado.
 * Devolve o apoio atualizado (com thankedAt) ou null quando o recurso
 * está desligado / o apoio já foi agradecido. Nunca quebra a
 * confirmação: falha aqui só vira null.
 */
export async function applyAutoThank(creatorId: string, support: SupportWithSupporter): Promise<SupportWithSupporter | null> {
  if (support.thankedAt) return null;
  const creator = await prisma.user.findFirst({
    where: { id: creatorId, deletedAt: null },
    select: { autoThankEnabled: true, autoThankMessage: true },
  });
  if (!creator?.autoThankEnabled) return null;
  const message = renderThankMessage(creator.autoThankMessage, support.supporter?.name ?? null, support.amountCents);
  return SupportModel.thank(support.id, creatorId, message);
}
