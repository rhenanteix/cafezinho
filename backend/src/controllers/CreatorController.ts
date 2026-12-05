import type { Request, Response } from "express";
import { UserModel } from "../models/UserModel";
import { PaymentLinkModel } from "../models/PaymentLinkModel";
import { EventDedupeModel } from "../models/EventDedupeModel";
import { EventModel } from "../models/EventModel";
import { CreatorView } from "../views/CreatorView";
import { AppError } from "../utils/AppError";
import { parseAttribution } from "../utils/attribution";
import { visitorFingerprint } from "../utils/crypto";
import { slugSchema } from "../validators/creatorValidators";

export const CreatorController = {
  /** Lista pública de criadores (só slug + atualização): alimenta o sitemap. */
  async listCreators(_req: Request, res: Response) {
    const users = await UserModel.listPublicSlugs();
    res.json(users);
  },

  async show(req: Request<{ slug: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    if (!user) throw new AppError("Página não encontrada", 404);
    // Anti-inflação: conta a visita só 1x por visitante por dia.
    // Pré-via do painel (?preview=1) nunca conta.
    if (req.query.preview !== "1") {
      const first = await EventDedupeModel.tryRecord(visitorFingerprint(`view:${user.id}`, req));
      if (first) await EventModel.record({ type: "view", creatorId: user.id, attribution: parseAttribution(req) });
    }
    res.json(CreatorView.public(user));
  },

  async registerClick(req: Request<{ slug: string; linkId: string }>, res: Response) {
    const user = await UserModel.findBySlug(req.params.slug.toLowerCase());
    const link = user && (await PaymentLinkModel.findForUser(req.params.linkId, user.id));
    if (!link) throw new AppError("Link não encontrado", 404);
    const first = await EventDedupeModel.tryRecord(visitorFingerprint(`click:${link.id}`, req));
    if (first) await EventModel.record({ type: "click", creatorId: user.id, paymentLinkId: link.id, attribution: parseAttribution(req) });
    res.json({ url: link.url });
  },

  async slugAvailability(req: Request<{ slug: string }>, res: Response) {
    const parsed = slugSchema.safeParse(req.params.slug);
    if (!parsed.success) {
      return res.json({ slug: req.params.slug, available: false, reason: parsed.error.issues[0].message });
    }
    const taken = await UserModel.isSlugTaken(parsed.data, req.query.ignore as string | undefined);
    res.json({ slug: parsed.data, available: !taken, reason: taken ? "Este endereço já está em uso" : undefined });
  },
};
