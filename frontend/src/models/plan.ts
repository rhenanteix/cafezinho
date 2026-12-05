/**
 * Plano da plataforma (Fase 5 — §5.3): Free para sempre, sem taxa sobre
 * o apoio; Pro por R$ 19/mês com os recursos poderosos. A cobrança do Pro
 * é mock nesta fase (sem cobrança real — ver docs/PSP.md).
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

export interface PlanInfo {
  plan: PlanId;
  proSince: string | null;
  pspMode: PspMode;
  priceCents: number;
  mock: boolean;
  limits: PlanLimits;
}

export function isPro(plan: PlanId | string | null | undefined): boolean {
  return plan === "pro";
}

export function planLabel(plan: PlanId | string | null | undefined): string {
  return isPro(plan) ? "Pro" : "Free";
}

/** O que o Pro libera — exibido na seção Plano do painel e na landing. */
export const PRO_FEATURES: { title: string; description: string }[] = [
  { title: "Metas ilimitadas", description: "No Free, 1 meta ativa por vez." },
  { title: "Widget insistente", description: "A xícara pede um café no seu próprio site ou blog." },
  { title: "Café todo mês", description: "Planos mensais de assinatura com lembrete ou PSP." },
  { title: "Analytics completo + CSV", description: "90 dias de série, conversão e exportação." },
  { title: "Temas e capa", description: "Personalize a página com a sua cara." },
  { title: "Conteúdo exclusivo", description: "Bastidores e links liberados por token após apoio confirmado." },
  { title: "Notificações avançadas", description: "Resumo semanal por e-mail." },
];

export const PRO_PRICE_LABEL = "R$ 19/mês";
