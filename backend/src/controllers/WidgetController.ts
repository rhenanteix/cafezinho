import type { Request, Response } from "express";
import QRCode from "qrcode";
import { UserModel } from "../models/UserModel";
import { GoalModel } from "../models/GoalModel";
import { WidgetConfigModel, type WidgetConfigData } from "../models/WidgetConfigModel";
import { WidgetConfigView } from "../views/CreatorView";
import { AppError } from "../utils/AppError";
import { requirePro } from "../services/plan";
import { WIDGET_SCRIPT } from "../widget/widgetScript";
import { PIX_AMOUNTS_CENTS } from "../utils/pix";
import type { WidgetConfigInput } from "../validators/creatorValidators";

export const WidgetController = {
  /** Config do criador (painel): cria com os padrões quando não existe. */
  async getMine(req: Request, res: Response) {
    const config = await WidgetConfigModel.getOrCreate(req.userId!);
    res.json(WidgetConfigView.private(config));
  },

  /** Salva a config do criador (validação Zod no middleware de rota). */
  async updateMine(req: Request, res: Response) {
    const input = req.body as WidgetConfigInput;
    // Gate do plano (Fase 5 — §5.3): o widget insistente é Pro. Editar a
    // config sem ativar continua livre; ligar exige Pro.
    if (input.enabled === true) {
      const user = await UserModel.findById(req.userId!);
      if (!user) throw new AppError("Conta não encontrada", 404);
      requirePro(user.plan, "widget insistente no seu site");
    }
    const config = await WidgetConfigModel.update(req.userId!, input as Partial<WidgetConfigData>);
    res.json(WidgetConfigView.private(config));
  },

  /**
   * Config pública do widget: o que o script embutido precisa para pedir
   * o café no site do criador. Quando o widget está desligado, sem config
   * ou sem Pix, devolve `{ enabled: false }` (200, não 404) para o script
   * falhar em silêncio no site alheio. Nunca expõe e-mail nem segredo.
   */
  async getPublicConfig(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    const config = await WidgetConfigModel.findByUserId(user.id);
    const disabled = { slug: user.slug, enabled: false };
    // Gate do plano (Fase 5 — §5.3): o widget é Pro. Quem fez downgrade
    // mantém a config salva, mas o script não aparece até um novo upgrade.
    if (user.plan !== "pro") return res.json(disabled);
    if (!config || !config.enabled) return res.json(disabled);
    if (!user.pixKey || !user.pixKeyType || !user.pixName || !user.pixCity) return res.json(disabled);
    const goals = await GoalModel.listPublic(user.id);
    const goal = goals.find((g) => g.status === "active") ?? null;
    res.json({
      slug: user.slug,
      enabled: true,
      name: user.name,
      pix: { key: user.pixKey, keyType: user.pixKeyType, name: user.pixName, city: user.pixCity },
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
      amountsCents: [...PIX_AMOUNTS_CENTS],
      goal: goal ? { title: goal.title, targetCents: goal.targetCents, raisedCents: goal.raisedCents, percent: goal.percent } : null,
    });
  },

  /** O script embutível: JavaScript puro, sem dependências. */
  serveScript(_req: Request, res: Response) {
    res.type("application/javascript").set("Cache-Control", "public, max-age=300").send(WIDGET_SCRIPT);
  },

  /** QR Code do BR Code como SVG (o widget pede por valor escolhido). */
  async qr(req: Request, res: Response) {
    const payload = typeof req.query.payload === "string" ? req.query.payload : "";
    if (!payload || payload.length > 250) throw new AppError("Payload inválido", 400);
    const svg = await QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    res.type("image/svg+xml").set("Cache-Control", "public, max-age=3600").send(svg);
  },
};
