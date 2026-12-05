import type { PaymentLink } from "@prisma/client";
import type { UserWithLinks } from "../models/UserModel";
import type { SupportWithSupporter } from "../models/SupportModel";
import type { GoalWithProgress } from "../models/GoalModel";
import type { WidgetConfigData } from "../models/WidgetConfigModel";
import type { SubscriptionWithSupporter, TierData } from "../models/SubscriptionModel";

const SOCIAL_KEYS = [
  "instagram", "youtube", "tiktok", "linkedin", "x", "facebook", "discord", "spotify", "website",
] as const;

export type SocialKey = (typeof SOCIAL_KEYS)[number];

export interface CreatorStats {
  views: number;
  clicks: number;
  linkClicks: Record<string, number>;
  supports: {
    confirmedCount: number;
    confirmedAmountCents: number;
    pendingCount: number;
    /** Receita confirmada via PSP (mock): confirmação automática por webhook. */
    confirmedPspCount: number;
    confirmedPspAmountCents: number;
  };
}

export const EMPTY_STATS: CreatorStats = {
  views: 0,
  clicks: 0,
  linkClicks: {},
  supports: { confirmedCount: 0, confirmedAmountCents: 0, pendingCount: 0, confirmedPspCount: 0, confirmedPspAmountCents: 0 },
};

function socials(user: UserWithLinks) {
  return Object.fromEntries(SOCIAL_KEYS.map((key) => [key, user[key] ?? null])) as Record<SocialKey, string | null>;
}

function pix(user: UserWithLinks) {
  if (!user.pixKey || !user.pixKeyType || !user.pixName || !user.pixCity) return null;
  return { key: user.pixKey, keyType: user.pixKeyType, name: user.pixName, city: user.pixCity };
}

export const CreatorView = {
  SOCIAL_KEYS,

  public(user: UserWithLinks) {
    return {
      slug: user.slug,
      name: user.name,
      area: user.area,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      socials: socials(user),
      paymentLinks: user.paymentLinks.map((link) => ({ id: link.id, label: link.label, url: link.url, amountCents: link.amountCents })),
      // A chave Pix é pública por natureza: ela vai no QR Code da página.
      pix: pix(user),
      showSupports: user.showSupports,
      // Personalização (Fase 3 — P1-6): tema, capa, layout, café do dia
      // e selo "Pix verificado" — tudo público, é a cara da página.
      theme: user.theme,
      coverUrl: user.coverUrl,
      layout: user.layout,
      coffeeOfDayCents: user.coffeeOfDayCents,
      pixVerified: user.pixVerified,
      // Descoberta (Fase 4 — P1-5): categoria pública do criador.
      category: user.category,
    };
  },

  private(user: UserWithLinks, stats: CreatorStats = EMPTY_STATS) {
    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt !== null,
      termsVersion: user.termsVersion,
      ...CreatorView.public(user),
      heardFrom: user.heardFrom,
      paymentLinks: user.paymentLinks.map((link) => ({
        id: link.id,
        label: link.label,
        url: link.url,
        amountCents: link.amountCents,
        clicks: stats.linkClicks[link.id] ?? 0,
      })),
      stats: { views: stats.views, clicks: stats.clicks, supports: stats.supports },
      plan: user.plan,
      proSince: user.proSince,
      pspMode: user.pspMode,
      weeklySummary: user.weeklySummary,
      // Descoberta (Fase 4 — P1-5): só o próprio criador vê se aparece.
      discoverable: user.discoverable,
      createdAt: user.createdAt,
    };
  },

  session(user: UserWithLinks, token: string, stats: CreatorStats = EMPTY_STATS) {
    return { token, user: CreatorView.private(user, stats) };
  },
};

/**
 * Serialização de apoios. A versão pública nunca expõe e-mail nem
 * idempotencyKey; a privada (painel do criador) mostra status e e-mail.
 */
export const SupportView = {
  public(support: SupportWithSupporter) {
    return {
      id: support.id,
      amountCents: support.amountCents,
      supporterName: support.supporter?.name ?? null,
      message: support.message,
      thankedAt: support.thankedAt,
      thankMessage: support.thankMessage,
      createdAt: support.createdAt,
    };
  },

  private(support: SupportWithSupporter) {
    return {
      id: support.id,
      amountCents: support.amountCents,
      supporterName: support.supporter?.name ?? null,
      supporterEmail: support.supporter?.email ?? null,
      message: support.message,
      status: support.status,
      source: support.source,
      paymentLinkId: support.paymentLinkId,
      goalId: support.goalId,
      campaignId: support.campaignId,
      showPublic: support.showPublic,
      thankedAt: support.thankedAt,
      thankMessage: support.thankMessage,
      createdAt: support.createdAt,
      updatedAt: support.updatedAt,
    };
  },
};

export type { PaymentLink };

/** Serialização de metas: o progresso vem calculado do banco (só confirmados). */
export const GoalView = {
  public(goal: GoalWithProgress) {
    return {
      id: goal.id,
      title: goal.title,
      targetCents: goal.targetCents,
      raisedCents: goal.raisedCents,
      confirmedCount: goal.confirmedCount,
      percent: goal.percent,
      deadline: goal.deadline,
      imageUrl: goal.imageUrl,
      status: goal.status,
      createdAt: goal.createdAt,
    };
  },
};

/** Serialização da config do widget (Fase 4 — P1-1): a versão do criador
 * (painel) é a config completa; a pública, servida ao script embutido,
 * é montada no WidgetController com os dados do criador. */
export const WidgetConfigView = {
  private(config: WidgetConfigData) {
    return {
      enabled: config.enabled,
      phrases: config.phrases,
      firstDelaySeconds: config.firstDelaySeconds,
      intervalSeconds: config.intervalSeconds,
      maxPerVisit: config.maxPerVisit,
      remindAfterDays: config.remindAfterDays,
      maxTotal: config.maxTotal,
      format: config.format,
      showBadge: config.showBadge,
      showUrls: config.showUrls,
      hideUrls: config.hideUrls,
    };
  },
};

/** Serialização de tiers e assinaturas (Fase 5 — P1-2). */
export const TierView = {
  /** O que a página pública mostra: nome, valor e benefícios. */
  public(tier: TierData) {
    return {
      id: tier.id,
      name: tier.name,
      amountCents: tier.amountCents,
      benefits: tier.benefits,
      position: tier.position,
    };
  },

  private(tier: TierData) {
    return { ...TierView.public(tier), active: tier.active, createdAt: tier.createdAt };
  },
};

export const SubscriptionView = {
  /** Painel do criador: quem assina, qual plano, status e próxima data. */
  private(sub: SubscriptionWithSupporter & { tier?: { name: string } | null }) {
    return {
      id: sub.id,
      tierId: sub.tierId,
      tierName: sub.tierName,
      amountCents: sub.amountCents,
      status: sub.status,
      origin: sub.origin,
      nextDueAt: sub.nextDueAt,
      supporterName: sub.supporter?.name ?? null,
      supporterEmail: sub.supporter?.email ?? null,
      createdAt: sub.createdAt,
      cancelledAt: sub.cancelledAt,
    };
  },

  /**
   * Devolvido ao apoiador logo após assinar: o essencial + o link de
   * cancelamento em 1 clique (com o token). O token NUNCA aparece em
   * listagens — só aqui e no e-mail de boas-vindas.
   */
  forSupporter(sub: SubscriptionWithSupporter, cancelUrl: string) {
    return {
      id: sub.id,
      tierName: sub.tierName,
      amountCents: sub.amountCents,
      status: sub.status,
      origin: sub.origin,
      nextDueAt: sub.nextDueAt,
      cancelUrl,
      createdAt: sub.createdAt,
    };
  },
};
