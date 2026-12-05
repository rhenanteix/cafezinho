import { PspChargeModel } from "../models/PspChargeModel";
import { SubscriptionModel } from "../models/SubscriptionModel";
import { SupportModel, type SupportWithSupporter } from "../models/SupportModel";
import { UserModel } from "../models/UserModel";
import { getPspProvider } from "./psp";
import { applyAutoThank } from "./thankYou";
import { deliverCreatorWebhooks } from "./creatorWebhooks";
import { notifySupportConfirmed } from "./notifications";
import { AppError } from "../utils/AppError";

/**
 * Webhook do PSP (Fase 5 — P1-3): confirma o apoio/assinatura quando o
 * pagamento é aprovado. É o ÚNICO caminho que transforma uma cobrança
 * mock em receita confirmada — nem o painel nem o endpoint de simulação
 * confirmam apoio diretamente; eles só disparam este mesmo handler com
 * um payload assinado.
 *
 * Formato esperado (mock — o real do Mercado Pago está em docs/PSP.md):
 *   POST /api/webhooks/psp
 *   Header: x-psp-signature: sha256=<hmac hex do corpo cru>
 *   Corpo: { "event": "charge.paid", "externalId": "mock_..." }
 *
 * A assinatura é HMAC-SHA256 do corpo cru com o segredo do webhook
 * (PSP_MOCK_WEBHOOK_SECRET). Sem assinatura válida: 401. Evento
 * desconhecido: 200 ignorado (o PSP pode mandar outros eventos).
 * Webhook repetido: idempotente (cobrança já paga → duplicate: true).
 */
export interface PspWebhookPayload {
  event?: unknown;
  externalId?: unknown;
}

export async function handlePspWebhook(rawBody: Buffer, signature: string | null) {
  const provider = getPspProvider();
  if (!provider.verifyWebhookSignature(rawBody, signature)) {
    throw new AppError("Assinatura do webhook inválida", 401);
  }
  let payload: PspWebhookPayload;
  try {
    payload = JSON.parse(rawBody.toString("utf8")) as PspWebhookPayload;
  } catch {
    throw new AppError("Corpo do webhook inválido", 400);
  }
  if (payload.event !== "charge.paid") {
    return { ok: true, ignored: true, event: typeof payload.event === "string" ? payload.event : null };
  }
  if (typeof payload.externalId !== "string" || !payload.externalId) {
    throw new AppError("Webhook sem externalId da cobrança", 400);
  }
  const charge = await PspChargeModel.findByExternalId(payload.externalId);
  if (!charge) throw new AppError("Cobrança não encontrada", 404);
  if (charge.status === "paid") {
    return { ok: true, duplicate: true, externalId: charge.externalId, status: "paid" };
  }

  const paid = await PspChargeModel.markPaid(charge.id);
  if (!paid) throw new AppError("Cobrança não encontrada", 404);

  let supportId: string | null = null;
  if (charge.kind === "subscription" && charge.subscriptionId) {
    // Mensalidade da assinatura: cria o apoio CONFIRMADO (receita
    // confirmada, origem psp_mock) e avança a próxima data em 30 dias.
    const subscription = charge.subscription;
    const supporter = subscription?.supporter;
    const { support } = await SupportModel.create({
      creatorId: charge.creatorId,
      amountCents: charge.amountCents,
      supporterName: supporter?.name ?? null,
      supporterEmail: supporter?.email ?? null,
      source: "psp_mock",
      subscriptionId: charge.subscriptionId,
      idempotencyKey: `psp-${charge.externalId}`,
    });
    const confirmed = await SupportModel.decide(support.id, charge.creatorId, "confirmed");
    if (confirmed) {
      supportId = confirmed.id;
      await SubscriptionModel.advanceNextDue(charge.subscriptionId);
      await afterConfirmation(charge.creatorId, confirmed);
    }
  } else if (charge.kind === "support" && charge.supportId) {
    // Apoio avulso via PSP: confirma o apoio pendente (só sai de pending)
    // e marca a origem como psp_mock (receita confirmada via PSP).
    const confirmed = await SupportModel.decide(charge.supportId, charge.creatorId, "confirmed");
    if (confirmed) {
      supportId = confirmed.id;
      await SupportModel.setSource(charge.supportId, charge.creatorId, "psp_mock");
      await afterConfirmation(charge.creatorId, confirmed);
    }
  }

  return { ok: true, externalId: charge.externalId, status: "paid", supportId };
}

/** O que acontece após qualquer confirmação via PSP: selo + e-mail ao criador + agradecimento automático + webhook do criador. */
async function afterConfirmation(creatorId: string, support: SupportWithSupporter) {
  await UserModel.markPixVerified(creatorId);
  await applyAutoThank(creatorId, support);
  await deliverCreatorWebhooks(creatorId, "support_confirmed", {
    supportId: support.id,
    amountCents: support.amountCents,
    supporterName: support.supporter?.name ?? null,
    message: support.message,
    goalId: support.goalId,
    campaignId: support.campaignId,
    source: "psp_mock",
  });
  const creator = await UserModel.findById(creatorId);
  if (creator) {
    await notifySupportConfirmed(
      { name: creator.name, email: creator.email, slug: creator.slug },
      { amountCents: support.amountCents, supporterName: support.supporter?.name ?? null, message: support.message ?? null },
    );
  }
}
