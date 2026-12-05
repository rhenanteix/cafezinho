import { prisma } from "../database/prisma";
import { randomToken, sha256 } from "../utils/crypto";
import { env } from "../config/env";

export type VerificationPurpose = "email_verification" | "password_reset";

export interface IssuedVerificationToken {
  /** Valor cru — só viaja no link enviado por e-mail, nunca é guardado. */
  raw: string;
  expiresAt: Date;
}

function expiresAtFor(purpose: VerificationPurpose): Date {
  const ms =
    purpose === "email_verification"
      ? env.emailVerificationExpiresHours * 60 * 60 * 1000
      : env.passwordResetExpiresMinutes * 60 * 1000;
  return new Date(Date.now() + ms);
}

export const VerificationTokenModel = {
  /** Emite um token novo e invalida os anteriores do mesmo propósito. */
  async issue(userId: string, purpose: VerificationPurpose): Promise<IssuedVerificationToken> {
    const raw = randomToken();
    const expiresAt = expiresAtFor(purpose);
    await prisma.$transaction([
      prisma.verificationToken.updateMany({
        where: { userId, purpose, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.verificationToken.create({ data: { userId, purpose, tokenHash: sha256(raw), expiresAt } }),
    ]);
    return { raw, expiresAt };
  },

  /** Consome o token (uso único): devolve o userId ou null se inválido/expirado. */
  async consume(raw: string, purpose: VerificationPurpose): Promise<string | null> {
    const token = await prisma.verificationToken.findFirst({
      where: { tokenHash: sha256(raw), purpose, usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!token) return null;
    await prisma.verificationToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
    return token.userId;
  },

  async prune() {
    return prisma.verificationToken.deleteMany({
      where: { OR: [{ usedAt: { not: null } }, { expiresAt: { lt: new Date() } }] },
    });
  },
};
