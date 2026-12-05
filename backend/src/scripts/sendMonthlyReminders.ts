import { sendDueReminders } from "../services/recurrence";
import { prisma } from "../database/prisma";

/**
 * Lembrete mensal (Fase 5 — P1-2, modo direto): envia o lembrete do mês
 * para os assinantes com vencimento atingido e avança a próxima data.
 *
 * Uso: `npm run monthly-reminders` — pensado para rodar 1x/dia por um
 * agendador externo (cron do sistema, GitHub Actions, etc.).
 * Os e-mails vão para o outbox (mock) até haver um provedor real —
 * ver docs/EMAIL.md.
 */
async function main() {
  const { sent } = await sendDueReminders();
  console.log(`Lembrete mensal: ${sent} e-mail(s) registrado(s) no outbox.`);
}

main()
  .catch((err) => {
    console.error("Falha no lembrete mensal:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
