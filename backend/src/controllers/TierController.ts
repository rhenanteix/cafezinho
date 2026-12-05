import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { SubscriptionModel } from "../models/SubscriptionModel";
import { TierView } from "../views/CreatorView";
import { requirePro } from "../services/plan";
import { AppError } from "../utils/AppError";
import type { CreateTierInput, UpdateTierInput } from "../validators/creatorValidators";

/** Tiers de assinatura mensal (Fase 5 — P1-2): até 3 ativos, recurso Pro. */
export const TierController = {
  /** Tiers públicos do criador (página pública): só os ativos. */
  async listPublic(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const tiers = await SubscriptionModel.listPublicTiers(user.id);
    res.json(tiers.map(TierView.public));
  },

  /** Todos os tiers do criador (painel), ativos e desativados. */
  async listMine(req: Request, res: Response) {
    const tiers = await SubscriptionModel.listTiersForCreator(req.userId!);
    res.json(tiers.map(TierView.private));
  },

  async create(req: Request, res: Response) {
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    requirePro(user.plan, "recorrência / café todo mês");
    const tier = await SubscriptionModel.createTier(req.userId!, req.body as CreateTierInput);
    res.status(201).json(TierView.private(tier));
  },

  async update(req: Request<{ id: string }>, res: Response) {
    const tier = await SubscriptionModel.updateTier(req.params.id, req.userId!, req.body as UpdateTierInput);
    if (!tier) throw new AppError("Plano mensal não encontrado", 404);
    res.json(TierView.private(tier));
  },

  /** "Apagar" desativa o tier; as assinaturas existentes continuam valendo. */
  async remove(req: Request<{ id: string }>, res: Response) {
    const tier = await SubscriptionModel.deactivateTier(req.params.id, req.userId!);
    if (!tier) throw new AppError("Plano mensal não encontrado", 404);
    res.json(TierView.private(tier));
  },
};
