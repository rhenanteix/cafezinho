import type { Request, Response } from "express";
import { CreatorWebhookModel, parseEvents, type CreateWebhookInput } from "../services/creatorWebhooks";
import type { UpdateWebhookInput } from "../validators/creatorValidators";
import { AppError } from "../utils/AppError";

/**
 * Webhook do criador (Fase 6 — P2-5): URL + eventos. O segredo HMAC é
 * gerado no servidor e aparece UMA vez, na criação — depois disso,
 * nunca é listado (nem para o próprio criador).
 */
export const CreatorWebhookController = {
  async listMine(req: Request, res: Response) {
    const webhooks = await CreatorWebhookModel.listForCreator(req.userId!);
    res.json(webhooks.map(CreatorWebhookView.private));
  },

  async create(req: Request, res: Response) {
    const body = req.body as CreateWebhookInput;
    const webhook = await CreatorWebhookModel.create(req.userId!, body);
    res.status(201).json({ ...CreatorWebhookView.private(webhook), secret: webhook.secret });
  },

  async update(req: Request<{ id: string }>, res: Response) {
    const body = req.body as UpdateWebhookInput;
    const webhook = await CreatorWebhookModel.setActive(req.params.id, req.userId!, body.active);
    if (!webhook) throw new AppError("Webhook não encontrado", 404);
    res.json(CreatorWebhookView.private(webhook));
  },

  async remove(req: Request<{ id: string }>, res: Response) {
    const ok = await CreatorWebhookModel.remove(req.params.id, req.userId!);
    if (!ok) throw new AppError("Webhook não encontrado", 404);
    res.json({ ok: true });
  },
};

type CreatorWebhookRow = Awaited<ReturnType<typeof CreatorWebhookModel.create>>;

export const CreatorWebhookView = {
  private(webhook: CreatorWebhookRow) {
    return {
      id: webhook.id,
      url: webhook.url,
      events: parseEvents(webhook.events),
      active: webhook.active,
      lastStatus: webhook.lastStatus,
      lastDeliveredAt: webhook.lastDeliveredAt,
      createdAt: webhook.createdAt,
    };
  },
};
