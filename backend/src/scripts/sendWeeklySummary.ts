import { sendWeeklySummaries } from "../services/notifications";
import { prisma } from "../database/prisma";

/**
 * Resumo semanal (Fase 2 — P0-5): envia o balanço dos últimos 7 dias
 * para os criadores com weeklySummary=true (opt-in no perfil).
 *
 * Uso: `npm run weekly-summary` — pensado para rodar 1x/semana por um
 * agendador externo (cron do sistema, GitHub Actions, etc.).
 * Os e-mails vão para o outbox (mock) até haver um provedor real —
 * ver docs/EMAIL.md.
 */
async function main() {
  const { sent } = await sendWeeklySummaries();
  console.log(`Resumo semanal: ${sent} e-mail(s) registrado(s) no outbox.`);
}

main()
  .catch((err) => {
    console.error("Falha no resumo semanal:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
