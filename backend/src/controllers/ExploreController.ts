import type { Request, Response } from "express";
import { exploreCreators } from "../services/explore";
import { AppError } from "../utils/AppError";
import { exploreQuerySchema } from "../validators/creatorValidators";

export const ExploreController = {
  /** Vitrine pública de criadores (Fase 4 — P1-5): busca, categoria,
   * ordenação e paginação. Parâmetro inválido = 422. */
  async list(req: Request, res: Response) {
    const parsed = exploreQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? "Parâmetros inválidos", 422);
    }
    res.json(await exploreCreators(parsed.data));
  },
};
