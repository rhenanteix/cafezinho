import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { SubscriptionModel } from "../models/SubscriptionModel";
import { SupportModel } from "../models/SupportModel";
import { PspChargeModel } from "../models/PspChargeModel";
import { getPspProvider } from "../services/psp";
import { handlePspWebhook } from "../services/pspWebhook";
import { AppError } from "../utils/AppError";

/**
 * PSP (Fase 5 — P1-3, MOCK): o criador em modo "mock" cria a cobrança
 * do mês da assinatura e simula o pagamento — a confirmação em si passa
 * sempre pelo webhook (handlePspWebhook), como faria o PSP real.
 * Nenhuma cobrança aqui move dinheiro de verdade: tudo é simulação
 * marcada como tal (mock: true na resposta, externalId "mock_...").
 */
export const PspController = {
  /** Cobranças do criador (painel): as simulações criadas e seus status. */
  async listCharges(req: Request, res: Response) {
    const charges = await PspChargeModel.listForCreator(req.userId!);
    res.json(
      charges.map((c) => ({
        id: c.id,
        externalId: c.externalId,
        amountCents: c.amountCents,
        status: c.status,
        kind: c.kind,
        subscriptionId: c.subscriptionId,
        supportId: c.supportId,
        description: c.description,
        paidAt: c.paidAt,
        createdAt: c.createdAt,
        mock: true,
      })),
    );
  },

  /**
   * Cria a cobrança do mês de uma assinatura (modo PSP mock).
   * Só para assinatura ativa de origem psp_mock, com o criador em modo
   * "mock". A cobrança nasce "created" (aguardando pagamento simulado).
   */
  async createSubscriptionCharge(req: Request<{ id: string }>, res: Response) {    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    if (user.pspMode !== "mock") {
      throw new AppError("Ative o modo PSP (simulação) na seção Plano para criar cobranças mock.", 422);
    }
    const subscription = await SubscriptionModel.findForCreator(req.params.id, req.userId!);
    if (!subscription) throw new AppError("Assinatura não encontrada", 404);
    if (subscription.status !== "active") throw new AppError("Só assinaturas ativas geram cobrança do mês", 422);
    if (subscription.origin !== "psp_mock") {
      throw new AppError("Esta assinatura é do modo direto (lembrete mensal) — não há cobrança PSP para ela.", 422);
    }
    const provider = getPspProvider();
    const result = await provider.createCharge({
      creatorId: req.userId!,
      amountCents: subscription.amountCents,
      kind: "subscription",
      subscriptionId: subscription.id,
      description: `Café todo mês — ${subscription.tierName} (${subscription.supporter?.name ?? "apoiador"})`,
    });
    const charge = await PspChargeModel.create({
      creatorId: req.userId!,
      externalId: result.externalId,
      amountCents: subscription.amountCents,
      kind: "subscription",
      subscriptionId: subscription.id,
      description: `Café todo mês — ${subscription.tierName}`,
    });
    res.status(201).json({
      id: charge.id,
      externalId: charge.externalId,
      amountCents: charge.amountCents,
      status: charge.status,
      kind: charge.kind,
      subscriptionId: charge.subscriptionId,
      qrPayload: result.qrPayload,
      copyPaste: result.copyPaste,
      createdAt: charge.createdAt,
      mock: true,
    });
  },

  /**
   * Cria uma cobrança mock para um apoio avulso pendente ("já paguei").
   * O apoio continua pendente até o webhook confirmar o pagamento.
   */
  async createSupportCharge(req: Request, res: Response) {
    const { supportId } = req.body as { supportId: string };
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    if (user.pspMode !== "mock") {
      throw new AppError("Ative o modo PSP (simulação) na seção Plano para criar cobranças mock.", 422);
    }
    const support = await SupportModel.findForCreator(supportId, req.userId!);
    if (!support) throw new AppError("Apoio não encontrado", 404);
    if (support.status !== "pending") throw new AppError("Só apoios pendentes geram cobrança PSP", 422);
    const provider = getPspProvider();
    const result = await provider.createCharge({
      creatorId: req.userId!,
      amountCents: support.amountCents,
      kind: "support",
      supportId: support.id,
      description: `Café avulso — ${support.supporter?.name ?? "apoiador"}`,
    });
    const charge = await PspChargeModel.create({
      creatorId: req.userId!,
      externalId: result.externalId,
      amountCents: support.amountCents,
      kind: "support",
      supportId: support.id,
      description: "Café avulso",
    });
    res.status(201).json({
      id: charge.id,
      externalId: charge.externalId,
      amountCents: charge.amountCents,
      status: charge.status,
      kind: charge.kind,
      supportId: charge.supportId,
      qrPayload: result.qrPayload,
      copyPaste: result.copyPaste,
      createdAt: charge.createdAt,
      mock: true,
    });
  },

  /**
   * Simula o pagamento de uma cobrança mock: constrói o webhook assinado
   * (como o PSP faria) e passa pelo handler de webhook de verdade.
   * É o botão "Simular pagamento" do painel — só existe no mock.
   */
  async simulatePayment(req: Request<{ id: string }>, res: Response) {
    const charge = await PspChargeModel.findForCreator(req.params.id, req.userId!);
    if (!charge) throw new AppError("Cobrança não encontrada", 404);
    if (charge.status !== "created") throw new AppError("Só cobranças aguardando pagamento podem ser simuladas", 422);
    const provider = getPspProvider();
    const payload = JSON.stringify({ event: "charge.paid", externalId: charge.externalId });
    const result = await handlePspWebhook(Buffer.from(payload, "utf8"), provider.signWebhookPayload(payload));
    res.json({ ...result, mock: true, message: "Pagamento simulado (mock) — nenhum dinheiro real se moveu." });
  },
};

/** Endpoint público do webhook do PSP (assinatura HMAC no corpo cru). */
export const WebhookController = {
  async handlePsp(req: Request, res: Response) {
    const rawBody = req.body as Buffer;
    const signature = req.header("x-psp-signature") ?? null;
    const result = await handlePspWebhook(rawBody, signature);
    res.json(result);
  },
};
