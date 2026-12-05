import { Router } from "express";
import { AuthController } from "../controllers/AuthController";
import { AnalyticsController } from "../controllers/AnalyticsController";
import { ProfileController } from "../controllers/ProfileController";
import { CampaignController } from "../controllers/CampaignController";
import { CreatorController } from "../controllers/CreatorController";
import { CreatorWebhookController } from "../controllers/CreatorWebhookController";
import { GroupController } from "../controllers/GroupController";
import { OverlayController } from "../controllers/OverlayController";
import { SupportController } from "../controllers/SupportController";
import { GoalController } from "../controllers/GoalController";
import { ExploreController } from "../controllers/ExploreController";
import { ExclusiveContentController } from "../controllers/ExclusiveContentController";
import { GamificationController } from "../controllers/GamificationController";
import { UploadController } from "../controllers/UploadController";
import { WidgetController } from "../controllers/WidgetController";
import { PlanController } from "../controllers/PlanController";
import { PspController, WebhookController } from "../controllers/PspController";
import { TierController } from "../controllers/TierController";
import { SubscriptionController } from "../controllers/SubscriptionController";
import { ThankSettingsController } from "../controllers/ThankSettingsController";
import { ensureAuth } from "../middlewares/auth";
import { widgetCors } from "../middlewares/widgetCors";
import { validateBody } from "../middlewares/validate";
import { imageUpload } from "../middlewares/upload";
import { authLimiter, loginLimiter, publicLimiter, uploadLimiter } from "../middlewares/rateLimit";
import { prisma } from "../database/prisma";
import {
  changePasswordSchema,
  createSupportSchema,
  decideSupportSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
  createGoalSchema,
  updateGoalSchema,
  thankSupportSchema,
  setSupportVisibilitySchema,
  widgetConfigSchema,
  planChangeSchema,
  pspModeSchema,
  thankSettingsSchema,
  createTierSchema,
  updateTierSchema,
  subscribeSchema,
  createPspChargeSchema,
  createExclusiveContentSchema,
  updateExclusiveContentSchema,
  attachContentSchema,
  createCampaignSchema,
  updateCampaignSchema,
  createWebhookSchema,
  updateWebhookSchema,
  createGroupSchema,
  inviteGroupSchema,
} from "../validators/creatorValidators";

export const routes = Router();

// Health check real: só responde "ok" se o banco responder.
routes.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: "ok" });
  } catch {
    res.status(503).json({ status: "degraded", db: "error" });
  }
});

routes.post("/auth/register", authLimiter, validateBody(registerSchema), AuthController.register);
routes.post("/auth/login", loginLimiter, validateBody(loginSchema), AuthController.login);
routes.post("/auth/refresh", AuthController.refresh);
routes.post("/auth/logout", AuthController.logout);
routes.post("/auth/verify-email", authLimiter, validateBody(verifyEmailSchema), AuthController.verifyEmail);
routes.post("/auth/resend-verification", ensureAuth, AuthController.resendVerification);
routes.post("/auth/forgot-password", authLimiter, validateBody(forgotPasswordSchema), AuthController.forgotPassword);
routes.post("/auth/reset-password", authLimiter, validateBody(resetPasswordSchema), AuthController.resetPassword);
routes.post("/auth/change-password", ensureAuth, validateBody(changePasswordSchema), AuthController.changePassword);

routes.get("/me", ensureAuth, ProfileController.show);
routes.put("/me", ensureAuth, validateBody(updateProfileSchema), ProfileController.update);
routes.get("/me/export", ensureAuth, ProfileController.exportData);
routes.delete("/me", ensureAuth, ProfileController.deleteAccount);

// Plano da plataforma (Fase 5 — §5.3): upgrade/downgrade MOCK (sem
// cobrança real) e modo de recebimento (Pix direto ou PSP simulado).
routes.get("/me/plan", ensureAuth, PlanController.show);
routes.post("/me/plan", ensureAuth, validateBody(planChangeSchema), PlanController.change);
routes.post("/me/psp-mode", ensureAuth, validateBody(pspModeSchema), PlanController.setPspMode);

// Analytics (Fase 3 — P1-4): série, conversão e origem, agregados de Event.
routes.get("/me/analytics", ensureAuth, AnalyticsController.show);
routes.get("/me/analytics/export", ensureAuth, AnalyticsController.exportCsv);

// Apoios (Fase 1 — P0-2): "já paguei" é público e sem conta; o feed do
// criador e a confirmação exigem auth.
routes.get("/me/supports", ensureAuth, SupportController.listMine);

// Equipes / coletivos (Fase 6 — P2-7): criar grupo, convidar por slug,
// aceitar o convite, sair e a página pública do grupo.
routes.get("/me/groups", ensureAuth, GroupController.listMine);
routes.post("/me/groups", ensureAuth, validateBody(createGroupSchema), GroupController.create);
routes.get("/me/groups/:id", ensureAuth, GroupController.showMine);
routes.post("/me/groups/:id/invite", ensureAuth, validateBody(inviteGroupSchema), GroupController.invite);
routes.post("/me/groups/:id/accept", ensureAuth, GroupController.accept);
routes.post("/me/groups/:id/leave", ensureAuth, GroupController.leave);
routes.delete("/me/groups/:id", ensureAuth, GroupController.remove);
routes.get("/groups", publicLimiter, GroupController.listPublic);
routes.get("/groups/:slug", publicLimiter, GroupController.showPublic);

// Integrações (Fase 6 — P2-5): webhook do criador (POST JSON assinado
// HMAC) + alerta para OBS/Streamlabs (HTML simples ou JSON).
routes.get("/me/webhooks", ensureAuth, CreatorWebhookController.listMine);
routes.post("/me/webhooks", ensureAuth, validateBody(createWebhookSchema), CreatorWebhookController.create);
routes.patch("/me/webhooks/:id", ensureAuth, validateBody(updateWebhookSchema), CreatorWebhookController.update);
routes.delete("/me/webhooks/:id", ensureAuth, CreatorWebhookController.remove);
routes.get("/creators/:slug/overlay", publicLimiter, widgetCors, OverlayController.show);

// Campanhas (Fase 6 — P2-4): CRUD do criador + página pública com
// progresso, contagem regressiva e resultado.
routes.get("/me/campaigns", ensureAuth, CampaignController.listMine);
routes.post("/me/campaigns", ensureAuth, validateBody(createCampaignSchema), CampaignController.create);
routes.patch("/me/campaigns/:id", ensureAuth, validateBody(updateCampaignSchema), CampaignController.update);
routes.delete("/me/campaigns/:id", ensureAuth, CampaignController.remove);
routes.get("/creators/:slug/campaigns", publicLimiter, CampaignController.listPublic);
routes.get("/campaigns/:id", publicLimiter, CampaignController.showPublic);

// Conteúdo exclusivo (Fase 6 — P2-3, Pro): CRUD do criador + vínculo a
// um apoio confirmado + resgate público por token (sem login).
routes.get("/me/exclusive-content", ensureAuth, ExclusiveContentController.listMine);
routes.post("/me/exclusive-content", ensureAuth, validateBody(createExclusiveContentSchema), ExclusiveContentController.create);
routes.patch("/me/exclusive-content/:id", ensureAuth, validateBody(updateExclusiveContentSchema), ExclusiveContentController.update);
routes.delete("/me/exclusive-content/:id", ensureAuth, ExclusiveContentController.remove);
routes.post("/me/exclusive-content/:id/attach", ensureAuth, validateBody(attachContentSchema), ExclusiveContentController.attach);
routes.get("/content/:token", publicLimiter, ExclusiveContentController.redeem);

// Gamificação (Fase 6 — P2-1): ranking público só com consentimento;
// no painel, o ranking completo do criador.
routes.get("/me/gamification", ensureAuth, GamificationController.rankingMine);
routes.get("/creators/:slug/ranking", publicLimiter, GamificationController.rankingPublic);
routes.patch("/me/supports/:id", ensureAuth, validateBody(decideSupportSchema), SupportController.decide);
routes.post("/me/supports/:id/thank", ensureAuth, validateBody(thankSupportSchema), SupportController.thank);
routes.patch("/me/supports/:id/visibility", ensureAuth, validateBody(setSupportVisibilitySchema), SupportController.setVisibility);

// Agradecimento automático (Fase 6 — P2-2): mensagem configurável do
// criador + cartão de agradecimento compartilhável (SVG público).
routes.get("/me/thank-settings", ensureAuth, ThankSettingsController.show);
routes.put("/me/thank-settings", ensureAuth, validateBody(thankSettingsSchema), ThankSettingsController.update);
routes.get("/creators/:slug/supports/:id/thank-card", publicLimiter, SupportController.thankCard);

// Metas (Fase 2 — P0-3): CRUD do criador + lista pública com progresso.
routes.get("/me/goals", ensureAuth, GoalController.listMine);
routes.post("/me/goals", ensureAuth, validateBody(createGoalSchema), GoalController.create);
routes.patch("/me/goals/:id", ensureAuth, validateBody(updateGoalSchema), GoalController.update);
routes.delete("/me/goals/:id", ensureAuth, GoalController.remove);

// PSP (Fase 5 — P1-3, MOCK): cobranças simuladas do mês da assinatura +
// webhook que confirma o pagamento. O webhook é público (o PSP chama de
// fora) e se autentica pela assinatura HMAC do corpo cru — ver app.ts.
routes.get("/me/psp/charges", ensureAuth, PspController.listCharges);
routes.post("/me/psp/charges", ensureAuth, validateBody(createPspChargeSchema), PspController.createSupportCharge);
routes.post("/me/subscriptions/:id/charge", ensureAuth, PspController.createSubscriptionCharge);
routes.post("/me/psp/charges/:id/simulate", ensureAuth, PspController.simulatePayment);
routes.post("/webhooks/psp", WebhookController.handlePsp);

// Recorrência — "café todo mês" (Fase 5 — P1-2): tiers do criador
// (Pro, até 3 ativos) + assinatura pública do apoiador (sem conta) +
// cancelamento em 1 clique (link com token ou painel do criador).
routes.get("/creators/:slug/tiers", publicLimiter, TierController.listPublic);
routes.post("/creators/:slug/subscriptions", publicLimiter, validateBody(subscribeSchema), SubscriptionController.create);
routes.post("/subscriptions/:token/cancel", publicLimiter, SubscriptionController.cancelByToken);
routes.get("/me/tiers", ensureAuth, TierController.listMine);
routes.post("/me/tiers", ensureAuth, validateBody(createTierSchema), TierController.create);
routes.patch("/me/tiers/:id", ensureAuth, validateBody(updateTierSchema), TierController.update);
routes.delete("/me/tiers/:id", ensureAuth, TierController.remove);
routes.get("/me/subscriptions", ensureAuth, SubscriptionController.listMine);
routes.post("/me/subscriptions/:id/cancel", ensureAuth, SubscriptionController.cancelMine);
routes.post("/me/subscriptions/:id/pause", ensureAuth, SubscriptionController.pauseMine);
routes.post("/me/subscriptions/:id/resume", ensureAuth, SubscriptionController.resumeMine);

// Widget insistente (Fase 4 — P1-1): config do criador (auth) + script e
// config pública (qualquer site que embutiu o widget — CORS aberto).
routes.get("/me/widget", ensureAuth, WidgetController.getMine);
routes.put("/me/widget", ensureAuth, validateBody(widgetConfigSchema), WidgetController.updateMine);
routes.get("/widget.js", publicLimiter, widgetCors, WidgetController.serveScript);
routes.get("/widget/qr", publicLimiter, widgetCors, WidgetController.qr);
routes.get("/widget/:slug/config", publicLimiter, widgetCors, WidgetController.getPublicConfig);
routes.post("/widget/:slug/supports", publicLimiter, widgetCors, validateBody(createSupportSchema), SupportController.create);

// Upload autenticado (Fase 0 — S4): antes qualquer pessoa subia arquivos.
routes.post("/uploads", ensureAuth, uploadLimiter, imageUpload.single("file"), UploadController.store);

routes.get("/slugs/:slug/availability", publicLimiter, CreatorController.slugAvailability);
routes.get("/creators", publicLimiter, CreatorController.listCreators);
// Explorar (Fase 4 — P1-5): antes de /creators/:slug, senão "explore"
// seria lido como slug de criador.
routes.get("/creators/explore", publicLimiter, ExploreController.list);
routes.get("/creators/:slug", publicLimiter, CreatorController.show);
routes.get("/creators/:slug/goals", publicLimiter, GoalController.listPublic);
routes.post("/creators/:slug/links/:linkId/click", publicLimiter, CreatorController.registerClick);
routes.post("/creators/:slug/supports", publicLimiter, validateBody(createSupportSchema), SupportController.create);
routes.get("/creators/:slug/supports", publicLimiter, SupportController.listPublic);
