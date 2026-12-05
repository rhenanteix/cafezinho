import type { Request, Response } from "express";
import { CampaignModel, type CampaignWithProgress } from "../models/CampaignModel";
import { UserModel } from "../models/UserModel";
import type { CreateCampaignInput, UpdateCampaignInput } from "../validators/creatorValidators";
import { AppError } from "../utils/AppError";

/**
 * Campanhas e eventos (Fase 6 — P2-4): CRUD do criador + página
 * pública com barra de progresso, contagem regressiva e resultado.
 */
export const CampaignController = {
  async listMine(req: Request, res: Response) {
    const campaigns = await CampaignModel.listForCreator(req.userId!);
    res.json(campaigns.map(CampaignView.public));
  },

  async create(req: Request, res: Response) {
    const body = req.body as CreateCampaignInput;
    const campaign = await CampaignModel.create(req.userId!, body);
    res.status(201).json(CampaignView.public(campaign));
  },

  async update(req: Request<{ id: string }>, res: Response) {
    const body = req.body as UpdateCampaignInput;
    const campaign = await CampaignModel.update(req.params.id, req.userId!, body);
    if (!campaign) throw new AppError("Campanha não encontrada", 404);
    res.json(CampaignView.public(campaign));
  },

  async remove(req: Request<{ id: string }>, res: Response) {
    const ok = await CampaignModel.remove(req.params.id, req.userId!);
    if (!ok) throw new AppError("Campanha não encontrada", 404);
    res.json({ ok: true });
  },

  async listPublic(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const campaigns = await CampaignModel.listPublic(user.id);
    res.json(campaigns.map(CampaignView.public));
  },

  /** Página pública da campanha: progresso, prazo e resultado. */
  async showPublic(req: Request<{ id: string }>, res: Response) {
    const campaign = await CampaignModel.showPublic(req.params.id);
    if (!campaign) throw new AppError("Campanha não encontrada", 404);
    res.json({ ...CampaignView.public(campaign), creatorSlug: campaign.creatorSlug, creatorName: campaign.creatorName });
  },
};

export const CampaignView = {
  public(campaign: CampaignWithProgress) {
    return {
      id: campaign.id,
      title: campaign.title,
      description: campaign.description,
      targetCents: campaign.targetCents,
      raisedCents: campaign.raisedCents,
      confirmedCount: campaign.confirmedCount,
      percent: campaign.percent,
      endsAt: campaign.endsAt,
      imageUrl: campaign.imageUrl,
      status: campaign.status,
      result: campaign.result,
      createdAt: campaign.createdAt,
    };
  },
};
