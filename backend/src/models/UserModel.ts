import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../database/prisma";

const withLinks = { paymentLinks: { orderBy: { position: "asc" } } } satisfies Prisma.UserInclude;

export type UserWithLinks = Prisma.UserGetPayload<{ include: typeof withLinks }>;

export type PaymentLinkInput = Pick<Prisma.PaymentLinkCreateManyInput, "url" | "label" | "amountCents">;

// Contas com deletedAt set estão excluídas (LGPD): invisíveis para login,
// página pública, slug e qualquer busca. A linha permanece anonimizada.
const active = { deletedAt: null } satisfies Prisma.UserWhereInput;

export const UserModel = {
  findById(id: string) {
    return prisma.user.findFirst({ where: { id, ...active }, include: withLinks });
  },

  findByEmail(email: string) {
    return prisma.user.findFirst({ where: { email, ...active } });
  },

  findBySlug(slug: string) {
    return prisma.user.findFirst({ where: { slug, ...active }, include: withLinks });
  },

  async isSlugTaken(slug: string, ignoreUserId?: string) {
    const user = await prisma.user.findFirst({ where: { slug, ...active }, select: { id: true } });
    return Boolean(user && user.id !== ignoreUserId);
  },

  /** Slugs públicos (só slug + updatedAt): alimenta o sitemap (Fase 3). */
  listPublicSlugs() {
    return prisma.user.findMany({
      where: { ...active },
      select: { slug: true, updatedAt: true },
      orderBy: { slug: "asc" },
      take: 1000,
    });
  },

  create(data: Omit<Prisma.UserCreateInput, "paymentLinks">, links: PaymentLinkInput[]) {
    return prisma.user.create({
      data: {
        ...data,
        paymentLinks: { create: links.map((link, position) => ({ ...link, position })) },
      },
      include: withLinks,
    });
  },

  async update(id: string, data: Prisma.UserUpdateInput, links?: PaymentLinkInput[]) {
    return prisma.$transaction(async (tx) => {
      if (links) {
        // Preserva a identidade do link quando a URL não mudou: os Eventos
        // de clique apontam para o id do link, então recriar o link do
        // zero apagaria o histórico de cliques dele.
        const previous = await tx.paymentLink.findMany({ where: { userId: id } });
        const kept = new Set<string>();
        for (const [position, link] of links.entries()) {
          const match = previous.find((p) => p.url === link.url && !kept.has(p.id));
          if (match) {
            kept.add(match.id);
            await tx.paymentLink.update({ where: { id: match.id }, data: { ...link, position } });
          } else {
            await tx.paymentLink.create({ data: { ...link, position, userId: id } });
          }
        }
        await tx.paymentLink.deleteMany({ where: { userId: id, id: { notIn: [...kept] } } });
      }
      return tx.user.update({ where: { id }, data, include: withLinks });
    });
  },

  /**
   * Selo "Pix verificado" automático (Fase 3 — P1-6): ao primeiro apoio
   * confirmado, o Pix do criador já recebeu de verdade — marca o selo.
   * Só marca quem tem Pix configurado e ainda não tem o selo.
   */
  async markPixVerified(id: string) {
    await prisma.user.updateMany({ where: { id, pixVerified: false, pixKey: { not: null } }, data: { pixVerified: true } });
  },

  /**
   * Exclusão de conta (LGPD): soft delete + anonimização. O e-mail e o slug
   * originais são descartados (o slug fica livre para outro criador), os
   * links de pagamento são apagados e a senha antiga é inutilizada.
   * A linha permanece apenas como registro anonimizado com deletedAt.
   */
  async softDelete(id: string) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id } });
      if (!user) return null;
      await tx.paymentLink.deleteMany({ where: { userId: id } });
      await tx.support.deleteMany({ where: { creatorId: id } });
      await tx.goal.deleteMany({ where: { creatorId: id } });
      await tx.event.deleteMany({ where: { creatorId: id } });
      // Apoiadores sem nenhum apoio restante somem junto (nada de e-mail
      // de apoiador órfão no banco depois que o criador sai).
      await tx.supporter.deleteMany({ where: { supports: { none: {} } } });
      return tx.user.update({
        where: { id },
        data: {
          email: `deleted-${id}@deleted.invalid`,
          slug: `deleted-${id}`,
          name: "Conta excluída",
          area: "Conta excluída",
          bio: "Conta excluída",
          avatarUrl: null,
          heardFrom: null,
          instagram: null,
          youtube: null,
          tiktok: null,
          linkedin: null,
          x: null,
          facebook: null,
          discord: null,
          spotify: null,
          website: null,
          pixKey: null,
          pixKeyType: null,
          pixName: null,
          pixCity: null,
          showSupports: true,
          theme: "uva",
          coverUrl: null,
          layout: "card",
          coffeeOfDayCents: null,
          pixVerified: false,
          plan: "free",
          weeklySummary: false,
          category: null,
          discoverable: false,
          emailVerifiedAt: null,
          passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
          deletedAt: new Date(),
        },
      });
    });
  },
};
