import { prisma } from "../database/prisma";
import { sendSafely, subscriptionReminderEmail } from "./notifications";
import { SubscriptionModel } from "../models/SubscriptionModel";

/**
 * Lembrete mensal (Fase 5 — P1-2, modo direto).
 *
 * Para cada assinatura ativa de origem "reminder" com nextDueAt vencido,
 * envia o lembrete por e-mail (mock/outbox) ao apoiador e avança a
 * próxima data em 30 dias. Não há cobrança automática no modo direto:
 * o e-mail é só um lembrete com o link Pix do criador.
 *
 * Assinaturas de origem "psp_mock" NÃO entram aqui: a cobrança do mês
 * é criada pelo criador (POST /me/subscriptions/:id/charge) e confirmada
 * pelo webhook do PSP mock (ver services/psp.ts).
 *
 * Pensado para rodar 1x/dia por um agendador externo — ver
 * src/scripts/sendMonthlyReminders.ts.
 */
export async function sendDueReminders(now: Date = new Date()): Promise<{ sent: number }> {
  const due = await prisma.subscription.findMany({
    where: { status: "active", origin: "reminder", nextDueAt: { lte: now } },
    include: { supporter: true, creator: true },
  });
  let sent = 0;
  for (const sub of due) {
    if (!sub.supporter?.email) continue;
    await sendSafely(
      subscriptionReminderEmail(
        { name: sub.creator.name, email: sub.creator.email, slug: sub.creator.slug },
        {
          tierName: sub.tierName,
          amountCents: sub.amountCents,
          supporterName: sub.supporter?.name ?? null,
          nextDueAt: sub.nextDueAt,
          cancelToken: sub.cancelToken,
        },
        sub.supporter.email,
      ),
    );
    await SubscriptionModel.advanceNextDue(sub.id);
    sent += 1;
  }
  return { sent };
}
