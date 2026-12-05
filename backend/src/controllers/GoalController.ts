import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { GoalModel } from "../models/GoalModel";
import { GoalView } from "../views/CreatorView";
import { AppError } from "../utils/AppError";
import type { CreateGoalInput, UpdateGoalInput } from "../validators/creatorValidators";

/**
 * Metas (P0-3). O criador cria/edita/arquiva metas; a página pública
 * mostra as ativas e as concluídas com a barra de progresso.
 * "completed" nunca é definido à mão: a meta é concluída sozinha quando
 * os apoios confirmados atingem o alvo (ver SupportController.decide).
 */
export const GoalController = {
  /** Metas públicas do criador (ativas + concluídas), com progresso. */
  async listPublic(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const goals = await GoalModel.listPublic(user.id);
    res.json(goals.map(GoalView.public));
  },

  /** Todas as metas do criador (painel), com progresso. */
  async listMine(req: Request, res: Response) {
    const goals = await GoalModel.listForCreator(req.userId!);
    res.json(goals.map(GoalView.public));
  },

  /** Cria uma meta (gate do plano Free: 1 meta ativa). */
  async create(req: Request, res: Response) {
    const body = req.body as CreateGoalInput;
    const goal = await GoalModel.create(req.userId!, {
      title: body.title,
      targetCents: body.targetCents,
      deadline: body.deadline,
      imageUrl: body.imageUrl,
    });
    res.status(201).json(GoalView.public(goal));
  },

  /** Edita título/alvo/prazo/imagem ou arquiva/reativa a meta. */
  async update(req: Request<{ id: string }>, res: Response) {
    const body = req.body as UpdateGoalInput;
    const goal = await GoalModel.update(req.params.id, req.userId!, body);
    if (!goal) throw new AppError("Meta não encontrada", 404);
    res.json(GoalView.public(goal));
  },

  /** Apaga a meta; os apoios vinculados ficam sem meta (goalId null). */
  async remove(req: Request<{ id: string }>, res: Response) {
    const deleted = await GoalModel.delete(req.params.id, req.userId!);
    if (!deleted) throw new AppError("Meta não encontrada", 404);
    res.json({ ok: true });
  },
};
