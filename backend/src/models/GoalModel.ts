import { prisma } from "../database/prisma";
import { AppError } from "../utils/AppError";

export type GoalStatus = "active" | "completed" | "archived";

export const GOAL_STATUSES: GoalStatus[] = ["active", "completed", "archived"];

/** Limite do plano Free: 1 meta ativa. Pro = ilimitadas (cobrança na Fase 5). */
export const FREE_ACTIVE_GOALS_LIMIT = 1;

export interface GoalProgress {
  raisedCents: number;
  confirmedCount: number;
  percent: number;
}

export interface GoalWithProgress {
  id: string;
  creatorId: string;
  title: string;
  targetCents: number;
  deadline: Date | null;
  imageUrl: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  raisedCents: number;
  confirmedCount: number;
  percent: number;
}

export interface CreateGoalInput {
  title: string;
  targetCents: number;
  deadline?: Date | null;
  imageUrl?: string | null;
}

export interface UpdateGoalInput {
  title?: string;
  targetCents?: number;
  deadline?: Date | null;
  imageUrl?: string | null;
  status?: "active" | "archived";
}

/**
 * Metas (P0-3). O progresso é sempre calculado na hora, a partir dos
 * apoios CONFIRMADOS vinculados à meta — nunca de um contador guardado.
 * Só apoios confirmados somam; pendentes e rejeitados não contam.
 */
export const GoalModel = {
  /** Progresso de uma meta: soma dos apoios confirmados com goalId = meta. */
  async progress(goalId: string): Promise<GoalProgress> {
    const agg = await prisma.support.aggregate({
      where: { goalId, status: "confirmed" },
      _count: { _all: true },
      _sum: { amountCents: true },
    });
    const raisedCents = agg._sum.amountCents ?? 0;
    return { raisedCents, confirmedCount: agg._count._all, percent: 0 };
  },

  /** Progresso de várias metas de uma vez (evita N+1 no feed). */
  async progressForGoals(goalIds: string[]): Promise<Record<string, GoalProgress>> {
    if (goalIds.length === 0) return {};
    const groups = await prisma.support.groupBy({
      by: ["goalId"],
      where: { goalId: { in: goalIds }, status: "confirmed" },
      _count: { _all: true },
      _sum: { amountCents: true },
    });
    const out: Record<string, GoalProgress> = {};
    for (const id of goalIds) out[id] = { raisedCents: 0, confirmedCount: 0, percent: 0 };
    for (const g of groups) {
      if (!g.goalId) continue;
      out[g.goalId] = { raisedCents: g._sum.amountCents ?? 0, confirmedCount: g._count._all, percent: 0 };
    }
    return out;
  },

  async findForCreator(id: string, creatorId: string) {
    return prisma.goal.findFirst({ where: { id, creatorId } });
  },

  /** Todas as metas do criador (painel), com progresso. */
  async listForCreator(creatorId: string) {
    const goals = await prisma.goal.findMany({ where: { creatorId }, orderBy: { createdAt: "desc" } });
    const progress = await this.progressForGoals(goals.map((g) => g.id));
    return goals.map((goal) => ({ ...goal, ...withPercent(goal, progress[goal.id]) }));
  },

  /** Metas visíveis na página pública: ativas e concluídas (nunca arquivadas). */
  async listPublic(creatorId: string) {
    const goals = await prisma.goal.findMany({
      where: { creatorId, status: { in: ["active", "completed"] } },
      orderBy: { createdAt: "desc" },
    });
    const progress = await this.progressForGoals(goals.map((g) => g.id));
    return goals.map((goal) => ({ ...goal, ...withPercent(goal, progress[goal.id]) }));
  },

  /** Cria uma meta. Free = 1 meta ativa; a 2ª é recusada com 403. */
  async create(creatorId: string, input: CreateGoalInput) {
    const user = await prisma.user.findUnique({ where: { id: creatorId }, select: { plan: true } });
    if (!user) throw new AppError("Conta não encontrada", 404);
    if (user.plan !== "pro") {
      const activeCount = await prisma.goal.count({ where: { creatorId, status: "active" } });
      if (activeCount >= FREE_ACTIVE_GOALS_LIMIT) {
        throw new AppError("O plano Free permite 1 meta ativa por vez. Arquive a meta atual para criar outra.", 403);
      }
    }
    const goal = await prisma.goal.create({
      data: {
        creatorId,
        title: input.title.trim(),
        targetCents: input.targetCents,
        deadline: input.deadline ?? null,
        imageUrl: input.imageUrl ?? null,
        status: "active",
      },
    });
    return { ...goal, raisedCents: 0, confirmedCount: 0, percent: 0 };
  },

  /**
   * Edita uma meta. Reativar (archived → active) respeita o gate do plano.
   * Se o alvo novo já foi atingido pelo progresso atual, a meta já nasce
   * concluída. Meta concluída não volta para ativa por aqui.
   */
  async update(id: string, creatorId: string, input: UpdateGoalInput) {
    const current = await prisma.goal.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    if (input.status === "active" && current.status === "archived") {
      const user = await prisma.user.findUnique({ where: { id: creatorId }, select: { plan: true } });
      if (user?.plan !== "pro") {
        const activeCount = await prisma.goal.count({ where: { creatorId, status: "active" } });
        if (activeCount >= FREE_ACTIVE_GOALS_LIMIT) {
          throw new AppError("O plano Free permite 1 meta ativa por vez. Arquive a meta atual para reativar esta.", 403);
        }
      }
    }
    const updated = await prisma.goal.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.targetCents !== undefined ? { targetCents: input.targetCents } : {}),
        ...(input.deadline !== undefined ? { deadline: input.deadline } : {}),
        ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
    const progress = await this.progress(id);
    // O status acompanha o progresso: alvo atingido = concluída; alvo
    // aumentado acima do arrecadado = volta a ativa. Arquivada não muda.
    let status = updated.status;
    if (updated.status !== "archived") {
      status = progress.raisedCents >= updated.targetCents ? "completed" : updated.status === "completed" ? "active" : updated.status;
    }
    const finalGoal = status === updated.status ? updated : await prisma.goal.update({ where: { id }, data: { status } });
    return { ...finalGoal, ...withPercent(finalGoal, progress) };
  },

  async delete(id: string, creatorId: string) {
    const current = await prisma.goal.findFirst({ where: { id, creatorId } });
    if (!current) return false;
    // Os apoios vinculados keep o registro; goalId vira null (SetNull).
    await prisma.goal.delete({ where: { id } });
    return true;
  },

  /**
   * Marca a meta como concluída quando o progresso atinge o alvo.
   * Devolve a meta concluída (com progresso) só quando ela acabou de
   * bater — null quando nada mudou. Idempotente: meta já concluída
   * não dispara de novo.
   */
  async completeIfReached(goalId: string, creatorId: string) {
    const goal = await prisma.goal.findFirst({ where: { id: goalId, creatorId } });
    if (!goal || goal.status !== "active") return null;
    const progress = await this.progress(goalId);
    if (progress.raisedCents < goal.targetCents) return null;
    const completed = await prisma.goal.update({ where: { id: goalId }, data: { status: "completed" } });
    return { ...completed, ...withPercent(completed, progress) };
  },
};

function withPercent(goal: { targetCents: number }, progress: GoalProgress): GoalProgress {
  return {
    ...progress,
    percent: goal.targetCents > 0 ? Math.min(100, Math.floor((progress.raisedCents / goal.targetCents) * 100)) : 0,
  };
}
