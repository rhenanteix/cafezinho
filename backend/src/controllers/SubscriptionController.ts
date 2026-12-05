import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { SubscriptionModel } from "../models/SubscriptionModel";
import { SubscriptionView } from "../views/CreatorView";
import { requirePro } from "../services/plan";
import { deliverCreatorWebhooks } from "../services/creatorWebhooks";
import { sendSafely, subscriptionWelcomeEmail } from "../services/notifications";
import { AppError } from "../utils/AppError";
import type { SubscribeInput } from "../validators/creatorValidators";

function cancelUrl(cancelToken: string): string {
  const base = process.env.PUBLIC_URL?.replace(/\/$/, "") || "http://localhost:3000";
  return `${base}/assinatura/${cancelToken}/cancelar`;
}

/**
 * Assinaturas mensais — "café todo mês" (P1-2).
 *
 * O apoiador nunca cria conta: assina com nome + e-mail na página pública.
 * No modo direto a assinatura é lembrete mensal (sem cobrança automática
 * — ver services/recurrence.ts). No modo PSP (mock), a cobrança do mês é
 * criada pelo criador no painel e confirmada pelo webhook (P1-3).
 * O cancelamento é em 1 clique: pelo link com token (apoiador) ou pelo
 * painel (criador). O token nunca aparece em listagens.
 */
export const SubscriptionController = {
  /** Assinar um plano mensal (público, sem conta). */
  async create(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    requirePro(user.plan, "recorrência / café todo mês");
    const body = req.body as SubscribeInput;
    const origin = user.pspMode === "mock" ? "psp_mock" : "reminder";
    const { subscription, duplicate } = await SubscriptionModel.create({
      creatorId: user.id,
      tierId: body.tierId,
      supporterName: body.supporterName,
      supporterEmail: body.supporterEmail,
      origin,
    });
    if (!duplicate) {
      // Webhook do criador (Fase 6 — P2-5): nova assinatura mensal.
      await deliverCreatorWebhooks(user.id, "subscription_created", {
        subscriptionId: subscription.id,
        tierName: subscription.tierName,
        amountCents: subscription.amountCents,
        supporterName: subscription.supporter?.name ?? null,
        origin,
      });
      // E-mail de boas-vindas (mock/outbox): explica o modo direto sem
      // prometer cobrança automática e traz o cancelamento em 1 clique.
      await sendSafely(
        subscriptionWelcomeEmail(
          { name: user.name, email: user.email, slug: user.slug },
          {
            tierName: subscription.tierName,
            amountCents: subscription.amountCents,
            supporterName: subscription.supporter?.name ?? null,
            nextDueAt: subscription.nextDueAt,
            cancelToken: subscription.cancelToken,
          },
          origin,
          body.supporterEmail,
        ),
      );
    }
    res.status(duplicate ? 200 : 201).json({ ...SubscriptionView.forSupporter(subscription, cancelUrl(subscription.cancelToken)), duplicate });
  },

  /** Assinantes do criador (painel): todos, mais recentes primeiro. */
  async listMine(req: Request, res: Response) {
    const subscriptions = await SubscriptionModel.listForCreator(req.userId!);
    res.json(subscriptions.map(SubscriptionView.private));
  },

  /** Cancelamento em 1 clique pelo apoiador (link com token, sem login). */
  async cancelByToken(req: Request<{ token: string }>, res: Response) {
    const subscription = await SubscriptionModel.findByCancelToken(req.params.token);
    if (!subscription) throw new AppError("Link de cancelamento inválido ou já usado", 404);
    const cancelled = await SubscriptionModel.cancel(subscription.id);
    if (!cancelled) throw new AppError("Assinatura já cancelada", 404);
    res.json({ ok: true, status: "cancelled", tierName: cancelled.tierName });
  },

  /** Cancelamento pelo criador (painel). */
  async cancelMine(req: Request<{ id: string }>, res: Response) {
    const cancelled = await SubscriptionModel.cancel(req.params.id, req.userId!);
    if (!cancelled) throw new AppError("Assinatura não encontrada ou já cancelada", 404);
    res.json(SubscriptionView.private(cancelled));
  },

  /** Pausar: o assinante não recebe lembrete/cobrança até retomar. */
  async pauseMine(req: Request<{ id: string }>, res: Response) {
    const paused = await SubscriptionModel.pause(req.params.id, req.userId!);
    if (!paused) throw new AppError("Assinatura não encontrada ou não está ativa", 404);
    res.json(SubscriptionView.private(paused));
  },

  async resumeMine(req: Request<{ id: string }>, res: Response) {
    const resumed = await SubscriptionModel.resume(req.params.id, req.userId!);
    if (!resumed) throw new AppError("Assinatura não encontrada ou não está pausada", 404);
    res.json(SubscriptionView.private(resumed));
  },
};
