import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { GamificationService, BADGE_LABELS, type SupporterStats } from "../services/gamification";
import { AppError } from "../utils/AppError";

/**
 * Gamificação do apoiador (Fase 6 — P2-1): ranking público (só quem
 * consentiu exibição) e ranking completo no painel do criador.
 */
export const GamificationController = {
  /** Ranking público do criador: nome, total, nº de cafés, selos e streak. */
  async rankingPublic(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const ranking = await GamificationService.ranking(user.id, true);
    res.json(ranking.map(GamificationView.public));
  },

  /** Ranking do painel: todos os apoiadores, com e-mail e consentimento. */
  async rankingMine(req: Request, res: Response) {
    const ranking = await GamificationService.ranking(req.userId!, false);
    res.json(ranking.map(GamificationView.private));
  },
};

export const GamificationView = {
  public(entry: SupporterStats) {
    return {
      name: entry.name ?? "Anônimo",
      totalCents: entry.totalCents,
      confirmedCount: entry.confirmedCount,
      streakMonths: entry.streakMonths,
      badges: entry.badges.map((id) => ({ id, label: BADGE_LABELS[id] })),
    };
  },

  private(entry: SupporterStats) {
    return {
      ...GamificationView.public(entry),
      supporterEmail: entry.email,
      consented: entry.consented,
    };
  },
};
