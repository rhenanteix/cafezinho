import { prisma } from "../database/prisma";

/**
 * Widget insistente (Fase 4 — P1-1): a configuração do "vendedor de café"
 * do criador. Uma linha por criador (opt-in: `enabled` começa desligado).
 * Frases e URLs vivem como JSON em colunas TEXT (o SQLite não tem array
 * nativo) — o parse/serialize é feito aqui, nunca no controller.
 */

export const WIDGET_FORMATS = ["corner", "banner", "center"] as const;
export type WidgetFormat = (typeof WIDGET_FORMATS)[number];

/** A voz do widget: uma xícara simpática, personagem próprio do
 * Cafezinho. `{nome}` vira o primeiro nome do criador. Nada aqui vem do
 * site de referência — as frases são originais, em pt-BR, e escalonam do
 * convite ao lembrete sem culpa. Até 8 tentativas, como o conceito. */
export const DEFAULT_WIDGET_PHRASES: string[] = [
  "Oi! Eu sou a xícara daqui. Que tal pagar um café para {nome}?",
  "Um cafezinho agora faz o dia de {nome} melhor — e o meu também.",
  "Ainda estou aqui, quentinha, esperando. Um café de R$ 5 já ajuda.",
  "Prometo que é rapidinho: um Pix e pronto, café pago.",
  "O café está esfriando... mas ainda dá tempo de apoiar {nome}.",
  "Tá bom, eu entendo. Mas se mudar de ideia, continuo por aqui.",
  "Última tentativa de hoje: um cafezinho para {nome}?",
  "Você voltou! Aproveita que estou aqui: que tal aquele café?",
];

/** Limites conservadores padrão (o teto do plano): 1ª aparição em 12s,
 * 45s entre pedidos, no máximo 2x por visita, pedir de novo em 3 dias,
 * no máximo 10x no total. Sem som, sem bloquear a página. */
export const DEFAULT_WIDGET_FREQUENCY = {
  firstDelaySeconds: 12,
  intervalSeconds: 45,
  maxPerVisit: 2,
  remindAfterDays: 3,
  maxTotal: 10,
} as const;

export interface WidgetConfigData {
  enabled: boolean;
  phrases: string[];
  firstDelaySeconds: number;
  intervalSeconds: number;
  maxPerVisit: number;
  remindAfterDays: number;
  maxTotal: number;
  format: WidgetFormat;
  showBadge: boolean;
  showUrls: string[];
  hideUrls: string[];
}

export type WidgetConfigRow = {
  id: string;
  userId: string;
  enabled: boolean;
  phrases: string;
  firstDelaySeconds: number;
  intervalSeconds: number;
  maxPerVisit: number;
  remindAfterDays: number;
  maxTotal: number;
  format: string;
  showBadge: boolean;
  showUrls: string;
  hideUrls: string;
  createdAt: Date;
  updatedAt: Date;
};

function parseStringArray(raw: string, fallback: string[]): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string") ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function parseWidgetConfig(row: WidgetConfigRow): WidgetConfigData {
  return {
    enabled: row.enabled,
    phrases: parseStringArray(row.phrases, DEFAULT_WIDGET_PHRASES),
    firstDelaySeconds: row.firstDelaySeconds,
    intervalSeconds: row.intervalSeconds,
    maxPerVisit: row.maxPerVisit,
    remindAfterDays: row.remindAfterDays,
    maxTotal: row.maxTotal,
    format: (WIDGET_FORMATS as readonly string[]).includes(row.format) ? (row.format as WidgetFormat) : "corner",
    showBadge: row.showBadge,
    showUrls: parseStringArray(row.showUrls, []),
    hideUrls: parseStringArray(row.hideUrls, []),
  };
}

function toRow(data: Partial<WidgetConfigData>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (data.enabled !== undefined) row.enabled = data.enabled;
  if (data.phrases !== undefined) row.phrases = JSON.stringify(data.phrases);
  if (data.firstDelaySeconds !== undefined) row.firstDelaySeconds = data.firstDelaySeconds;
  if (data.intervalSeconds !== undefined) row.intervalSeconds = data.intervalSeconds;
  if (data.maxPerVisit !== undefined) row.maxPerVisit = data.maxPerVisit;
  if (data.remindAfterDays !== undefined) row.remindAfterDays = data.remindAfterDays;
  if (data.maxTotal !== undefined) row.maxTotal = data.maxTotal;
  if (data.format !== undefined) row.format = data.format;
  if (data.showBadge !== undefined) row.showBadge = data.showBadge;
  if (data.showUrls !== undefined) row.showUrls = JSON.stringify(data.showUrls);
  if (data.hideUrls !== undefined) row.hideUrls = JSON.stringify(data.hideUrls);
  return row;
}

export const WidgetConfigModel = {
  /** Config do criador; cria com os padrões (desligado) quando não existe. */
  async getOrCreate(userId: string): Promise<WidgetConfigData> {
    const existing = await prisma.widgetConfig.findUnique({ where: { userId } });
    if (existing) return parseWidgetConfig(existing);
    const created = await prisma.widgetConfig.create({
      data: { userId, phrases: JSON.stringify(DEFAULT_WIDGET_PHRASES), showUrls: "[]", hideUrls: "[]" },
    });
    return parseWidgetConfig(created);
  },

  async findByUserId(userId: string): Promise<WidgetConfigData | null> {
    const row = await prisma.widgetConfig.findUnique({ where: { userId } });
    return row ? parseWidgetConfig(row) : null;
  },

  async update(userId: string, data: Partial<WidgetConfigData>): Promise<WidgetConfigData> {
    const row = await prisma.widgetConfig.upsert({
      where: { userId },
      create: { userId, phrases: JSON.stringify(DEFAULT_WIDGET_PHRASES), showUrls: "[]", hideUrls: "[]", ...toRow(data) },
      update: toRow(data),
    });
    return parseWidgetConfig(row);
  },
};
