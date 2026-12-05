export const SOCIAL_KEYS = [
  "instagram", "youtube", "tiktok", "linkedin", "x", "facebook", "discord", "spotify", "website",
] as const;

export type SocialKey = (typeof SOCIAL_KEYS)[number];
export type Socials = Record<SocialKey, string | null>;

export interface PaymentLink {
  id: string;
  label: string;
  url: string;
  amountCents: number | null;
  clicks?: number;
}

export interface PixConfig {
  key: string;
  keyType: "cpf" | "cnpj" | "email" | "phone" | "random";
  name: string;
  city: string;
}

export interface PublicCreator {
  slug: string;
  name: string;
  area: string;
  bio: string;
  avatarUrl: string | null;
  socials: Socials;
  paymentLinks: PaymentLink[];
  /** Chave Pix do criador (pública por natureza — vai no QR Code). */
  pix: PixConfig | null;
  showSupports: boolean;
  /** Personalização (Fase 3 — P1-6): tema, capa, layout, café do dia e selo. */
  theme: string;
  coverUrl: string | null;
  layout: string;
  coffeeOfDayCents: number | null;
  pixVerified: boolean;
  /** Descoberta (Fase 4 — P1-5): categoria pública do criador. */
  category: string | null;
}

export interface Creator extends PublicCreator {
  id: string;
  email: string;
  emailVerified: boolean;
  termsVersion: string | null;
  heardFrom: string | null;
  /** Plano da plataforma: free = 1 meta ativa; pro = ilimitadas. */
  plan: "free" | "pro";
  /** Quando virou Pro (null no Free). */
  proSince: string | null;
  /** Modo de recebimento: "direct" (Pix direto) ou "mock" (PSP simulado). */
  pspMode: "direct" | "mock";
  /** Resumo semanal por e-mail (opt-in). */
  weeklySummary: boolean;
  /** Descoberta (Fase 4 — P1-5): aparecer no /explorar. */
  discoverable: boolean;
  stats: {
    views: number;
    clicks: number;
    supports: {
      confirmedCount: number;
      confirmedAmountCents: number;
      pendingCount: number;
      /** Receita confirmada via PSP (mock): confirmação automática por webhook. */
      confirmedPspCount: number;
      confirmedPspAmountCents: number;
    };
  };
  createdAt: string;
}

/** Card do /explorar (Fase 4 — P1-5): o que a vitrine mostra de cada criador. */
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
  goal: { title: string; targetCents: number; raisedCents: number; percent: number } | null;
  createdAt: string;
}

export interface ExploreResult {
  creators: ExploreCard[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type ExploreSort = "new" | "supported" | "near-goal";

export type SupportStatus = "pending" | "confirmed" | "failed";

export type GoalStatus = "active" | "completed" | "archived";

/** Meta do criador, com progresso calculado no backend (só apoios confirmados). */
export interface Goal {
  id: string;
  title: string;
  targetCents: number;
  raisedCents: number;
  confirmedCount: number;
  percent: number;
  deadline: string | null;
  imageUrl: string | null;
  status: GoalStatus;
  createdAt: string;
}

/** Texto pronto do agradecimento em 1 clique (o criador pode escrever o próprio). */
export const DEFAULT_THANK_MESSAGE = "Obrigado pelo café! Você fez meu dia.";

export const MESSAGE_MAX_LENGTH = 140;

/** Selo do apoiador (Fase 6 — P2-1): id + rótulo em pt-BR. */
export interface Badge {
  id: string;
  label: string;
}

/** Entrada do ranking de apoiadores do criador (Fase 6 — P2-1). */
export interface RankingEntry {
  name: string;
  totalCents: number;
  confirmedCount: number;
  streakMonths: number;
  badges: Badge[];
}

/** Ranking do painel: o criador vê também e-mail e consentimento. */
export interface GamificationEntry extends RankingEntry {
  supporterEmail: string | null;
  consented: boolean;
}

export interface PublicSupport {
  id: string;
  amountCents: number;
  supporterName: string | null;
  message: string | null;
  thankedAt: string | null;
  thankMessage: string | null;
  /** Selos do apoiador neste apoio (só de quem consentiu exibição). */
  badges?: Badge[];
  createdAt: string;
}

export interface Support extends PublicSupport {
  supporterEmail: string | null;
  status: SupportStatus;
  source: string;
  paymentLinkId: string | null;
  goalId: string | null;
  showPublic: boolean;
  updatedAt: string;
}

export interface Session {
  token: string;
  user: Creator;
}

/** Tier de assinatura mensal (Fase 5 — P1-2): até 3 ativos por criador (Pro). */
export interface SubscriptionTier {
  id: string;
  name: string;
  amountCents: number;
  benefits: string[];
  position: number;
  active?: boolean;
  createdAt?: string;
}

/** Assinatura mensal — "café todo mês" (Fase 5 — P1-2). */
export interface Subscription {
  id: string;
  tierId: string | null;
  tierName: string;
  amountCents: number;
  status: "active" | "paused" | "cancelled";
  origin: "reminder" | "psp_mock";
  nextDueAt: string;
  supporterName: string | null;
  supporterEmail: string | null;
  createdAt: string;
  cancelledAt: string | null;
}

/** O que o apoiador recebe logo após assinar (com o cancelamento em 1 clique). */
/** Agradecimento automático (Fase 6 — P2-2): mensagem configurável do criador. */
export interface ThankSettings {
  enabled: boolean;
  message: string | null;
}

/** Conteúdo exclusivo para apoiadores (Fase 6 — P2-3, recurso Pro). */
export interface ExclusiveContent {
  id: string;
  title: string;
  description: string | null;
  linkUrl: string;
  accessToken: string;
  tokenUrl: string;
  tokenExpiresAt: string | null;
  maxUses: number | null;
  usesCount: number;
  supportId: string | null;
  createdAt: string;
}

/** Conteúdo resgatado por token (página pública /conteudo/[token]). */
export interface RedeemedContent {
  title: string;
  description: string | null;
  linkUrl: string;
  creatorName: string;
  creatorSlug: string;
  usesRemaining: number | null;
}

/** Campanha com prazo e meta coletiva (Fase 6 — P2-4). */
export interface Campaign {
  id: string;
  title: string;
  description: string | null;
  targetCents: number;
  raisedCents: number;
  confirmedCount: number;
  percent: number;
  endsAt: string;
  imageUrl: string | null;
  status: "active" | "ended";
  /** null enquanto ativa; "reached" | "not_reached" depois do prazo. */
  result: "reached" | "not_reached" | null;
  createdAt: string;
}

/** Campanha pública, com o criador. */
export interface PublicCampaign extends Campaign {
  creatorSlug: string;
  creatorName: string;
}

/** Webhook do criador (Fase 6 — P2-5): URL + eventos, POST JSON com HMAC. */
export interface CreatorWebhook {
  id: string;
  url: string;
  events: ("support_confirmed" | "goal_reached" | "subscription_created")[];
  active: boolean;
  lastStatus: number | null;
  lastDeliveredAt: string | null;
  createdAt: string;
}

/** Webhook recém-criado: o segredo aparece uma única vez. */
export interface CreatedWebhook extends CreatorWebhook {
  secret: string;
}

/** Grupo / coletivo (Fase 6 — P2-7). */
export interface Group {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  createdAt: string;
}

/** Grupo na lista do painel: com o meu papel e nº de membros. */
export interface MyGroup extends Group {
  myStatus: "owner" | "invited" | "active";
  memberCount: number;
}

/** Membro do grupo na página pública, com metas e apoios. */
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

/** Página pública do grupo: membros + totais agregados. */
export interface GroupPublicPage {
  group: { id: string; name: string; slug: string; description: string | null };
  members: GroupMemberInfo[];
  totals: { raisedCents: number; targetCents: number; confirmedCount: number; totalConfirmedCents: number };
}

/** Membro/convite no detalhe do grupo (painel do dono). */
export interface GroupMemberDetail {
  userId: string;
  slug: string;
  name: string;
  avatarUrl: string | null;
  area: string;
  status: "invited" | "active";
  joinedAt: string | null;
}

export interface CreatedSubscription {
  id: string;
  tierName: string;
  amountCents: number;
  status: string;
  origin: string;
  nextDueAt: string;
  cancelUrl: string;
  createdAt: string;
  duplicate: boolean;
}

/** Cobrança do PSP (Fase 5 — P1-3): só existem cobranças MOCK. */
export interface PspCharge {
  id: string;
  externalId: string;
  amountCents: number;
  status: "created" | "paid" | "failed";
  kind: "subscription" | "support";
  subscriptionId: string | null;
  supportId: string | null;
  description: string | null;
  paidAt: string | null;
  createdAt: string;
  mock: boolean;
  qrPayload?: string;
  copyPaste?: string;
}

export interface PaymentLinkDraft {
  key: string;
  url: string;
  label: string;
  amountCents: number | null;
  labelEdited: boolean;
}

export interface ProfileForm {
  name: string;
  area: string;
  bio: string;
  avatarUrl: string | null;
  slug: string;
  socials: Partial<Record<SocialKey, string>>;
  paymentLinks: PaymentLinkDraft[];
  pixKey: string;
  pixKeyType: "cpf" | "cnpj" | "email" | "phone" | "random" | "";
  pixName: string;
  pixCity: string;
  showSupports: boolean;
  weeklySummary: boolean;
  /** Personalização (Fase 3 — P1-6). */
  theme: string;
  coverUrl: string | null;
  layout: string;
  coffeeOfDayCents: number | null;
  pixVerified: boolean;
  /** Descoberta (Fase 4 — P1-5). */
  category: string | null;
  discoverable: boolean;
}

export interface SignupForm extends ProfileForm {
  email: string;
  password: string;
  heardFrom: string;
  acceptedTerms: boolean;
}

export type FieldErrors = Record<string, string>;

export const LIMITS = { name: 60, area: 42, bio: 200, label: 42, links: 3 } as const;
