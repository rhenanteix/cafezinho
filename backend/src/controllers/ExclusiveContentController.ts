import type { Request, Response } from "express";
import { ExclusiveContentModel } from "../models/ExclusiveContentModel";
import type { AttachContentInput, CreateExclusiveContentInput, UpdateExclusiveContentInput } from "../validators/creatorValidators";
import { AppError } from "../utils/AppError";

/**
 * Conteúdo exclusivo para apoiadores (Fase 6 — P2-3, recurso Pro):
 * CRUD do criador, vínculo a um apoio confirmado e resgate público
 * por token (sem login do apoiador).
 */
export const ExclusiveContentController = {
  async listMine(req: Request, res: Response) {
    const contents = await ExclusiveContentModel.listForCreator(req.userId!);
    res.json(contents.map(ExclusiveContentView.private));
  },

  async create(req: Request, res: Response) {
    const body = req.body as CreateExclusiveContentInput;
    const content = await ExclusiveContentModel.create(req.userId!, body);
    res.status(201).json(ExclusiveContentView.private(content));
  },

  async update(req: Request<{ id: string }>, res: Response) {
    const body = req.body as UpdateExclusiveContentInput;
    const content = await ExclusiveContentModel.update(req.params.id, req.userId!, body);
    if (!content) throw new AppError("Conteúdo não encontrado", 404);
    res.json(ExclusiveContentView.private(content));
  },

  async remove(req: Request<{ id: string }>, res: Response) {
    const ok = await ExclusiveContentModel.remove(req.params.id, req.userId!);
    if (!ok) throw new AppError("Conteúdo não encontrado", 404);
    res.json({ ok: true });
  },

  /** Vincula o conteúdo a um apoio confirmado e devolve o link com token. */
  async attach(req: Request<{ id: string }>, res: Response) {
    const body = req.body as AttachContentInput;
    const content = await ExclusiveContentModel.attachToSupport(req.params.id, req.userId!, body.supportId);
    res.json({ ...ExclusiveContentView.private(content), tokenUrl: tokenUrl(content.accessToken) });
  },

  /** Resgate público por token: sem login, com limite de usos e expiração. */
  async redeem(req: Request<{ token: string }>, res: Response) {
    const result = await ExclusiveContentModel.redeem(req.params.token);
    if (result.status === "not_found") throw new AppError("Conteúdo não encontrado", 404);
    if (result.status === "expired") throw new AppError("Este link expirou.", 410);
    if (result.status === "exhausted") throw new AppError("Este link já foi usado o máximo de vezes.", 410);
    res.json(result.content);
  },
};

export function tokenUrl(accessToken: string): string {
  const base = process.env.PUBLIC_URL?.replace(/\/$/, "") || "http://localhost:3000";
  return `${base}/conteudo/${accessToken}`;
}

type ExclusiveContentRow = Awaited<ReturnType<typeof ExclusiveContentModel.create>>;

export const ExclusiveContentView = {
  private(content: ExclusiveContentRow) {
    return {
      id: content.id,
      title: content.title,
      description: content.description,
      linkUrl: content.linkUrl,
      accessToken: content.accessToken,
      tokenUrl: tokenUrl(content.accessToken),
      tokenExpiresAt: content.tokenExpiresAt,
      maxUses: content.maxUses,
      usesCount: content.usesCount,
      supportId: content.supportId,
      createdAt: content.createdAt,
    };
  },
};
