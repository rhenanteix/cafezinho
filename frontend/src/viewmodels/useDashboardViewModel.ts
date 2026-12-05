"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Campaign, CreatedWebhook, Creator, CreatorWebhook, ExclusiveContent, GamificationEntry, Goal, MyGroup, ProfileForm, PspCharge, Subscription, SubscriptionTier, Support, ThankSettings } from "@/models/entities";
import type { PlanInfo, PspMode } from "@/models/plan";
import type { Analytics } from "@/models/analytics";
import { draftsFromLinks, formToPreview, slugify, toPayload, validatePix } from "@/models/payment";
import { authService } from "@/models/services/authService";
import { creatorService, type GoalPayload, type UpdateGoalPayload } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { sessionStore } from "@/models/services/sessionStore";
import { useProfileFormState, validatePayments, validateProfileBasics } from "./useProfileFormState";
import { useSlugAvailability } from "./useSlugAvailability";

const emptyForm: ProfileForm = {
  name: "",
  area: "",
  bio: "",
  avatarUrl: null,
  slug: "",
  socials: {},
  paymentLinks: [],
  pixKey: "",
  pixKeyType: "",
  pixName: "",
  pixCity: "",
  showSupports: true,
  weeklySummary: false,
  theme: "uva",
  coverUrl: null,
  layout: "card",
  coffeeOfDayCents: null,
  pixVerified: false,
  category: null,
  discoverable: true,
};

function toForm(user: Creator): ProfileForm {
  return {
    name: user.name,
    area: user.area,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    slug: user.slug,
    socials: Object.fromEntries(Object.entries(user.socials).map(([k, v]) => [k, v ?? ""])),
    paymentLinks: draftsFromLinks(user.paymentLinks),
    pixKey: user.pix?.key ?? "",
    pixKeyType: user.pix?.keyType ?? "",
    pixName: user.pix?.name ?? "",
    pixCity: user.pix?.city ?? "",
    showSupports: user.showSupports,
    weeklySummary: user.weeklySummary,
    theme: user.theme,
    coverUrl: user.coverUrl,
    layout: user.layout,
    coffeeOfDayCents: user.coffeeOfDayCents,
    pixVerified: user.pixVerified,
    category: user.category,
    discoverable: user.discoverable,
  };
}

export function useDashboardViewModel() {
  const router = useRouter();
  const state = useProfileFormState(emptyForm);
  const { form, setForm, setErrors, setField } = state;
  const [user, setUser] = useState<Creator | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();
  const [copied, setCopied] = useState(false);
  const [supports, setSupports] = useState<Support[]>([]);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalBusyId, setGoalBusyId] = useState<string | null>(null);
  // Analytics (Fase 3 — P1-4): série, conversão e origem do painel.
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  // Plano + recorrência (Fase 5 — P1-2/P1-3): plano, tiers, assinantes e cobranças mock.
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [tiers, setTiers] = useState<SubscriptionTier[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [charges, setCharges] = useState<PspCharge[]>([]);
  const [subBusyId, setSubBusyId] = useState<string | null>(null);
  // Gamificação (Fase 6 — P2-1): ranking completo do criador.
  const [gamification, setGamification] = useState<GamificationEntry[]>([]);
  // Agradecimento automático (Fase 6 — P2-2): mensagem configurável.
  const [thankSettings, setThankSettings] = useState<ThankSettings>({ enabled: false, message: null });
  const [thankBusy, setThankBusy] = useState(false);
  // Conteúdo exclusivo (Fase 6 — P2-3, Pro): lista do criador.
  const [exclusiveContents, setExclusiveContents] = useState<ExclusiveContent[]>([]);
  const [contentBusyId, setContentBusyId] = useState<string | null>(null);
  // Campanhas (Fase 6 — P2-4): vaquinhas com prazo do criador.
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [campaignBusyId, setCampaignBusyId] = useState<string | null>(null);
  // Integrações (Fase 6 — P2-5): webhooks do criador.
  const [webhooks, setWebhooks] = useState<CreatorWebhook[]>([]);
  const [webhookBusyId, setWebhookBusyId] = useState<string | null>(null);
  // Equipes / coletivos (Fase 6 — P2-7): grupos do criador.
  const [groups, setGroups] = useState<MyGroup[]>([]);
  const [groupBusyId, setGroupBusyId] = useState<string | null>(null);
  const slugCheck = useSlugAvailability(form.slug, user?.id, user?.slug);

  const loadSupports = useCallback(() => {
    creatorService
      .listMySupports()
      .then(setSupports)
      .catch(() => undefined);
  }, []);

  const loadGoals = useCallback(() => {
    creatorService
      .listMyGoals()
      .then(setGoals)
      .catch(() => undefined);
  }, []);

  const loadAnalytics = useCallback((days: number) => {
    setAnalyticsDays(days);
    setAnalyticsLoading(true);
    creatorService
      .getAnalytics(days)
      .then(setAnalytics)
      .catch(() => undefined)
      .finally(() => setAnalyticsLoading(false));
  }, []);

  const loadPlan = useCallback(() => {
    creatorService
      .getPlan()
      .then(setPlan)
      .catch(() => undefined);
  }, []);

  const loadTiers = useCallback(() => {
    creatorService
      .listTiers()
      .then(setTiers)
      .catch(() => undefined);
  }, []);

  const loadSubscriptions = useCallback(() => {
    creatorService
      .listSubscriptions()
      .then(setSubscriptions)
      .catch(() => undefined);
  }, []);

  const loadCharges = useCallback(() => {
    creatorService
      .listPspCharges()
      .then(setCharges)
      .catch(() => undefined);
  }, []);

  const loadGamification = useCallback(() => {
    creatorService
      .getMyGamification()
      .then(setGamification)
      .catch(() => undefined);
  }, []);

  const loadThankSettings = useCallback(() => {
    creatorService
      .getThankSettings()
      .then(setThankSettings)
      .catch(() => undefined);
  }, []);

  const loadExclusiveContents = useCallback(() => {
    creatorService
      .listExclusiveContent()
      .then(setExclusiveContents)
      .catch(() => undefined);
  }, []);

  const loadCampaigns = useCallback(() => {
    creatorService
      .listCampaigns()
      .then(setCampaigns)
      .catch(() => undefined);
  }, []);

  const loadWebhooks = useCallback(() => {
    creatorService
      .listWebhooks()
      .then(setWebhooks)
      .catch(() => undefined);
  }, []);

  const loadGroups = useCallback(() => {
    creatorService
      .listMyGroups()
      .then(setGroups)
      .catch(() => undefined);
  }, []);

  async function exportAnalytics() {
    setExportingCsv(true);
    try {
      const csv = await creatorService.exportAnalyticsCsv(analyticsDays);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `cafezinho-analytics-${analyticsDays}d.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível exportar o CSV." });
    } finally {
      setExportingCsv(false);
    }
  }

  useEffect(() => {
    if (!sessionStore.get()) {
      router.replace("/entrar");
      return;
    }
    creatorService
      .me()
      .then((me) => {
        setUser(me);
        setForm(toForm(me));
        loadSupports();
        loadGoals();
        loadAnalytics(30);
        loadPlan();
        loadTiers();
        loadSubscriptions();
        loadCharges();
        loadGamification();
        loadThankSettings();
        loadExclusiveContents();
        loadCampaigns();
        loadWebhooks();
        loadGroups();
      })
      .catch(() => router.replace("/entrar"))
      .finally(() => setLoading(false));
  }, [router, setForm, loadSupports, loadGoals, loadAnalytics, loadPlan, loadTiers, loadSubscriptions, loadCharges, loadGamification, loadThankSettings, loadExclusiveContents, loadCampaigns, loadWebhooks, loadGroups]);

  const pageUrl = user && typeof window !== "undefined" ? `${window.location.origin}/${user.slug}` : "";

  async function save() {
    const errors = { ...validateProfileBasics(form), ...validatePayments(form), ...validatePix(form) };
    if (slugCheck.status === "unavailable") errors.slug = slugCheck.message ?? "Endereço indisponível";
    setErrors(errors);
    if (Object.keys(errors).length) {
      setFeedback({ type: "error", message: "Revise os campos destacados" });
      return;
    }
    setSaving(true);
    setFeedback(undefined);
    try {
      const updated = await creatorService.update(toPayload(form));
      setUser(updated);
      setForm(toForm(updated));
      setFeedback({ type: "success", message: "Alterações salvas!" });
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields);
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Erro ao salvar" });
    } finally {
      setSaving(false);
    }
  }

  async function decideSupport(id: string, status: "confirmed" | "failed") {
    setDecidingId(id);
    try {
      const updated = await creatorService.decideSupport(id, { status });
      setSupports((list) => list.map((s) => (s.id === id ? updated : s)));
      const me = await creatorService.me();
      setUser(me);
      setFeedback({
        type: "success",
        message: status === "confirmed" ? "Apoio confirmado como recebido!" : "Apoio marcado como não recebido.",
      });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível atualizar o apoio." });
    } finally {
      setDecidingId(null);
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function thankSupport(id: string, message: string) {
    setDecidingId(id);
    try {
      const updated = await creatorService.thankSupport(id, message);
      setSupports((list) => list.map((s) => (s.id === id ? updated : s)));
      setFeedback({ type: "success", message: "Agradecimento enviado — ele aparece no mural." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível agradecer." });
    } finally {
      setDecidingId(null);
    }
  }

  async function toggleSupportVisibility(id: string, showPublic: boolean) {
    setDecidingId(id);
    try {
      const updated = await creatorService.setSupportVisibility(id, showPublic);
      setSupports((list) => list.map((s) => (s.id === id ? updated : s)));
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível mudar a visibilidade." });
    } finally {
      setDecidingId(null);
    }
  }

  async function createGoal(payload: GoalPayload): Promise<boolean> {
    try {
      const goal = await creatorService.createGoal(payload);
      setGoals((list) => [goal, ...list]);
      setFeedback({ type: "success", message: "Meta criada!" });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível criar a meta." });
      return false;
    }
  }

  async function updateGoal(id: string, payload: UpdateGoalPayload): Promise<boolean> {
    setGoalBusyId(id);
    try {
      const goal = await creatorService.updateGoal(id, payload);
      setGoals((list) => list.map((g) => (g.id === id ? goal : g)));
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível atualizar a meta." });
      return false;
    } finally {
      setGoalBusyId(null);
    }
  }

  async function deleteGoal(id: string) {
    if (!window.confirm("Apagar esta meta? Os apoios já recebidos continuam registrados, só deixam de contar para ela.")) return;
    setGoalBusyId(id);
    try {
      await creatorService.deleteGoal(id);
      setGoals((list) => list.filter((g) => g.id !== id));
      setFeedback({ type: "success", message: "Meta apagada." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível apagar a meta." });
    } finally {
      setGoalBusyId(null);
    }
  }

  async function saveThankSettings(settings: { enabled: boolean; message: string | null }): Promise<boolean> {
    setThankBusy(true);
    try {
      const updated = await creatorService.updateThankSettings(settings);
      setThankSettings(updated);
      setFeedback({ type: "success", message: "Agradecimento automático salvo!" });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível salvar." });
      return false;
    } finally {
      setThankBusy(false);
    }
  }

  async function createExclusiveContent(payload: { title: string; description: string | null; linkUrl: string; expiresInDays: number; maxUses: number }): Promise<boolean> {
    try {
      const content = await creatorService.createExclusiveContent(payload);
      setExclusiveContents((list) => [content, ...list]);
      setFeedback({ type: "success", message: "Conteúdo exclusivo criado! Copie o link com token e envie a quem apoiou." });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível criar o conteúdo." });
      return false;
    }
  }

  async function deleteExclusiveContent(id: string) {
    if (!window.confirm("Apagar este conteúdo exclusivo? O link com token para de funcionar.")) return;
    setContentBusyId(id);
    try {
      await creatorService.deleteExclusiveContent(id);
      setExclusiveContents((list) => list.filter((c) => c.id !== id));
      setFeedback({ type: "success", message: "Conteúdo apagado." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível apagar o conteúdo." });
    } finally {
      setContentBusyId(null);
    }
  }

  async function attachExclusiveContent(contentId: string, supportId: string): Promise<boolean> {
    setContentBusyId(contentId);
    try {
      const updated = await creatorService.attachExclusiveContent(contentId, supportId);
      setExclusiveContents((list) => list.map((c) => (c.id === contentId ? updated : c)));
      setFeedback({ type: "success", message: "Conteúdo vinculado ao apoio! Envie o link com token ao apoiador." });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível vincular o conteúdo." });
      return false;
    } finally {
      setContentBusyId(null);
    }
  }

  async function createCampaign(payload: { title: string; description: string | null; targetCents: number; endsAt: string }): Promise<boolean> {
    try {
      const campaign = await creatorService.createCampaign(payload);
      setCampaigns((list) => [campaign, ...list]);
      setFeedback({ type: "success", message: "Campanha criada! Compartilhe a página da campanha." });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível criar a campanha." });
      return false;
    }
  }

  async function deleteCampaign(id: string) {
    if (!window.confirm("Apagar esta campanha? Os apoios já recebidos continuam registrados, só deixam de contar para ela.")) return;
    setCampaignBusyId(id);
    try {
      await creatorService.deleteCampaign(id);
      setCampaigns((list) => list.filter((c) => c.id !== id));
      setFeedback({ type: "success", message: "Campanha apagada." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível apagar a campanha." });
    } finally {
      setCampaignBusyId(null);
    }
  }

  async function createWebhook(payload: { url: string; events: string[] }): Promise<{ secret: string } | null> {
    try {
      const created: CreatedWebhook = await creatorService.createWebhook(payload);
      setWebhooks((list) => [created, ...list]);
      setFeedback({ type: "success", message: "Webhook criado! Guarde o segredo — ele não aparece de novo." });
      return { secret: created.secret };
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível criar o webhook." });
      return null;
    }
  }

  async function toggleWebhook(id: string, active: boolean) {
    setWebhookBusyId(id);
    try {
      const updated = await creatorService.updateWebhook(id, active);
      setWebhooks((list) => list.map((w) => (w.id === id ? updated : w)));
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível atualizar o webhook." });
    } finally {
      setWebhookBusyId(null);
    }
  }

  async function deleteWebhook(id: string) {
    if (!window.confirm("Apagar este webhook? As entregas para essa URL param na hora.")) return;
    setWebhookBusyId(id);
    try {
      await creatorService.deleteWebhook(id);
      setWebhooks((list) => list.filter((w) => w.id !== id));
      setFeedback({ type: "success", message: "Webhook apagado." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível apagar o webhook." });
    } finally {
      setWebhookBusyId(null);
    }
  }

  async function createGroup(payload: { name: string; slug: string; description: string | null }): Promise<boolean> {
    try {
      const group = await creatorService.createGroup(payload);
      setGroups((list) => [{ ...group, myStatus: "owner", memberCount: 1 }, ...list]);
      setFeedback({ type: "success", message: "Grupo criado! Convide outros criadores pelo endereço da página deles." });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível criar o grupo." });
      return false;
    }
  }

  async function inviteToGroup(groupId: string, slug: string): Promise<boolean> {
    try {
      await creatorService.inviteToGroup(groupId, slug);
      setFeedback({ type: "success", message: `Convite enviado para /${slug}.` });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível convidar." });
      return false;
    }
  }

  async function acceptGroupInvite(groupId: string): Promise<boolean> {
    setGroupBusyId(groupId);
    try {
      await creatorService.acceptGroupInvite(groupId);
      setGroups((list) => list.map((g) => (g.id === groupId ? { ...g, myStatus: "active", memberCount: g.memberCount + 1 } : g)));
      setFeedback({ type: "success", message: "Você entrou no grupo!" });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível aceitar o convite." });
      return false;
    } finally {
      setGroupBusyId(null);
    }
  }

  async function leaveGroup(groupId: string) {
    if (!window.confirm("Sair deste grupo? Suas metas deixam de somar na página do grupo.")) return;
    setGroupBusyId(groupId);
    try {
      await creatorService.leaveGroup(groupId);
      setGroups((list) => list.filter((g) => g.id !== groupId));
      setFeedback({ type: "success", message: "Você saiu do grupo." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível sair do grupo." });
    } finally {
      setGroupBusyId(null);
    }
  }

  async function deleteGroup(groupId: string) {
    if (!window.confirm("Apagar este grupo? Os membros perdem a página do grupo (as páginas de cada um continuam no ar).")) return;
    setGroupBusyId(groupId);
    try {
      await creatorService.deleteGroup(groupId);
      setGroups((list) => list.filter((g) => g.id !== groupId));
      setFeedback({ type: "success", message: "Grupo apagado." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível apagar o grupo." });
    } finally {
      setGroupBusyId(null);
    }
  }

  async function logout() {
    await authService.logout();
    router.push("/");
  }

  // ---- Plano + recorrência (Fase 5) ----

  async function changePlan(target: "free" | "pro") {
    setPlanBusy(true);
    try {
      const result = await creatorService.setPlan(target);
      setPlan((current) => (current ? { ...current, plan: target, proSince: result.proSince } : current));
      const me = await creatorService.me();
      setUser(me);
      setFeedback({ type: "success", message: result.message });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível mudar o plano." });
    } finally {
      setPlanBusy(false);
    }
  }

  async function changePspMode(mode: PspMode) {
    setPlanBusy(true);
    try {
      const result = await creatorService.setPspMode(mode);
      setPlan((current) => (current ? { ...current, pspMode: mode } : current));
      const me = await creatorService.me();
      setUser(me);
      setFeedback({ type: "success", message: result.message });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível mudar o modo de recebimento." });
    } finally {
      setPlanBusy(false);
    }
  }

  async function createTier(payload: { name: string; amountCents: number; benefits: string[] }): Promise<boolean> {
    try {
      const tier = await creatorService.createTier(payload);
      setTiers((list) => [...list, tier].sort((a, b) => a.position - b.position));
      setFeedback({ type: "success", message: "Plano mensal criado!" });
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível criar o plano mensal." });
      return false;
    }
  }

  async function updateTier(
    id: string,
    payload: { name?: string; amountCents?: number; benefits?: string[]; active?: boolean },
  ): Promise<boolean> {
    setSubBusyId(id);
    try {
      const tier = await creatorService.updateTier(id, payload);
      setTiers((list) => list.map((t) => (t.id === id ? tier : t)));
      return true;
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível atualizar o plano mensal." });
      return false;
    } finally {
      setSubBusyId(null);
    }
  }

  async function deleteTier(id: string) {
    if (!window.confirm("Desativar este plano mensal? Quem já assina continua assinando; ninguém novo assina por ele.")) return;
    setSubBusyId(id);
    try {
      const tier = await creatorService.deleteTier(id);
      setTiers((list) => list.map((t) => (t.id === id ? tier : t)));
      setFeedback({ type: "success", message: "Plano mensal desativado." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível desativar o plano mensal." });
    } finally {
      setSubBusyId(null);
    }
  }

  async function cancelSubscription(id: string) {
    if (!window.confirm("Cancelar esta assinatura? O assinante para de receber o lembrete/cobrança do mês.")) return;
    setSubBusyId(id);
    try {
      const updated = await creatorService.cancelSubscription(id);
      setSubscriptions((list) => list.map((s) => (s.id === id ? updated : s)));
      setFeedback({ type: "success", message: "Assinatura cancelada." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível cancelar a assinatura." });
    } finally {
      setSubBusyId(null);
    }
  }

  async function pauseSubscription(id: string) {
    setSubBusyId(id);
    try {
      const updated = await creatorService.pauseSubscription(id);
      setSubscriptions((list) => list.map((s) => (s.id === id ? updated : s)));
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível pausar a assinatura." });
    } finally {
      setSubBusyId(null);
    }
  }

  async function resumeSubscription(id: string) {
    setSubBusyId(id);
    try {
      const updated = await creatorService.resumeSubscription(id);
      setSubscriptions((list) => list.map((s) => (s.id === id ? updated : s)));
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível retomar a assinatura." });
    } finally {
      setSubBusyId(null);
    }
  }

  async function createCharge(subscriptionId: string) {
    setSubBusyId(subscriptionId);
    try {
      const charge = await creatorService.createSubscriptionCharge(subscriptionId);
      setCharges((list) => [charge, ...list]);
      setFeedback({ type: "success", message: "Cobrança do mês criada (simulação). Use \"Simular pagamento\" para confirmar." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível criar a cobrança do mês." });
    } finally {
      setSubBusyId(null);
    }
  }

  async function simulateCharge(chargeId: string) {
    setSubBusyId(chargeId);
    try {
      await creatorService.simulateCharge(chargeId);
      loadCharges();
      loadSubscriptions();
      const me = await creatorService.me();
      setUser(me);
      loadSupports();
      setFeedback({ type: "success", message: "Pagamento simulado: o apoio foi confirmado como receita confirmada (mock)." });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível simular o pagamento." });
    } finally {
      setSubBusyId(null);
    }
  }

  return {
    ...state,
    user,
    loading,
    saving,
    feedback,
    copied,
    pageUrl,
    slugCheck,
    preview: formToPreview(form),
    supports,
    decidingId,
    decideSupport,
    thankSupport,
    toggleSupportVisibility,
    goals,
    goalBusyId,
    createGoal,
    updateGoal,
    deleteGoal,
    analytics,
    analyticsDays,
    analyticsLoading,
    exportingCsv,
    loadAnalytics,
    exportAnalytics,
    plan,
    planBusy,
    tiers,
    subscriptions,
    charges,
    subBusyId,
    gamification,
    thankSettings,
    thankBusy,
    saveThankSettings,
    exclusiveContents,
    contentBusyId,
    createExclusiveContent,
    deleteExclusiveContent,
    attachExclusiveContent,
    campaigns,
    campaignBusyId,
    createCampaign,
    deleteCampaign,
    webhooks,
    webhookBusyId,
    createWebhook,
    toggleWebhook,
    deleteWebhook,
    groups,
    groupBusyId,
    createGroup,
    inviteToGroup,
    acceptGroupInvite,
    leaveGroup,
    deleteGroup,
    changePlan,
    changePspMode,
    createTier,
    updateTier,
    deleteTier,
    cancelSubscription,
    pauseSubscription,
    resumeSubscription,
    createCharge,
    simulateCharge,
    setSlug: (value: string) => setField("slug", slugify(value)),
    save,
    copyLink,
    logout,
  };
}
