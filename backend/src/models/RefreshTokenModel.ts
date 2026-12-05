import { prisma } from "../database/prisma";
import { randomToken, sha256 } from "../utils/crypto";
import { env } from "../config/env";

export const REFRESH_COOKIE = "cafezinho.refresh";

export interface IssuedRefreshToken {
  /** Valor cru — só deve ir para o cookie HttpOnly, nunca para o banco ou log. */
  raw: string;
  expiresAt: Date;
}

export const RefreshTokenModel = {
  async issue(userId: string): Promise<IssuedRefreshToken> {
    const raw = randomToken();
    const expiresAt = new Date(Date.now() + env.refreshTokenExpiresDays * 24 * 60 * 60 * 1000);
    await prisma.refreshToken.create({ data: { userId, tokenHash: sha256(raw), expiresAt } });
    return { raw, expiresAt };
  },

  findValid(tokenHash: string) {
    return prisma.refreshToken.findFirst({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: new Date() } },
    });
  },

  /** Rotação: revoga o token antigo e emite um novo. Devolve null se inválido. */
  async rotate(oldRaw: string): Promise<{ userId: string; issued: IssuedRefreshToken } | null> {
    const old = await RefreshTokenModel.findValid(sha256(oldRaw));
    if (!old) return null;
    const issued = await RefreshTokenModel.issue(old.userId);
    await prisma.refreshToken.update({ where: { id: old.id }, data: { revokedAt: new Date() } });
    return { userId: old.userId, issued };
  },

  async revoke(raw: string) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(raw), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeAllForUser(userId: string) {
    await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  },

  /** Limpeza de tokens expirados/revogados há mais de 7 dias. */
  async prune() {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return prisma.refreshToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }] },
    });
  },
};
