/**
 * Recorrência — "café todo mês" (Fase 5 — P1-2): rótulos e textos puros
 * da assinatura mensal. A regra de ouro em todo texto: no modo direto
 * NÃO há cobrança automática — só lembrete mensal.
 */

export type SubscriptionStatus = "active" | "paused" | "cancelled";
export type SubscriptionOrigin = "reminder" | "psp_mock";

export function subscriptionStatusLabel(status: SubscriptionStatus | string): string {
  if (status === "active") return "Ativa";
  if (status === "paused") return "Pausada";
  if (status === "cancelled") return "Cancelada";
  return status;
}

export function subscriptionOriginLabel(origin: SubscriptionOrigin | string): string {
  if (origin === "psp_mock") return "PSP (simulação)";
  return "Lembrete mensal (Pix direto)";
}

/** Explicação honesta do que acontece todo mês, por origem. */
export function subscriptionOriginHint(origin: SubscriptionOrigin | string): string {
  if (origin === "psp_mock") {
    return "Cobrança simulada pelo PSP de teste — nenhum dinheiro real se move. A confirmação chega pelo webhook simulado.";
  }
  return "Sem cobrança automática: todo mês o assinante recebe um lembrete por e-mail com o link Pix e paga quando quiser.";
}

/** "Próxima cobrança/lembrete em 12/01/2027" — data curta em pt-BR.
 * A data de vencimento é um dia no calendário (o ISO vem em UTC), então
 * formata em UTC: sem isso, quem está em UTC-3 veria o dia anterior. */
export function nextDueLabel(nextDueAt: string): string {
  const date = new Date(nextDueAt);
  if (Number.isNaN(date.getTime())) return nextDueAt;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}
