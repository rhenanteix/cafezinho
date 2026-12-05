import { prisma } from "../database/prisma";
import { GoalModel } from "./GoalModel";
import { SupportModel } from "./SupportModel";
import { RESERVED_SLUGS, SLUG_REGEX, normalizeSlug } from "../utils/slug";
import { AppError } from "../utils/AppError";

/**
 * Equipes / coletivos (Fase 6 — P2-7): página de grupo com membros
 * (criadores existentes, convidados por slug) e metas agregadas.
 * Escopo mínimo viável: criar grupo, convidar/aceitar membro, página
 * pública com membros e metas agregadas. O dono é um criador e conta
 * como membro; apoios continuam indo para cada criador (na página
 * dele) e somam no agregado do grupo.
 */

export interface CreateGroupInput {
  name: string;
  slug: string;
  description?: string | null;
}

export interface GroupMemberInfo {
  userId: string;
  slug: string;
  name: string;
  avatarUrl: string | null;
  area: string;
  status: "owner" | "invited" | "active";
  joinedAt: string | null;
  goals: { id: string; title: string; targetCents: number; raisedCents: number; percent: number; status: string }[];
  totalConfirmedCents: number;
  confirmedCount: number;
}

export interface GroupAggregates {
  raisedCents: number;
  targetCents: number;
  confirmedCount: number;
  totalConfirmedCents: number;
}

export const GroupModel = {
  async create(ownerId: string, input: CreateGroupInput) {
    const slug = normalizeSlug(input.slug);
    if (!SLUG_REGEX.test(slug)) throw new AppError("Use de 3 a 30 caracteres: letras, números e hífen", 422);
    if (RESERVED_SLUGS.has(slug)) throw new AppError("Este endereço é reservado", 422);
    const taken = await prisma.group.findUnique({ where: { slug } });
    if (taken) throw new AppError("Já existe um grupo com este endereço", 422);
    return prisma.group.create({
      data: { name: input.name.trim(), slug, description: input.description?.trim() || null, ownerId },
    });
  },

  /** Grupos do criador: os que ele é dono + os que é membro/convidado. */
  async listForCreator(userId: string) {
    const groups = await prisma.group.findMany({
      where: { OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
      include: { members: { where: { userId }, select: { status: true } }, _count: { select: { members: true } } },
      orderBy: { createdAt: "desc" },
    });
    return groups.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      ownerId: g.ownerId,
      myStatus: g.ownerId === userId ? ("owner" as const) : (g.members[0]?.status as "invited" | "active" | undefined) ?? "active",
      memberCount: g._count.members + 1, // + dono
      createdAt: g.createdAt,
    }));
  },

  async findByIdForOwner(id: string, ownerId: string) {
    return prisma.group.findFirst({
      where: { id, ownerId },
      include: { members: { include: { user: { select: { id: true, slug: true, name: true, avatarUrl: true, area: true } } } } },
    });
  },

  findBySlug(slug: string) {
    return prisma.group.findUnique({
      where: { slug: normalizeSlug(slug) },
      include: { owner: { select: { id: true, slug: true, name: true, avatarUrl: true, area: true } } },
    });
  },

  /** Convida um criador pelo slug (só o dono convida). */
  async invite(groupId: string, ownerId: string, inviteeSlug: string) {
    const group = await prisma.group.findFirst({ where: { id: groupId, ownerId } });
    if (!group) throw new AppError("Grupo não encontrado", 404);
    const invitee = await prisma.user.findFirst({ where: { slug: normalizeSlug(inviteeSlug), deletedAt: null } });
    if (!invitee) throw new AppError("Nenhum criador com este endereço", 404);
    if (invitee.id === ownerId) throw new AppError("O dono já faz parte do grupo.", 422);
    const existing = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: invitee.id } } });
    if (existing) {
      throw new AppError(existing.status === "active" ? "Este criador já é membro do grupo." : "Convite já enviado para este criador.", 422);
    }
    return prisma.groupMember.create({ data: { groupId, userId: invitee.id, status: "invited" } });
  },

  /** O convidado aceita o convite e vira membro ativo. */
  async accept(groupId: string, userId: string) {
    const member = await prisma.groupMember.findFirst({ where: { groupId, userId, status: "invited" } });
    if (!member) return null;
    return prisma.groupMember.update({ where: { id: member.id }, data: { status: "active", joinedAt: new Date() } });
  },

  /** Membro ativo sai do grupo (o dono não sai — apaga o grupo). */
  async leave(groupId: string, userId: string) {
    const group = await prisma.group.findFirst({ where: { id: groupId } });
    if (!group) return false;
    if (group.ownerId === userId) throw new AppError("O dono não pode sair do grupo — apague o grupo.", 422);
    const member = await prisma.groupMember.findFirst({ where: { groupId, userId, status: "active" } });
    if (!member) return false;
    await prisma.groupMember.delete({ where: { id: member.id } });
    return true;
  },

  async remove(groupId: string, ownerId: string) {
    const group = await prisma.group.findFirst({ where: { id: groupId, ownerId } });
    if (!group) return false;
    await prisma.group.delete({ where: { id: groupId } });
    return true;
  },

  /** Lista pública de grupos (vitrine simples, mais recentes primeiro). */
  async listPublic() {
    const groups = await prisma.group.findMany({
      include: { _count: { select: { members: true } }, owner: { select: { slug: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return groups.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      ownerName: g.owner.name,
      ownerSlug: g.owner.slug,
      memberCount: g._count.members + 1,
      createdAt: g.createdAt,
    }));
  },

  /**
   * Página pública do grupo: membros ativos (+ dono) com as metas de
   * cada um (com progresso) e os apoios confirmados de cada um, mais
   * os totais agregados do grupo.
   */
  async publicPage(slug: string): Promise<{ group: { id: string; name: string; slug: string; description: string | null }; members: GroupMemberInfo[]; totals: GroupAggregates } | null> {
    const group = await this.findBySlug(slug);
    if (!group) return null;
    const memberships = await prisma.groupMember.findMany({
      where: { groupId: group.id, status: "active" },
      include: { user: { select: { id: true, slug: true, name: true, avatarUrl: true, area: true } } },
    });
    const users = [
      { id: group.owner.id, slug: group.owner.slug, name: group.owner.name, avatarUrl: group.owner.avatarUrl, area: group.owner.area, status: "owner" as const, joinedAt: null as string | null },
      ...memberships.map((m) => ({
        id: m.user.id,
        slug: m.user.slug,
        name: m.user.name,
        avatarUrl: m.user.avatarUrl,
        area: m.user.area,
        status: "active" as const,
        joinedAt: m.joinedAt?.toISOString() ?? null,
      })),
    ];
    const userIds = users.map((u) => u.id);
    const goals = await prisma.goal.findMany({
      where: { creatorId: { in: userIds }, status: { in: ["active", "completed"] } },
      orderBy: { createdAt: "desc" },
    });
    const progress = await GoalModel.progressForGoals(goals.map((g) => g.id));
    const totalsByUser = new Map<string, { confirmedCount: number; confirmedAmountCents: number }>();
    for (const userId of userIds) {
      const totals = await SupportModel.totals(userId);
      totalsByUser.set(userId, { confirmedCount: totals.confirmedCount, confirmedAmountCents: totals.confirmedAmountCents });
    }
    const members: GroupMemberInfo[] = users.map((u) => {
      const memberGoals = goals
        .filter((g) => g.creatorId === u.id)
        .map((g) => ({
          id: g.id,
          title: g.title,
          targetCents: g.targetCents,
          raisedCents: progress[g.id]?.raisedCents ?? 0,
          percent: g.targetCents > 0 ? Math.min(100, Math.floor(((progress[g.id]?.raisedCents ?? 0) / g.targetCents) * 100)) : 0,
          status: g.status,
        }));
      const totals = totalsByUser.get(u.id) ?? { confirmedCount: 0, confirmedAmountCents: 0 };
      return {
        userId: u.id,
        slug: u.slug,
        name: u.name,
        avatarUrl: u.avatarUrl,
        area: u.area,
        status: u.status,
        joinedAt: u.joinedAt,
        goals: memberGoals,
        totalConfirmedCents: totals.confirmedAmountCents,
        confirmedCount: totals.confirmedCount,
      };
    });
    const totals: GroupAggregates = {
      raisedCents: members.reduce((sum, m) => sum + m.goals.reduce((s, g) => s + g.raisedCents, 0), 0),
      targetCents: members.reduce((sum, m) => sum + m.goals.reduce((s, g) => s + g.targetCents, 0), 0),
      confirmedCount: members.reduce((sum, m) => sum + m.confirmedCount, 0),
      totalConfirmedCents: members.reduce((sum, m) => sum + m.totalConfirmedCents, 0),
    };
    return { group: { id: group.id, name: group.name, slug: group.slug, description: group.description }, members, totals };
  },
};
