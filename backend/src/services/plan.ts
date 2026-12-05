import { AppError } from "../utils/AppError";

/**
 * Plano da plataforma (Fase 5 — §5.3 do plano).
 *
 * Free (para sempre, sem taxa sobre o apoio): página, 3 botões, Pix
 * direto, 1 meta ativa, feed de apoios, analytics básico (7 dias).
 * Pro (R$ 19/mês): metas ilimitadas, widget insistente, recorrência,
 * analytics completo + exportação CSV, temas/capa, notificações avançadas.
 *
 * A cobrança do Pro é MOCK nesta fase: não há cobrança real, nenhuma
 * chave e nenhum PSP envolvido — o upgrade só muda o plano no banco e
 * fica marcado como simulação. A cobrança real do Pro virá via PSP
 * quando houver chaves (ver docs/PSP.md). A plataforma nunca taxa o
 * café do criador: a receita vem do Pro, não do apoio.
 */
export const PRO_PRICE_CENTS = 1900;
export const FREE_ANALYTICS_DAYS = 7;
export const MAX_TIERS_PER_CREATOR = 3;

export type PlanId = "free" | "pro";
export type PspMode = "direct" | "mock";

export interface PlanLimits {
  activeGoals: number | null; // null = ilimitado
  analyticsDays: number;
  csvExport: boolean;
  widget: boolean;
  recurrence: boolean;
  themes: boolean;
  advancedNotifications: boolean;
  /** Conteúdo exclusivo para apoiadores (Fase 6 — P2-3). */
  exclusiveContent: boolean;
}

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: {
    activeGoals: 1,
    analyticsDays: FREE_ANALYTICS_DAYS,
    csvExport: false,
    widget: false,
    recurrence: false,
    themes: false,
    advancedNotifications: false,
    exclusiveContent: false,
  },
  pro: {
    activeGoals: null,
    analyticsDays: 90,
    csvExport: true,
    widget: true,
    recurrence: true,
    themes: true,
    advancedNotifications: true,
    exclusiveContent: true,
  },
};

export function isPro(plan: string | null | undefined): boolean {
  return plan === "pro";
}

/**
 * Gate de plano: bloqueia o recurso com 403 quando o criador é Free.
 * A mensagem sempre diz o que o Pro libera — nunca um erro genérico.
 */
export function requirePro(plan: string | null | undefined, featureLabel: string): void {
  if (!isPro(plan)) {
    throw new AppError(`Recurso do plano Pro: ${featureLabel}. Faça upgrade para o Pro (R$ 19/mês) para liberar.`, 403);
  }
}
