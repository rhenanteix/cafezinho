import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { UserModel } from "../models/UserModel";
import { RefreshTokenModel, REFRESH_COOKIE } from "../models/RefreshTokenModel";
import { VerificationTokenModel } from "../models/VerificationTokenModel";
import { CreatorView } from "../views/CreatorView";
import { AppError } from "../utils/AppError";
import { signToken } from "../utils/token";
import { clearRefreshCookie, setRefreshCookie } from "../utils/cookies";
import { env } from "../config/env";
import { mailer, passwordResetLink, verificationEmailLink } from "../services/mailer";
import { getCreatorStats } from "../services/creatorStats";
import { normalizePixFields } from "../validators/creatorValidators";
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  RegisterInput,
  ResetPasswordInput,
} from "../validators/creatorValidators";

async function issueSession(res: Response, user: NonNullable<Awaited<ReturnType<typeof UserModel.findById>>>) {
  const issued = await RefreshTokenModel.issue(user.id);
  setRefreshCookie(res, issued);
  return CreatorView.session(user, signToken(user.id), await getCreatorStats(user.id));
}

async function sendVerificationEmail(user: { id: string; email: string; name: string }) {
  const { raw } = await VerificationTokenModel.issue(user.id, "email_verification");
  await mailer.send({
    to: user.email,
    subject: "Confirme seu e-mail no Cafezinho",
    text: `Olá, ${user.name}! Confirme seu e-mail clicando no link: ${verificationEmailLink(raw)} (válido por ${env.emailVerificationExpiresHours}h).`,
  });
}

export const AuthController = {
  async register(req: Request, res: Response) {
    const { password, socials, paymentLinks, acceptedTerms: _terms, pixKey, pixKeyType, pixName, pixCity, ...data } = req.body as RegisterInput;

    if (await UserModel.findByEmail(data.email)) {
      throw new AppError("Este e-mail já está cadastrado", 409, { email: "E-mail já cadastrado" });
    }
    if (await UserModel.isSlugTaken(data.slug)) {
      throw new AppError("Este endereço já está em uso", 409, { slug: "Endereço já está em uso" });
    }

    const pix = normalizePixFields({ pixKey, pixKeyType, pixName, pixCity });
    const user = await UserModel.create(
      { ...data, ...socials, ...pix, passwordHash: await bcrypt.hash(password, 10), termsVersion: env.termsVersion },
      paymentLinks,
    );
    await sendVerificationEmail(user);
    res.status(201).json(await issueSession(res, user));
  },

  async login(req: Request, res: Response) {
    const { email, password } = req.body as { email: string; password: string };
    const user = await UserModel.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError("E-mail ou senha incorretos", 401);
    }
    const full = await UserModel.findById(user.id);
    res.json(await issueSession(res, full!));
  },

  /** Troca o refresh token (cookie HttpOnly) por um access token novo (15 min). Rotaciona o refresh. */
  async refresh(req: Request, res: Response) {
    const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!raw) throw new AppError("Sessão expirada, faça login novamente", 401);
    const rotated = await RefreshTokenModel.rotate(raw);
    if (!rotated) {
      clearRefreshCookie(res);
      throw new AppError("Sessão expirada, faça login novamente", 401);
    }
    setRefreshCookie(res, rotated.issued);
    res.json({ token: signToken(rotated.userId) });
  },

  async logout(req: Request, res: Response) {
    const raw = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (raw) await RefreshTokenModel.revoke(raw);
    clearRefreshCookie(res);
    res.json({ ok: true });
  },

  async verifyEmail(req: Request, res: Response) {
    const { token } = req.body as { token: string };
    const userId = await VerificationTokenModel.consume(token, "email_verification");
    if (!userId) throw new AppError("Link inválido ou expirado", 400);
    await UserModel.update(userId, { emailVerifiedAt: new Date() });
    res.json({ ok: true });
  },

  async resendVerification(req: Request, res: Response) {
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    if (user.emailVerifiedAt) return res.json({ ok: true, alreadyVerified: true });
    await sendVerificationEmail(user);
    res.json({ ok: true });
  },

  async forgotPassword(req: Request, res: Response) {
    const { email } = req.body as ForgotPasswordInput;
    // Resposta idêntica existindo a conta ou não — não revelar se o e-mail está cadastrado.
    const user = await UserModel.findByEmail(email);
    if (user) {
      const { raw } = await VerificationTokenModel.issue(user.id, "password_reset");
      await mailer.send({
        to: user.email,
        subject: "Recuperação de senha — Cafezinho",
        text: `Olá, ${user.name}! Para criar uma nova senha, use o link: ${passwordResetLink(raw)} (válido por ${env.passwordResetExpiresMinutes} minutos). Se não foi você, ignore este e-mail.`,
      });
    }
    res.json({ message: "Se o e-mail estiver cadastrado, você receberá o link de recuperação." });
  },

  async resetPassword(req: Request, res: Response) {
    const { token, password } = req.body as ResetPasswordInput;
    const userId = await VerificationTokenModel.consume(token, "password_reset");
    if (!userId) throw new AppError("Link inválido ou expirado", 400);
    await UserModel.update(userId, {
      passwordHash: await bcrypt.hash(password, 10),
      passwordChangedAt: new Date(),
    });
    await RefreshTokenModel.revokeAllForUser(userId);
    res.json({ ok: true });
  },

  async changePassword(req: Request, res: Response) {
    const { currentPassword, password } = req.body as ChangePasswordInput;
    const user = await UserModel.findById(req.userId!);
    if (!user) throw new AppError("Conta não encontrada", 404);
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new AppError("Senha atual incorreta", 401);
    }
    await UserModel.update(req.userId!, {
      passwordHash: await bcrypt.hash(password, 10),
      passwordChangedAt: new Date(),
    });
    // Todas as sessões são invalidadas: é preciso entrar de novo.
    await RefreshTokenModel.revokeAllForUser(req.userId!);
    clearRefreshCookie(res);
    res.json({ ok: true });
  },
};
