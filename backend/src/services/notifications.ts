import { prisma } from "../database/prisma";
import { mailer, type MailMessage } from "./mailer";
import { logger } from "../utils/logger";

export function formatBRLCents(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100).replace(/\u00a0/g, " ");
}

export interface CreatorContact {
  name: string;
  email: string;
  slug: string;
}

export interface SupportNotice {
  amountCents: number;
  supporterName: string | null;
  message: string | null;
}

export interface GoalNotice {
  title: string;
  targetCents: number;
  raisedCents: number;
}

function pageUrl(slug: string): string {
  const base = process.env.PUBLIC_URL?.replace(/\/$/, "") || "http://localhost:3000";
  return `${base}/${slug}`;
}

/** "Apoio recebido": o criador confirmou o Pix — o café é dele de verdade. */
export function supportReceivedEmail(creator: CreatorContact, support: SupportNotice): MailMessage {
  const who = support.supporterName ?? "Alguém";
  const lines = [
    `Olá, ${creator.name.split(" ")[0]}!`,
    ``,
    `${who} te pagou ${formatBRLCents(support.amountCents)} e você confirmou o recebimento.`,
  ];
  if (support.message) lines.push(``, `Mensagem de ${who}: "${support.message}"`);
  lines.push(``, `Veja todos os seus apoios em ${pageUrl(creator.slug)} — e não esqueça de agradecer!`);
  return {
    to: creator.email,
    subject: `Você recebeu ${formatBRLCents(support.amountCents)} no Cafezinho`,
    text: lines.join("\n"),
  };
}

/** "Meta batida": os apoios confirmados atingiram o alvo da meta. */
export function goalReachedEmail(creator: CreatorContact, goal: GoalNotice): MailMessage {
  return {
    to: creator.email,
    subject: `Meta batida: "${goal.title}"!`,
    text: [
      `Olá, ${creator.name.split(" ")[0]}!`,
      ``,
      `Sua meta "${goal.title}" foi batida: ${formatBRLCents(goal.raisedCents)} de ${formatBRLCents(goal.targetCents)}.`,
      ``,
      `Compartilhe a conquista com seu público: ${pageUrl(creator.slug)}`,
    ].join("\n"),
  };
}

/** "Campanha batida": os apoios confirmados atingiram o alvo antes do prazo. */
export function campaignReachedEmail(creator: CreatorContact, goal: GoalNotice): MailMessage {
  return {
    to: creator.email,
    subject: `Campanha batida: "${goal.title}"!`,
    text: [
      `Olá, ${creator.name.split(" ")[0]}!`,
      ``,
      `Sua campanha "${goal.title}" foi batida: ${formatBRLCents(goal.raisedCents)} de ${formatBRLCents(goal.targetCents)}.`,
      ``,
      `Compartilhe a conquista com seu público: ${pageUrl(creator.slug)}`,
    ].join("\n"),
  };
}

export interface WeeklySummaryData {
  confirmedCount: number;
  confirmedAmountCents: number;
  pendingCount: number;
  views: number;
  goalsCompleted: string[];
}

export interface SubscriptionNotice {
  tierName: string;
  amountCents: number;
  supporterName: string | null;
  nextDueAt: Date;
  cancelToken: string;
}

function cancelUrl(cancelToken: string): string {
  const base = process.env.PUBLIC_URL?.replace(/\/$/, "") || "http://localhost:3000";
  return `${base}/assinatura/${cancelToken}/cancelar`;
}

/**
 * "Bem-vindo ao café todo mês": enviado ao apoiador quando ele assina.
 * No modo direto deixa explícito que NÃO há cobrança automática — o
 * assinante paga o Pix do mês quando quiser, após o lembrete mensal.
 * Traz o link de cancelamento em 1 clique (token do apoiador).
 */
export function subscriptionWelcomeEmail(
  creator: CreatorContact,
  sub: SubscriptionNotice,
  origin: "reminder" | "psp_mock",
  supporterEmail: string,
): MailMessage {
  const who = sub.supporterName ?? "você";
  const lines = [
    `Olá, ${who}!`,
    ``,
    `Você assinou o plano "${sub.tierName}" (${formatBRLCents(sub.amountCents)}/mês) de ${creator.name} no Cafezinho. Obrigado!`,
    ``,
  ];
  if (origin === "reminder") {
    lines.push(
      `Como ${creator.name} recebe por Pix direto, não há cobrança automática: todo mês você recebe um lembrete por e-mail com o link para pagar o café do mês.`,
      ``,
      `Próximo lembrete: ${sub.nextDueAt.toISOString().slice(0, 10)}.`,
    );
  } else {
    lines.push(
      `O pagamento deste mês é uma cobrança simulada (modo PSP de teste) — nenhum dinheiro real se move.`,
      ``,
      `Próxima cobrança: ${sub.nextDueAt.toISOString().slice(0, 10)}.`,
    );
  }
  lines.push(``, `Para cancelar quando quiser, em 1 clique: ${cancelUrl(sub.cancelToken)}`);
  lines.push(``, `Página de ${creator.name}: ${pageUrl(creator.slug)}`);
  return {
    to: supporterEmail,
    subject: `Você agora apoia ${creator.name} todo mês`,
    text: lines.join("\n"),
  };
}

/**
 * "Lembrete mensal": o assinante do modo direto recebe, na data de
 * vencimento, o lembrete com o link da página (Pix do criador) e o
 * cancelamento em 1 clique. Nunca promete cobrança automática.
 */
export function subscriptionReminderEmail(creator: CreatorContact, sub: SubscriptionNotice, supporterEmail: string): MailMessage {
  const who = sub.supporterName ?? "você";
  return {
    to: supporterEmail,
    subject: `Está na hora do seu café mensal para ${creator.name}`,
    text: [
      `Olá, ${who}!`,
      ``,
      `Está na hora do seu café mensal de ${formatBRLCents(sub.amountCents)} para ${creator.name} (plano "${sub.tierName}").`,
      ``,
      `Este é só um lembrete — não houve cobrança automática. Pague o Pix do mês na página de ${creator.name}: ${pageUrl(creator.slug)}`,
      ``,
      `Não quer mais apoiar todo mês? Cancele em 1 clique: ${cancelUrl(sub.cancelToken)}`,
    ].join("\n"),
  };
}

/** "Resumo semanal": só para quem optou (weeklySummary no perfil). */
export function weeklySummaryEmail(creator: CreatorContact, summary: WeeklySummaryData): MailMessage {
  const lines = [
    `Olá, ${creator.name.split(" ")[0]}! Seu resumo da semana no Cafezinho:`,
    ``,
    `• ${summary.confirmedCount} ${summary.confirmedCount === 1 ? "café confirmado" : "cafés confirmados"} — ${formatBRLCents(summary.confirmedAmountCents)} recebidos`,
    `• ${summary.pendingCount} ${summary.pendingCount === 1 ? "apoio aguardando confirmação" : "apoios aguardando confirmação"}`,
    `• ${summary.views} ${summary.views === 1 ? "visita" : "visitas"} na sua página`,
  ];
  if (summary.goalsCompleted.length > 0) {
    lines.push(``, `Metas batidas nesta semana:`);
    for (const title of summary.goalsCompleted) lines.push(`• ${title}`);
  }
  lines.push(``, `Sua página: ${pageUrl(creator.slug)}`);
  return {
    to: creator.email,
    subject: "Seu resumo semanal no Cafezinho",
    text: lines.join("\n"),
  };
}

/**
 * Envio com segurança: e-mail nunca pode quebrar o fluxo principal
 * (confirmar um apoio, por exemplo). Falha no envio só vira log.
 */
export async function sendSafely(message: MailMessage): Promise<void> {
  try {
    await mailer.send(message);
  } catch (err) {
    logger.error("falha ao registrar e-mail (mock)", { to: message.to, subject: message.subject, err });
  }
}

export async function notifySupportConfirmed(creator: CreatorContact, support: SupportNotice): Promise<void> {
  await sendSafely(supportReceivedEmail(creator, support));
}

export async function notifyGoalReached(creator: CreatorContact, goal: GoalNotice): Promise<void> {
  await sendSafely(goalReachedEmail(creator, goal));
}

export async function notifyCampaignReached(creator: CreatorContact, goal: GoalNotice): Promise<void> {
  await sendSafely(campaignReachedEmail(creator, goal));
}

/**
 * Resumo semanal (opt-in): envia para cada criador com weeklySummary=true
 * o balanço dos últimos 7 dias. Pensado para rodar 1x/semana por um
 * agendador externo — ver backend/src/scripts/sendWeeklySummary.ts.
 */
export async function sendWeeklySummaries(since: Date = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)): Promise<{ sent: number }> {
  const creators = await prisma.user.findMany({
    where: { deletedAt: null, weeklySummary: true },
    select: { id: true, name: true, email: true, slug: true },
  });
  let sent = 0;
  for (const creator of creators) {
    const [confirmed, pendingCount, views, goalsCompleted] = await Promise.all([
      prisma.support.aggregate({
        where: { creatorId: creator.id, status: "confirmed", updatedAt: { gte: since } },
        _count: { _all: true },
        _sum: { amountCents: true },
      }),
      prisma.support.count({ where: { creatorId: creator.id, status: "pending" } }),
      prisma.event.count({ where: { creatorId: creator.id, type: "view", createdAt: { gte: since } } }),
      prisma.goal.findMany({
        where: { creatorId: creator.id, status: "completed", updatedAt: { gte: since } },
        select: { title: true },
      }),
    ]);
    // Sem nada para contar, não manda e-mail vazio.
    if (confirmed._count._all === 0 && pendingCount === 0 && views === 0 && goalsCompleted.length === 0) continue;
    await sendSafely(
      weeklySummaryEmail(creator, {
        confirmedCount: confirmed._count._all,
        confirmedAmountCents: confirmed._sum.amountCents ?? 0,
        pendingCount,
        views,
        goalsCompleted: goalsCompleted.map((g) => g.title),
      }),
    );
    sent += 1;
  }
  return { sent };
}
