import type { Request, Response } from "express";
import { prisma } from "../database/prisma";
import type { ThankSettingsInput } from "../validators/creatorValidators";
import { AppError } from "../utils/AppError";

/**
 * Agradecimento automático (Fase 6 — P2-2): o criador configura uma
 * mensagem (com {nome} e {valor}) que vai sozinha para todo apoio
 * confirmado. Desligado por padrão — nada muda para quem não ligar.
 */
export const ThankSettingsController = {
  async show(req: Request, res: Response) {
    const user = await prisma.user.findFirst({
      where: { id: req.userId!, deletedAt: null },
      select: { autoThankEnabled: true, autoThankMessage: true },
    });
    if (!user) throw new AppError("Conta não encontrada", 404);
    res.json({ enabled: user.autoThankEnabled, message: user.autoThankMessage });
  },

  async update(req: Request, res: Response) {
    const body = req.body as ThankSettingsInput;
    const user = await prisma.user.update({
      where: { id: req.userId! },
      data: {
        autoThankEnabled: body.enabled,
        autoThankMessage: body.message?.trim() ? body.message.trim() : null,
      },
      select: { autoThankEnabled: true, autoThankMessage: true },
    });
    res.json({ enabled: user.autoThankEnabled, message: user.autoThankMessage });
  },
};
