import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { UserModel } from "../models/UserModel";
import { RefreshTokenModel } from "../models/RefreshTokenModel";
import { SupportModel } from "../models/SupportModel";
import { GoalModel } from "../models/GoalModel";
import { CreatorView, GoalView, SupportView } from "../views/CreatorView";
import { AppError } from "../utils/AppError";
import { clearRefreshCookie } from "../utils/cookies";
import { deleteLocalUpload } from "../middlewares/upload";
import { getCreatorStats } from "../services/creatorStats";
import { requirePro } from "../services/plan";
import { normalizePixFields, type UpdateProfileInput } from "../validators/creatorValidators";

export const ProfileController = {
  async show(req: Request, res: Response) {
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    res.json(CreatorView.private(user, await getCreatorStats(user.id)));
  },

  async update(req: Request, res: Response) {
    const { socials, paymentLinks, pixKey, pixKeyType, pixName, pixCity, pixVerified, ...data } = req.body as UpdateProfileInput;
    if (data.slug && (await UserModel.isSlugTaken(data.slug, req.userId))) {
      throw new AppError("Este endereço já está em uso", 409, { slug: "Endereço já está em uso" });
    }
    const pix = normalizePixFields({ pixKey, pixKeyType, pixName, pixCity });
    const previous = await UserModel.findById(req.userId!);
    // Gates do plano (Fase 5 — §5.3): temas, capa, layout alternativo,
    // café do dia e resumo semanal são Pro. Voltar ao padrão (tema "uva",
    // layout "card", sem capa/café do dia, resumo desligado) é livre.
    const plan = previous?.plan ?? "free";
    if (data.theme !== undefined && data.theme !== "uva") requirePro(plan, "temas personalizados");
    if (data.coverUrl) requirePro(plan, "capa personalizada");
    if (data.layout !== undefined && data.layout !== "card") requirePro(plan, "layout alternativo da página");
    if (data.coffeeOfDayCents !== undefined && data.coffeeOfDayCents !== null) requirePro(plan, "café do dia em destaque");
    if (data.weeklySummary === true) requirePro(plan, "resumo semanal por e-mail");
    // Selo "verificado" (Fase 3 — P1-6): só vale com Pix configurado
    // (o atual, ou o que está sendo salvo agora). Sem Pix, não há o que
    // verificar; apagar o Pix apaga o selo junto.
    const effectivePixKey = pix.pixKey !== undefined ? pix.pixKey : previous?.pixKey;
    let verified = previous?.pixVerified ?? false;
    if (pixVerified !== undefined) {
      if (pixVerified && !effectivePixKey) {
        throw new AppError("Configure sua chave Pix antes de marcar o selo", 422, {
          pixVerified: "Configure sua chave Pix antes de marcar que já testou o Pix",
        });
      }
      verified = pixVerified;
    }
    if (pix.pixKey === null) verified = false;
    const user = await UserModel.update(req.userId!, { ...data, ...socials, ...pix, pixVerified: verified }, paymentLinks);
    // Troca de avatar: apaga o arquivo antigo para não virar órfão no disco.
    if (previous?.avatarUrl && previous.avatarUrl !== user.avatarUrl) {
      await deleteLocalUpload(previous.avatarUrl);
    }
    // Troca de capa: idem (a capa usa o mesmo upload autenticado).
    if (previous?.coverUrl && previous.coverUrl !== user.coverUrl) {
      await deleteLocalUpload(previous.coverUrl);
    }
    res.json(CreatorView.private(user, await getCreatorStats(user.id)));
  },

  /** LGPD — exportação de dados: tudo que a plataforma guarda sobre a conta, sem segredos. */
  async exportData(req: Request, res: Response) {
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    const [stats, supports, goals] = await Promise.all([
      getCreatorStats(user.id),
      SupportModel.listForCreator(user.id),
      GoalModel.listForCreator(user.id),
    ]);
    res.setHeader("Content-Disposition", 'attachment; filename="cafezinho-meus-dados.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      account: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerifiedAt !== null,
        slug: user.slug,
        area: user.area,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        heardFrom: user.heardFrom,
        termsVersion: user.termsVersion,
        plan: user.plan,
        proSince: user.proSince,
        pspMode: user.pspMode,
        weeklySummary: user.weeklySummary,
        theme: user.theme,
        coverUrl: user.coverUrl,
        layout: user.layout,
        coffeeOfDayCents: user.coffeeOfDayCents,
        pixVerified: user.pixVerified,
        category: user.category,
        discoverable: user.discoverable,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      socials: {
        instagram: user.instagram,
        youtube: user.youtube,
        tiktok: user.tiktok,
        linkedin: user.linkedin,
        x: user.x,
        facebook: user.facebook,
        discord: user.discord,
        spotify: user.spotify,
        website: user.website,
      },
      pix: user.pixKey
        ? { key: user.pixKey, keyType: user.pixKeyType, name: user.pixName, city: user.pixCity, showSupports: user.showSupports }
        : null,
      paymentLinks: user.paymentLinks.map((link) => ({
        label: link.label,
        url: link.url,
        amountCents: link.amountCents,
        clicks: stats.linkClicks[link.id] ?? 0,
        createdAt: link.createdAt,
      })),
      supports: supports.map((support) => SupportView.private(support)),
      goals: goals.map((goal) => GoalView.public(goal)),
      stats: { views: stats.views, clicks: stats.clicks, supports: stats.supports },
    });
  },

  /** LGPD — exclusão de conta: pede a senha, anonimiza e revoga as sessões. */
  async deleteAccount(req: Request, res: Response) {
    const { password } = req.body as { password?: string };
    if (!password) throw new AppError("Informe sua senha para excluir a conta", 400);
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError("Senha incorreta", 401);
    }
    await RefreshTokenModel.revokeAllForUser(req.userId!);
    await UserModel.softDelete(req.userId!);
    clearRefreshCookie(res);
    res.json({ ok: true });
  },
};
