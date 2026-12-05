import type { Campaign, CreatedWebhook, Creator, CreatedSubscription, CreatorWebhook, ExclusiveContent, ExploreResult, ExploreSort, GamificationEntry, Goal, Group, GroupMemberDetail, GroupPublicPage, MyGroup, PspCharge, PublicCampaign, PublicCreator, PublicSupport, RankingEntry, RedeemedContent, Subscription, SubscriptionTier, Support, ThankSettings } from "../entities";
import type { PlanInfo } from "../plan";
import type { Analytics } from "../analytics";
import type { WidgetConfig } from "../widget";
import { http, httpText } from "./httpClient";
import { sessionStore } from "./sessionStore";

export interface SlugAvailability {
  slug: string;
  available: boolean;
  reason?: string;
}

export interface CreateSupportPayload {
  amountCents: number;
  supporterName?: string | null;
  supporterEmail?: string | null;
  message?: string | null;
  showPublic?: boolean;
  paymentLinkId?: string | null;
  goalId?: string | null;
  /** Campanha (Fase 6 — P2-4): o café conta para a campanha escolhida. */
  campaignId?: string | null;
  idempotencyKey?: string | null;
}

export interface GoalPayload {
  title: string;
  targetCents: number;
  deadline?: string | null;
  imageUrl?: string | null;
}

export interface UpdateGoalPayload {
  title?: string;
  targetCents?: number;
  deadline?: string | null;
  imageUrl?: string | null;
  status?: "active" | "archived";
}

export interface CreatedSupport extends PublicSupport {
  status: string;
  duplicate: boolean;
}

export const creatorService = {
  getPublic(slug: string) {
    return http<PublicCreator>(`/creators/${encodeURIComponent(slug)}`, { cache: "no-store" });
  },
  registerClick(slug: string, linkId: string) {
    return http<{ url: string }>(`/creators/${encodeURIComponent(slug)}/links/${linkId}/click`, { method: "POST" });
  },
  createSupport(slug: string, payload: CreateSupportPayload) {
    return http<CreatedSupport>(`/creators/${encodeURIComponent(slug)}/supports`, { method: "POST", body: payload });
  },
  listPublicSupports(slug: string) {
    return http<PublicSupport[]>(`/creators/${encodeURIComponent(slug)}/supports`, { cache: "no-store" });
  },
  listMySupports() {
    return http<Support[]>("/me/supports", { auth: true, cache: "no-store" });
  },
  decideSupport(id: string, payload: { status: "confirmed" | "failed"; showPublic?: boolean }) {
    return http<Support>(`/me/supports/${encodeURIComponent(id)}`, { method: "PATCH", auth: true, body: payload });
  },
  thankSupport(id: string, message?: string | null) {
    return http<Support>(`/me/supports/${encodeURIComponent(id)}/thank`, { method: "POST", auth: true, body: { message: message ?? null } });
  },
  setSupportVisibility(id: string, showPublic: boolean) {
    return http<Support>(`/me/supports/${encodeURIComponent(id)}/visibility`, { method: "PATCH", auth: true, body: { showPublic } });
  },
  listPublicGoals(slug: string) {
    return http<Goal[]>(`/creators/${encodeURIComponent(slug)}/goals`, { cache: "no-store" });
  },
  listMyGoals() {
    return http<Goal[]>("/me/goals", { auth: true, cache: "no-store" });
  },
  createGoal(payload: GoalPayload) {
    return http<Goal>("/me/goals", { method: "POST", auth: true, body: payload });
  },
  updateGoal(id: string, payload: UpdateGoalPayload) {
    return http<Goal>(`/me/goals/${encodeURIComponent(id)}`, { method: "PATCH", auth: true, body: payload });
  },
  deleteGoal(id: string) {
    return http<{ ok: boolean }>(`/me/goals/${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
  },
  checkSlug(slug: string, ignoreId?: string) {
    const query = ignoreId ? `?ignore=${ignoreId}` : "";
    return http<SlugAvailability>(`/slugs/${encodeURIComponent(slug)}/availability${query}`);
  },
  async me() {
    const user = await http<Creator>("/me", { auth: true, cache: "no-store" });
    sessionStore.updateUser(user);
    return user;
  },
  async update(payload: unknown) {
    const user = await http<Creator>("/me", { method: "PUT", auth: true, body: payload });
    sessionStore.updateUser(user);
    return user;
  },
  async uploadAvatar(file: File) {
    const form = new FormData();
    form.append("file", file);
    const { url } = await http<{ url: string }>("/uploads", { method: "POST", body: form });
    return url;
  },
  /** Analytics do criador (Fase 3 — P1-4): série, conversão e origem. */
  getAnalytics(days: number) {
    return http<Analytics>(`/me/analytics?days=${days}`, { auth: true, cache: "no-store" });
  },
  /** Exportação CSV da série diária (Fase 3 — P1-4). */
  exportAnalyticsCsv(days: number) {
    return httpText(`/me/analytics/export?days=${days}`, { auth: true });
  },
  /** Config do widget insistente (Fase 4 — P1-1): lê e salva no painel. */
  getWidgetConfig() {
    return http<WidgetConfig>("/me/widget", { auth: true, cache: "no-store" });
  },
  updateWidgetConfig(payload: Partial<WidgetConfig>) {
    return http<WidgetConfig>("/me/widget", { method: "PUT", auth: true, body: payload });
  },
  /** Plano da plataforma (Fase 5 — §5.3): lê, upgrade/downgrade (mock) e modo PSP. */
  getPlan() {
    return http<PlanInfo>("/me/plan", { auth: true, cache: "no-store" });
  },
  setPlan(plan: "free" | "pro") {
    return http<{ plan: string; proSince: string | null; mock: boolean; message: string }>("/me/plan", { method: "POST", auth: true, body: { plan } });
  },
  setPspMode(pspMode: "direct" | "mock") {
    return http<{ pspMode: string; mock: boolean; message: string }>("/me/psp-mode", { method: "POST", auth: true, body: { pspMode } });
  },
  /** Tiers de assinatura mensal (Fase 5 — P1-2): painel (Pro) e página pública. */
  listTiers() {
    return http<SubscriptionTier[]>("/me/tiers", { auth: true, cache: "no-store" });
  },
  createTier(payload: { name: string; amountCents: number; benefits: string[] }) {
    return http<SubscriptionTier>("/me/tiers", { method: "POST", auth: true, body: payload });
  },
  updateTier(id: string, payload: Partial<{ name: string; amountCents: number; benefits: string[]; active: boolean }>) {
    return http<SubscriptionTier>(`/me/tiers/${encodeURIComponent(id)}`, { method: "PATCH", auth: true, body: payload });
  },
  deleteTier(id: string) {
    return http<SubscriptionTier>(`/me/tiers/${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
  },
  listPublicTiers(slug: string) {
    return http<SubscriptionTier[]>(`/creators/${encodeURIComponent(slug)}/tiers`, { cache: "no-store" });
  },
  /** Assinaturas mensais (Fase 5 — P1-2): assinar (público), listar, pausar/retomar/cancelar. */
  subscribe(slug: string, payload: { tierId: string; supporterName?: string | null; supporterEmail: string }) {
    return http<CreatedSubscription>(`/creators/${encodeURIComponent(slug)}/subscriptions`, { method: "POST", body: payload });
  },
  listSubscriptions() {
    return http<Subscription[]>("/me/subscriptions", { auth: true, cache: "no-store" });
  },
  cancelSubscription(id: string) {
    return http<Subscription>(`/me/subscriptions/${encodeURIComponent(id)}/cancel`, { method: "POST", auth: true });
  },
  pauseSubscription(id: string) {
    return http<Subscription>(`/me/subscriptions/${encodeURIComponent(id)}/pause`, { method: "POST", auth: true });
  },
  resumeSubscription(id: string) {
    return http<Subscription>(`/me/subscriptions/${encodeURIComponent(id)}/resume`, { method: "POST", auth: true });
  },
  cancelSubscriptionByToken(token: string) {
    return http<{ ok: boolean; status: string; tierName: string }>(`/subscriptions/${encodeURIComponent(token)}/cancel`, { method: "POST" });
  },
  /** PSP mock (Fase 5 — P1-3): cobranças do mês e simulação de pagamento. */
  listPspCharges() {
    return http<PspCharge[]>("/me/psp/charges", { auth: true, cache: "no-store" });
  },
  createSubscriptionCharge(subscriptionId: string) {
    return http<PspCharge>(`/me/subscriptions/${encodeURIComponent(subscriptionId)}/charge`, { method: "POST", auth: true });
  },
  createSupportCharge(supportId: string) {
    return http<PspCharge>("/me/psp/charges", { method: "POST", auth: true, body: { supportId } });
  },
  simulateCharge(chargeId: string) {
    return http<{ ok: boolean; status: string; supportId: string | null; mock: boolean; message: string }>(
      `/me/psp/charges/${encodeURIComponent(chargeId)}/simulate`,
      { method: "POST", auth: true },
    );
  },
  /** Gamificação (Fase 6 — P2-1): ranking público (só consentidos) e do painel. */
  getRanking(slug: string) {
    return http<RankingEntry[]>(`/creators/${encodeURIComponent(slug)}/ranking`, { cache: "no-store" });
  },
  getMyGamification() {
    return http<GamificationEntry[]>("/me/gamification", { auth: true, cache: "no-store" });
  },
  /** Agradecimento automático (Fase 6 — P2-2): lê e salva a mensagem do criador. */
  getThankSettings() {
    return http<ThankSettings>("/me/thank-settings", { auth: true, cache: "no-store" });
  },
  updateThankSettings(payload: { enabled: boolean; message?: string | null }) {
    return http<ThankSettings>("/me/thank-settings", { method: "PUT", auth: true, body: payload });
  },
  /** Conteúdo exclusivo (Fase 6 — P2-3, Pro): CRUD, vínculo a apoio e resgate por token. */
  listExclusiveContent() {
    return http<ExclusiveContent[]>("/me/exclusive-content", { auth: true, cache: "no-store" });
  },
  createExclusiveContent(payload: { title: string; description?: string | null; linkUrl: string; expiresInDays?: number; maxUses?: number }) {
    return http<ExclusiveContent>("/me/exclusive-content", { method: "POST", auth: true, body: payload });
  },
  updateExclusiveContent(id: string, payload: { title?: string; description?: string | null; linkUrl?: string }) {
    return http<ExclusiveContent>(`/me/exclusive-content/${encodeURIComponent(id)}`, { method: "PATCH", auth: true, body: payload });
  },
  deleteExclusiveContent(id: string) {
    return http<{ ok: boolean }>(`/me/exclusive-content/${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
  },
  attachExclusiveContent(id: string, supportId: string) {
    return http<ExclusiveContent>(`/me/exclusive-content/${encodeURIComponent(id)}/attach`, { method: "POST", auth: true, body: { supportId } });
  },
  redeemContent(token: string) {
    return http<RedeemedContent>(`/content/${encodeURIComponent(token)}`, { cache: "no-store" });
  },
  /** Campanhas (Fase 6 — P2-4): CRUD do criador e páginas públicas. */
  listCampaigns() {
    return http<Campaign[]>("/me/campaigns", { auth: true, cache: "no-store" });
  },
  createCampaign(payload: { title: string; description?: string | null; targetCents: number; endsAt: string; imageUrl?: string | null }) {
    return http<Campaign>("/me/campaigns", { method: "POST", auth: true, body: payload });
  },
  updateCampaign(id: string, payload: { title?: string; description?: string | null; targetCents?: number; endsAt?: string; imageUrl?: string | null }) {
    return http<Campaign>(`/me/campaigns/${encodeURIComponent(id)}`, { method: "PATCH", auth: true, body: payload });
  },
  deleteCampaign(id: string) {
    return http<{ ok: boolean }>(`/me/campaigns/${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
  },
  listPublicCampaigns(slug: string) {
    return http<Campaign[]>(`/creators/${encodeURIComponent(slug)}/campaigns`, { cache: "no-store" });
  },
  getCampaign(id: string) {
    return http<PublicCampaign>(`/campaigns/${encodeURIComponent(id)}`, { cache: "no-store" });
  },
  /** Webhook do criador (Fase 6 — P2-5): URL + eventos com POST assinado. */
  listWebhooks() {
    return http<CreatorWebhook[]>("/me/webhooks", { auth: true, cache: "no-store" });
  },
  createWebhook(payload: { url: string; events: string[] }) {
    return http<CreatedWebhook>("/me/webhooks", { method: "POST", auth: true, body: payload });
  },
  updateWebhook(id: string, active: boolean) {
    return http<CreatorWebhook>(`/me/webhooks/${encodeURIComponent(id)}`, { method: "PATCH", auth: true, body: { active } });
  },
  deleteWebhook(id: string) {
    return http<{ ok: boolean }>(`/me/webhooks/${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
  },
  /** Equipes / coletivos (Fase 6 — P2-7): criar, convidar, aceitar, sair. */
  listMyGroups() {
    return http<MyGroup[]>("/me/groups", { auth: true, cache: "no-store" });
  },
  createGroup(payload: { name: string; slug: string; description?: string | null }) {
    return http<Group>("/me/groups", { method: "POST", auth: true, body: payload });
  },
  getMyGroup(id: string) {
    return http<Group & { members: GroupMemberDetail[] }>(`/me/groups/${encodeURIComponent(id)}`, { auth: true, cache: "no-store" });
  },
  inviteToGroup(id: string, slug: string) {
    return http<{ userId: string; status: string }>(`/me/groups/${encodeURIComponent(id)}/invite`, { method: "POST", auth: true, body: { slug } });
  },
  acceptGroupInvite(id: string) {
    return http<{ userId: string; status: string }>(`/me/groups/${encodeURIComponent(id)}/accept`, { method: "POST", auth: true });
  },
  leaveGroup(id: string) {
    return http<{ ok: boolean }>(`/me/groups/${encodeURIComponent(id)}/leave`, { method: "POST", auth: true });
  },
  deleteGroup(id: string) {
    return http<{ ok: boolean }>(`/me/groups/${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
  },
  listPublicGroups() {
    return http<{ id: string; name: string; slug: string; description: string | null; ownerName: string; ownerSlug: string; memberCount: number; createdAt: string }[]>("/groups", { cache: "no-store" });
  },
  getPublicGroup(slug: string) {
    return http<GroupPublicPage>(`/groups/${encodeURIComponent(slug)}`, { cache: "no-store" });
  },
  /** Vitrine de criadores (Fase 4 — P1-5): busca, categoria, ordenação. */
  exploreCreators(params: { q?: string; category?: string; sort?: ExploreSort; page?: number }) {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.category) query.set("category", params.category);
    if (params.sort) query.set("sort", params.sort);
    if (params.page) query.set("page", String(params.page));
    const suffix = query.toString();
    return http<ExploreResult>(`/creators/explore${suffix ? `?${suffix}` : ""}`, { cache: "no-store" });
  },
};
