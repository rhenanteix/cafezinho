import type { Request, Response } from "express";
import { GroupModel } from "../models/GroupModel";
import type { CreateGroupInput, InviteGroupInput } from "../validators/creatorValidators";
import { AppError } from "../utils/AppError";

/**
 * Equipes / coletivos (Fase 6 — P2-7): criar grupo, convidar por slug,
 * aceitar o convite, sair, apagar e a página pública do grupo.
 */
export const GroupController = {
  async listMine(req: Request, res: Response) {
    const groups = await GroupModel.listForCreator(req.userId!);
    res.json(groups);
  },

  async create(req: Request, res: Response) {
    const body = req.body as CreateGroupInput;
    const group = await GroupModel.create(req.userId!, body);
    res.status(201).json(GroupView.private(group));
  },

  /** Detalhe do grupo para o dono: membros e convites pendentes. */
  async showMine(req: Request<{ id: string }>, res: Response) {
    const group = await GroupModel.findByIdForOwner(req.params.id, req.userId!);
    if (!group) throw new AppError("Grupo não encontrado", 404);
    res.json({
      ...GroupView.private(group),
      members: group.members.map((m) => ({
        userId: m.user.id,
        slug: m.user.slug,
        name: m.user.name,
        avatarUrl: m.user.avatarUrl,
        area: m.user.area,
        status: m.status,
        joinedAt: m.joinedAt,
      })),
    });
  },

  async invite(req: Request<{ id: string }>, res: Response) {
    const body = req.body as InviteGroupInput;
    const member = await GroupModel.invite(req.params.id, req.userId!, body.slug);
    res.status(201).json({ userId: member.userId, status: member.status, invitedAt: member.invitedAt });
  },

  async accept(req: Request<{ id: string }>, res: Response) {
    const member = await GroupModel.accept(req.params.id, req.userId!);
    if (!member) throw new AppError("Convite não encontrado", 404);
    res.json({ userId: member.userId, status: member.status, joinedAt: member.joinedAt });
  },

  async leave(req: Request<{ id: string }>, res: Response) {
    const ok = await GroupModel.leave(req.params.id, req.userId!);
    if (!ok) throw new AppError("Você não é membro deste grupo", 404);
    res.json({ ok: true });
  },

  async remove(req: Request<{ id: string }>, res: Response) {
    const ok = await GroupModel.remove(req.params.id, req.userId!);
    if (!ok) throw new AppError("Grupo não encontrado", 404);
    res.json({ ok: true });
  },

  async listPublic(_req: Request, res: Response) {
    res.json(await GroupModel.listPublic());
  },

  /** Página pública do grupo: membros + metas agregadas. */
  async showPublic(req: Request<{ slug: string }>, res: Response) {
    const page = await GroupModel.publicPage(req.params.slug.toLowerCase());
    if (!page) throw new AppError("Grupo não encontrado", 404);
    res.json(page);
  },
};

type GroupRow = Awaited<ReturnType<typeof GroupModel.create>>;

export const GroupView = {
  private(group: GroupRow) {
    return {
      id: group.id,
      name: group.name,
      slug: group.slug,
      description: group.description,
      ownerId: group.ownerId,
      createdAt: group.createdAt,
    };
  },
};
