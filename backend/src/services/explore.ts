import { prisma } from "../database/prisma";
import { GoalModel } from "../models/GoalModel";
import type { ExploreQueryInput } from "../validators/creatorValidators";

/**
 * Explorar (Fase 4 — P1-5): a vitrine pública de criadores.
 *
 * Elegibilidade (moderação mínima anti-spam): conta ativa, `discoverable`
 * ligado, Pix configurado e pelo menos 1 link de pagamento. Perfil sem
 * Pix ou que optou por não aparecer não entra — nunca.
 *
 * O progresso da meta e os apoios confirmados são calculados na hora
 * (só `confirmed` soma); nada aqui usa contador guardado. Busca e
 * ordenação acontecem em memória sobre os elegíveis (teto de 200
 * criadores por consulta) — suficiente para a vitrine e evita depender
 * de `LIKE` com acento no SQLite.
 */

export const EXPLORE_PAGE_SIZE = 12;
export const EXPLORE_MAX_CREATORS = 200;

export interface ExploreCardGoal {
  title: string;
  targetCents: number;
  raisedCents: number;
  percent: number;
}

export interface ExploreCard {
  slug: string;
  name: string;
  area: string;
  bio: string;
  avatarUrl: string | null;
  category: string | null;
  pixVerified: boolean;
  theme: string;
  supportsCount: number;
  confirmedAmountCents: number;
  goal: ExploreCardGoal | null;
  createdAt: Date;
}

export interface ExploreResult {
  creators: ExploreCard[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export async function exploreCreators(query: ExploreQueryInput): Promise<ExploreResult> {
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      discoverable: true,
      pixKey: { not: null },
      ...(query.category ? { category: query.category } : {}),
      paymentLinks: { some: {} },
    },
    orderBy: { createdAt: "desc" },
    take: EXPLORE_MAX_CREATORS,
  });

  const q = query.q?.toLowerCase();
  const filtered = q
    ? users.filter((u) => [u.name, u.slug, u.area].some((field) => field.toLowerCase().includes(q)))
    : users;

  const ids = filtered.map((u) => u.id);
  const supportAgg = ids.length
    ? await prisma.support.groupBy({
        by: ["creatorId"],
        where: { creatorId: { in: ids }, status: "confirmed" },
        _count: { _all: true },
        _sum: { amountCents: true },
      })
    : [];
  const supportByCreator = new Map(supportAgg.map((g) => [g.creatorId, { count: g._count._all, amount: g._sum.amountCents ?? 0 }]));

  const goals = ids.length
    ? await prisma.goal.findMany({ where: { creatorId: { in: ids }, status: "active" }, orderBy: { createdAt: "desc" } })
    : [];
  const progress = await GoalModel.progressForGoals(goals.map((g) => g.id));
  const goalByCreator = new Map<string, ExploreCardGoal>();
  for (const goal of goals) {
    if (goalByCreator.has(goal.creatorId)) continue;
    const p = progress[goal.id];
    goalByCreator.set(goal.creatorId, {
      title: goal.title,
      targetCents: goal.targetCents,
      raisedCents: p.raisedCents,
      percent: goal.targetCents > 0 ? Math.min(100, Math.floor((p.raisedCents / goal.targetCents) * 100)) : 0,
    });
  }

  const cards: ExploreCard[] = filtered.map((u) => {
    const supports = supportByCreator.get(u.id) ?? { count: 0, amount: 0 };
    return {
      slug: u.slug,
      name: u.name,
      area: u.area,
      bio: u.bio,
      avatarUrl: u.avatarUrl,
      category: u.category,
      pixVerified: u.pixVerified,
      theme: u.theme,
      supportsCount: supports.count,
      confirmedAmountCents: supports.amount,
      goal: goalByCreator.get(u.id) ?? null,
      createdAt: u.createdAt,
    };
  });

  const sort = query.sort ?? "new";
  if (sort === "supported") {
    cards.sort((a, b) => b.supportsCount - a.supportsCount || b.createdAt.getTime() - a.createdAt.getTime());
  } else if (sort === "near-goal") {
    cards.sort((a, b) => (b.goal?.percent ?? -1) - (a.goal?.percent ?? -1) || b.createdAt.getTime() - a.createdAt.getTime());
  }
  // "new" já vem ordenado por createdAt desc da consulta.

  const page = query.page ?? 1;
  const total = cards.length;
  const totalPages = Math.max(1, Math.ceil(total / EXPLORE_PAGE_SIZE));
  return {
    creators: cards.slice((page - 1) * EXPLORE_PAGE_SIZE, page * EXPLORE_PAGE_SIZE),
    page,
    pageSize: EXPLORE_PAGE_SIZE,
    total,
    totalPages,
  };
}
