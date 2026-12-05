import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { getAnalytics, parseAnalyticsDays, toAnalyticsCsv } from "../services/analytics";
import { FREE_ANALYTICS_DAYS, requirePro } from "../services/plan";
import { AppError } from "../utils/AppError";

/** Analytics do criador (Fase 3 — P1-4): série, conversão, origem e CSV. */
export const AnalyticsController = {
  async show(req: Request, res: Response) {
    let days = parseAnalyticsDays(req.query.days);
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    // Gate do plano (Fase 5 — §5.3): o Free vê só 7 dias. Em vez de
    // recusar, o período é limitado e a resposta avisa (limitedToDays).
    const limited = user.plan !== "pro" && days > FREE_ANALYTICS_DAYS;
    if (limited) days = FREE_ANALYTICS_DAYS;
    const analytics = await getAnalytics(req.userId!, days);
    res.json(limited ? { ...analytics, limitedToDays: FREE_ANALYTICS_DAYS } : analytics);
  },

  async exportCsv(req: Request, res: Response) {
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    // Gate do plano (Fase 5 — §5.3): exportação CSV é Pro.
    requirePro(user.plan, "exportação CSV do analytics");
    const days = parseAnalyticsDays(req.query.days);
    const analytics = await getAnalytics(req.userId!, days);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="cafezinho-analytics-${days}d.csv"`);
    res.send(toAnalyticsCsv(analytics));
  },
};
