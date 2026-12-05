import type { Request, Response } from "express";
import { prisma } from "../database/prisma";
import { AppError } from "../utils/AppError";
import { PLAN_LIMITS, PRO_PRICE_CENTS, type PlanId, type PspMode } from "../services/plan";

/** Plano da plataforma (Fase 5 — §5.3): upgrade/downgrade MOCK, sem cobrança real. */
export const PlanController = {
  /** Plano atual + limites + o que cada plano libera (para a seção Plano do painel). */
  async show(req: Request, res: Response) {
    const user = await prisma.user.findFirst({ where: { id: req.userId!, deletedAt: null }, select: { plan: true, proSince: true, pspMode: true } });
    if (!user) throw new AppError("Conta não encontrada", 404);
    res.json({
      plan: user.plan as PlanId,
      proSince: user.proSince,
      pspMode: user.pspMode as PspMode,
      priceCents: PRO_PRICE_CENTS,
      mock: true,
      limits: PLAN_LIMITS[user.plan as PlanId] ?? PLAN_LIMITS.free,
    });
  },

  /**
   * Upgrade/downgrade do plano — MOCK, sem cobrança real. A resposta deixa
   * explícito que nenhuma cobrança aconteceu; a cobrança real do Pro virá
   * via PSP quando houver chaves (ver docs/PSP.md). O downgrade não apaga
   * nada: widget e tiers ficam configurados, mas deixam de funcionar até
   * um novo upgrade (as assinaturas existentes continuam valendo).
   */
  async change(req: Request, res: Response) {
    const { plan } = req.body as { plan: PlanId };
    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: { plan, proSince: plan === "pro" ? new Date() : null },
      select: { plan: true, proSince: true },
    });
    res.json({
      plan: updated.plan as PlanId,
      proSince: updated.proSince,
      mock: true,
      message:
        plan === "pro"
          ? "Plano Pro ativado (simulação — nenhuma cobrança real foi feita). A cobrança real do Pro virá via PSP quando houver chaves."
          : "Você voltou para o plano Free. Seus recursos Pro ficam pausados até um novo upgrade.",
    });
  },

  /**
   * Modo de recebimento (P1-3): "direct" (Pix direto, padrão, gratuito)
   * ou "mock" (PSP simulado, opt-in). Trocar para mock não cobra nada de
   * ninguém — as cobranças mock são simulações marcadas como tal.
   */
  async setPspMode(req: Request, res: Response) {
    const { pspMode } = req.body as { pspMode: PspMode };
    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: { pspMode },
      select: { pspMode: true },
    });
    res.json({
      pspMode: updated.pspMode as PspMode,
      mock: true,
      message:
        pspMode === "mock"
          ? "Modo PSP (simulação) ativado: as cobranças criadas daqui em diante são simulações — nenhum dinheiro real se move."
          : "Modo Pix direto ativado: o dinheiro continua indo direto para a sua conta, sem intermediário.",
    });
  },
};
