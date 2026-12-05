/**
 * Integrações (Fase 6 — P2-5): regras puras de apresentação — URLs do
 * overlay e rótulos dos eventos do webhook do criador.
 */

export const CREATOR_WEBHOOK_EVENTS = ["support_confirmed", "goal_reached", "subscription_created"] as const;
export type CreatorWebhookEvent = (typeof CREATOR_WEBHOOK_EVENTS)[number];

export const CREATOR_WEBHOOK_EVENT_LABELS: Record<CreatorWebhookEvent, string> = {
  support_confirmed: "Apoio confirmado",
  goal_reached: "Meta batida",
  subscription_created: "Nova assinatura",
};

/** URL do alerta para OBS/Streamlabs (fonte de navegador). */
export function overlayUrl(origin: string, slug: string): string {
  return `${origin}/api/creators/${encodeURIComponent(slug)}/overlay`;
}

/** Mesma lista, em JSON (para automações próprias). */
export function overlayJsonUrl(origin: string, slug: string): string {
  return `${overlayUrl(origin, slug)}?format=json`;
}
