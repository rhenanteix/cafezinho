import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { PaymentLinkModel } from "../models/PaymentLinkModel";
import { CampaignModel } from "../models/CampaignModel";
import { GoalModel } from "../models/GoalModel";
import { SupportModel } from "../models/SupportModel";
import { GamificationService, BADGE_LABELS } from "../services/gamification";
import { applyAutoThank, thankCardSvg } from "../services/thankYou";
import { deliverCreatorWebhooks } from "../services/creatorWebhooks";
import { notifyCampaignReached, notifyGoalReached, notifySupportConfirmed } from "../services/notifications";
import { SupportView } from "../views/CreatorView";
import { AppError } from "../utils/AppError";
import { parseAttribution } from "../utils/attribution";
import type { CreateSupportInput, DecideSupportInput, SetSupportVisibilityInput, ThankSupportInput } from "../validators/creatorValidators";

/**
 * Apoios (P0-2). O apoiador nunca cria conta: ele paga o Pix no banco dele
 * e só registra aqui que pagou. O criador confirma no painel.
 * Nada aqui processa pagamento — o Pix acontece fora da plataforma.
 */
export const SupportController = {
  /** "Já paguei": registra um apoio pendente na página pública. */
  async create(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const body = req.body as CreateSupportInput;
    if (body.paymentLinkId) {
      const link = await PaymentLinkModel.findForUser(body.paymentLinkId, user.id);
      if (!link) throw new AppError("Link não encontrado", 404);
    }
    if (body.goalId) {
      const goal = await GoalModel.findForCreator(body.goalId, user.id);
      if (!goal) throw new AppError("Meta não encontrada", 404);
    }
    if (body.campaignId) {
      const campaign = await CampaignModel.findForCreator(body.campaignId, user.id);
      if (!campaign) throw new AppError("Campanha não encontrada", 404);
    }
    const { support, duplicate } = await SupportModel.create({
      creatorId: user.id,
      amountCents: body.amountCents,
      supporterName: body.supporterName,
      supporterEmail: body.supporterEmail,
      message: body.message,
      showPublic: body.showPublic,
      paymentLinkId: body.paymentLinkId,
      goalId: body.goalId,
      campaignId: body.campaignId,
      idempotencyKey: body.idempotencyKey,
      attribution: parseAttribution(req),
    });
    res.status(duplicate ? 200 : 201).json({ ...SupportView.public(support), status: support.status, duplicate });
  },

  /** Feed público ("últimos cafés"): só confirmados e com exibição consentida. */
  async listPublic(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    if (!user.showSupports) return res.json([]);
    const supports = await SupportModel.listPublic(user.id);
    // Selos no mural (Fase 6 — P2-1): só de quem consentiu exibição.
    const badges = await GamificationService.badgesForSupporters(
      user.id,
      supports.map((s) => s.supporterId).filter((id): id is string => id !== null),
    );
    res.json(
      supports.map((s) => ({
        ...SupportView.public(s),
        badges: (s.supporterId ? badges[s.supporterId] ?? [] : []).map((id) => ({ id, label: BADGE_LABELS[id] })),
      })),
    );
  },

  /** Feed do criador (painel): todos os apoios, com status. */
  async listMine(req: Request, res: Response) {
    const supports = await SupportModel.listForCreator(req.userId!);
    res.json(supports.map(SupportView.private));
  },

  /** Criador confirma o recebimento (ou rejeita) um apoio pendente. */
  async decide(req: Request<{ id: string }>, res: Response) {
    const body = req.body as DecideSupportInput;
    let updated = await SupportModel.decide(req.params.id, req.userId!, body.status, body.showPublic);
    if (!updated) throw new AppError("Apoio não encontrado ou já decidido", 404);
    if (updated.status === "confirmed") {
      // Agradecimento automático (Fase 6 — P2-2): vai junto com a
      // confirmação, quando o criador ligou o recurso.
      const autoThanked = await applyAutoThank(req.userId!, updated);
      if (autoThanked) updated = autoThanked;
      // Selo "Pix verificado" automático (Fase 3 — P1-6): o primeiro apoio
      // confirmado prova que o Pix do criador já recebeu de verdade.
      await UserModel.markPixVerified(req.userId!);
      // Notificações (mock/outbox — nunca quebram a confirmação).
      const creator = await UserModel.findById(req.userId!);
      if (creator) {
        const contact = { name: creator.name, email: creator.email, slug: creator.slug };
        await notifySupportConfirmed(contact, {
          amountCents: updated.amountCents,
          supporterName: updated.supporter?.name ?? null,
          message: updated.message,
        });
        // Apoio confirmado vinculado a uma meta: a meta pode ter batido.
        if (updated.goalId) {
          const completedGoal = await GoalModel.completeIfReached(updated.goalId, req.userId!);
          if (completedGoal) {
            await notifyGoalReached(contact, completedGoal);
            await deliverCreatorWebhooks(req.userId!, "goal_reached", {
              goalId: completedGoal.id,
              title: completedGoal.title,
              targetCents: completedGoal.targetCents,
              raisedCents: completedGoal.raisedCents,
            });
          }
        }
        // Apoio confirmado vinculado a uma campanha: a campanha pode
        // ter batido o alvo com este apoio (só dispara uma vez).
        if (updated.campaignId) {
          const reached = await CampaignModel.reachedBySupport(updated.campaignId, req.userId!, updated.amountCents);
          if (reached) await notifyCampaignReached(contact, reached);
        }
        // Webhook do criador (Fase 6 — P2-5): apoio confirmado.
        await deliverCreatorWebhooks(req.userId!, "support_confirmed", {
          supportId: updated.id,
          amountCents: updated.amountCents,
          supporterName: updated.supporter?.name ?? null,
          message: updated.message,
          goalId: updated.goalId,
          campaignId: updated.campaignId,
        });
      }
    }
    res.json(SupportView.private(updated));
  },

  /** Agradecimento em 1 clique (texto pronto ou próprio, só se confirmado). */
  async thank(req: Request<{ id: string }>, res: Response) {
    const body = req.body as ThankSupportInput;
    const updated = await SupportModel.thank(req.params.id, req.userId!, body.message);
    if (!updated) throw new AppError("Apoio não encontrado ou ainda não confirmado", 404);
    res.json(SupportView.private(updated));
  },

  /** Cartão de agradecimento compartilhável (Fase 6 — P2-2): SVG quadrado
   * com os dados do apoio. Só existe para apoio confirmado e com
   * exibição consentida — qualquer outro caso é 404 (não vaza nada). */
  async thankCard(req: Request<{ slug: string; id: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const support = await SupportModel.findForCreator(req.params.id, user.id);
    if (!support || support.status !== "confirmed" || !support.showPublic) {
      throw new AppError("Cartão não disponível", 404);
    }
    res.setHeader("Content-Type", "image/svg+xml");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(
      thankCardSvg({
        creatorName: user.name,
        supporterName: support.supporter?.name ?? null,
        amountCents: support.amountCents,
        message: support.thankMessage,
      }),
    );
  },

  /** Oculta ou exibe a mensagem do apoio no mural público. */
  async setVisibility(req: Request<{ id: string }>, res: Response) {
    const body = req.body as SetSupportVisibilityInput;
    const updated = await SupportModel.setVisibility(req.params.id, req.userId!, body.showPublic);
    if (!updated) throw new AppError("Apoio não encontrado", 404);
    res.json(SupportView.private(updated));
  },
};
