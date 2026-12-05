import { prisma } from "../database/prisma";
import { AppError } from "../utils/AppError";

/**
 * Campanhas e eventos (Fase 6 — P2-4): vaquinha com prazo e meta
 * coletiva. O progresso é sempre calculado na hora, a partir dos
 * apoios CONFIRMADOS com campaignId — nunca de um contador guardado
 * (o mesmo padrão das metas, GoalModel).
 *
 * O resultado é derivado: enquanto `endsAt` não passou, a campanha
 * está "active" e o resultado é null; depois do prazo, "ended" com
 * result "reached" (atingiu o alvo) ou "not_reached".
 */

export interface CampaignProgress {
  raisedCents: number;
  confirmedCount: number;
  percent: number;
}

export interface CampaignWithProgress {
  id: string;
  creatorId: string;
  title: string;
  description: string | null;
  targetCents: number;
  endsAt: Date;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  raisedCents: number;
  confirmedCount: number;
  percent: number;
  status: "active" | "ended";
  result: "reached" | "not_reached" | null;
}

export interface CreateCampaignInput {
  title: string;
  description?: string | null;
  targetCents: number;
  endsAt: Date;
  imageUrl?: string | null;
}

export interface UpdateCampaignInput {
  title?: string;
  description?: string | null;
  targetCents?: number;
  endsAt?: Date;
  imageUrl?: string | null;
}

export function campaignStatus(endsAt: Date, now: Date = new Date()): "active" | "ended" {
  return endsAt.getTime() > now.getTime() ? "active" : "ended";
}

function withProgress(
  campaign: { targetCents: number; endsAt: Date },
  progress: CampaignProgress,
): CampaignProgress & { status: "active" | "ended"; result: "reached" | "not_reached" | null } {
  const status = campaignStatus(campaign.endsAt);
  return {
    ...progress,
    percent: campaign.targetCents > 0 ? Math.min(100, Math.floor((progress.raisedCents / campaign.targetCents) * 100)) : 0,
    status,
    result: status === "ended" ? (progress.raisedCents >= campaign.targetCents ? "reached" : "not_reached") : null,
  };
}

export const CampaignModel = {
  async progress(campaignId: string): Promise<CampaignProgress> {
    const agg = await prisma.support.aggregate({
      where: { campaignId, status: "confirmed" },
      _count: { _all: true },
      _sum: { amountCents: true },
    });
    return { raisedCents: agg._sum.amountCents ?? 0, confirmedCount: agg._count._all, percent: 0 };
  },

  async progressForCampaigns(campaignIds: string[]): Promise<Record<string, CampaignProgress>> {
    if (campaignIds.length === 0) return {};
    const groups = await prisma.support.groupBy({
      by: ["campaignId"],
      where: { campaignId: { in: campaignIds }, status: "confirmed" },
      _count: { _all: true },
      _sum: { amountCents: true },
    });
    const out: Record<string, CampaignProgress> = {};
    for (const id of campaignIds) out[id] = { raisedCents: 0, confirmedCount: 0, percent: 0 };
    for (const g of groups) {
      if (!g.campaignId) continue;
      out[g.campaignId] = { raisedCents: g._sum.amountCents ?? 0, confirmedCount: g._count._all, percent: 0 };
    }
    return out;
  },

  findForCreator(id: string, creatorId: string) {
    return prisma.campaign.findFirst({ where: { id, creatorId } });
  },

  findById(id: string) {
    return prisma.campaign.findUnique({ where: { id }, include: { creator: { select: { slug: true, name: true } } } });
  },

  async listForCreator(creatorId: string): Promise<CampaignWithProgress[]> {
    const campaigns = await prisma.campaign.findMany({ where: { creatorId }, orderBy: { createdAt: "desc" } });
    const progress = await this.progressForCampaigns(campaigns.map((c) => c.id));
    return campaigns.map((c) => ({ ...c, ...withProgress(c, progress[c.id]) }));
  },

  /** Campanhas públicas do criador: ativas e encerradas (com resultado). */
  async listPublic(creatorId: string): Promise<CampaignWithProgress[]> {
    const campaigns = await prisma.campaign.findMany({ where: { creatorId }, orderBy: { endsAt: "asc" } });
    const progress = await this.progressForCampaigns(campaigns.map((c) => c.id));
    return campaigns.map((c) => ({ ...c, ...withProgress(c, progress[c.id]) }));
  },

  async showPublic(id: string): Promise<(CampaignWithProgress & { creatorSlug: string; creatorName: string }) | null> {
    const campaign = await this.findById(id);
    if (!campaign) return null;
    const progress = await this.progress(id);
    const { creator, ...rest } = campaign;
    return { ...rest, ...withProgress(campaign, progress), creatorSlug: creator.slug, creatorName: creator.name };
  },

  async create(creatorId: string, input: CreateCampaignInput) {
    if (input.endsAt.getTime() <= Date.now()) {
      throw new AppError("A data de fim precisa ser no futuro.", 422);
    }
    const campaign = await prisma.campaign.create({
      data: {
        creatorId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        targetCents: input.targetCents,
        endsAt: input.endsAt,
        imageUrl: input.imageUrl ?? null,
      },
    });
    return { ...campaign, ...withProgress(campaign, { raisedCents: 0, confirmedCount: 0, percent: 0 }) };
  },

  async update(id: string, creatorId: string, input: UpdateCampaignInput) {
    const current = await prisma.campaign.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    if (input.endsAt && input.endsAt.getTime() <= Date.now() && campaignStatus(current.endsAt) === "active") {
      throw new AppError("A data de fim precisa ser no futuro.", 422);
    }
    const updated = await prisma.campaign.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
        ...(input.targetCents !== undefined ? { targetCents: input.targetCents } : {}),
        ...(input.endsAt !== undefined ? { endsAt: input.endsAt } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl ?? null } : {}),
      },
    });
    const progress = await this.progress(id);
    return { ...updated, ...withProgress(updated, progress) };
  },

  async remove(id: string, creatorId: string) {
    const current = await prisma.campaign.findFirst({ where: { id, creatorId } });
    if (!current) return false;
    // Os apoios vinculados keep o registro; campaignId vira null (SetNull).
    await prisma.campaign.delete({ where: { id } });
    return true;
  },

  /**
   * A campanha acabou de bater o alvo com este apoio? Compara o
   * arrecadado antes e depois do apoio confirmado — só dispara uma
   * vez, no apoio que cruza o alvo.
   */
  async reachedBySupport(campaignId: string, creatorId: string, supportAmountCents: number): Promise<CampaignWithProgress | null> {
    const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, creatorId } });
    if (!campaign || campaignStatus(campaign.endsAt) !== "active") return null;
    const progress = await this.progress(campaignId);
    const before = progress.raisedCents - supportAmountCents;
    if (before >= campaign.targetCents || progress.raisedCents < campaign.targetCents) return null;
    return { ...campaign, ...withProgress(campaign, progress) };
  },
};
