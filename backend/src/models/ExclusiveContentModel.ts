import crypto from "node:crypto";
import { prisma } from "../database/prisma";
import { AppError } from "../utils/AppError";

/**
 * Conteúdo exclusivo para apoiadores (Fase 6 — P2-3, recurso Pro).
 * O criador cadastra título, descrição e link; a entrega é por token
 * de acesso (sem login do apoiador): o link /conteudo/<token> só
 * funciona enquanto não expirou e ainda tem usos restantes. Cada
 * acesso válido conta 1 uso. O criador pode vincular o conteúdo a um
 * apoio confirmado — aí o link é o "presente" daquele apoio.
 */

export const DEFAULT_TOKEN_DAYS = 30;
export const DEFAULT_MAX_USES = 10;

export interface CreateExclusiveContentInput {
  title: string;
  description?: string | null;
  linkUrl: string;
  expiresInDays?: number;
  maxUses?: number;
}

export interface UpdateExclusiveContentInput {
  title?: string;
  description?: string | null;
  linkUrl?: string;
}

export type RedeemResult =
  | { status: "ok"; content: RedeemedContent }
  | { status: "not_found" }
  | { status: "expired" }
  | { status: "exhausted" };

export interface RedeemedContent {
  title: string;
  description: string | null;
  linkUrl: string;
  creatorName: string;
  creatorSlug: string;
  usesRemaining: number | null;
}

export const ExclusiveContentModel = {
  async create(creatorId: string, input: CreateExclusiveContentInput) {
    const user = await prisma.user.findUnique({ where: { id: creatorId }, select: { plan: true } });
    if (!user) throw new AppError("Conta não encontrada", 404);
    if (user.plan !== "pro") {
      throw new AppError("Recurso do plano Pro: conteúdo exclusivo para apoiadores. Faça upgrade para o Pro (R$ 19/mês) para liberar.", 403);
    }
    const expiresInDays = input.expiresInDays ?? DEFAULT_TOKEN_DAYS;
    const maxUses = input.maxUses ?? DEFAULT_MAX_USES;
    return prisma.exclusiveContent.create({
      data: {
        creatorId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        linkUrl: input.linkUrl.trim(),
        accessToken: crypto.randomBytes(24).toString("hex"),
        tokenExpiresAt: new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000),
        maxUses,
      },
    });
  },

  listForCreator(creatorId: string) {
    return prisma.exclusiveContent.findMany({ where: { creatorId }, orderBy: { createdAt: "desc" } });
  },

  findForCreator(id: string, creatorId: string) {
    return prisma.exclusiveContent.findFirst({ where: { id, creatorId } });
  },

  async update(id: string, creatorId: string, input: UpdateExclusiveContentInput) {
    const current = await prisma.exclusiveContent.findFirst({ where: { id, creatorId } });
    if (!current) return null;
    return prisma.exclusiveContent.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
        ...(input.linkUrl !== undefined ? { linkUrl: input.linkUrl.trim() } : {}),
      },
    });
  },

  async remove(id: string, creatorId: string) {
    const current = await prisma.exclusiveContent.findFirst({ where: { id, creatorId } });
    if (!current) return false;
    await prisma.exclusiveContent.delete({ where: { id } });
    return true;
  },

  /**
   * Vincula o conteúdo a um apoio confirmado: o link com token é o
   * presente daquele apoio. O apoio precisa ser do criador e estar
   * confirmado — conteúdo não se entrega por apoio pendente.
   */
  async attachToSupport(contentId: string, creatorId: string, supportId: string) {
    const [content, support] = await Promise.all([
      prisma.exclusiveContent.findFirst({ where: { id: contentId, creatorId } }),
      prisma.support.findFirst({ where: { id: supportId, creatorId } }),
    ]);
    if (!content) throw new AppError("Conteúdo não encontrado", 404);
    if (!support) throw new AppError("Apoio não encontrado", 404);
    if (support.status !== "confirmed") {
      throw new AppError("Só apoios confirmados liberam conteúdo exclusivo.", 422);
    }
    return prisma.exclusiveContent.update({ where: { id: contentId }, data: { supportId: support.id } });
  },

  /**
   * Resgata o conteúdo pelo token. O uso é contado com update
   * condicional (só incrementa se ainda houver usos) para não
   * estourar o limite com acessos simultâneos.
   */
  async redeem(accessToken: string): Promise<RedeemResult> {
    const content = await prisma.exclusiveContent.findUnique({
      where: { accessToken },
      include: { creator: { select: { name: true, slug: true } } },
    });
    if (!content) return { status: "not_found" };
    if (content.tokenExpiresAt && content.tokenExpiresAt.getTime() < Date.now()) return { status: "expired" };
    if (content.maxUses !== null && content.usesCount >= content.maxUses) return { status: "exhausted" };
    const claimed = await prisma.exclusiveContent.updateMany({
      where: { id: content.id, usesCount: content.usesCount },
      data: { usesCount: { increment: 1 } },
    });
    if (claimed.count === 0) return { status: "exhausted" };
    return {
      status: "ok",
      content: {
        title: content.title,
        description: content.description,
        linkUrl: content.linkUrl,
        creatorName: content.creator.name,
        creatorSlug: content.creator.slug,
        usesRemaining: content.maxUses === null ? null : content.maxUses - content.usesCount - 1,
      },
    };
  },
};
