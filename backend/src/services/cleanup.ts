import fs from "node:fs";
import path from "node:path";
import { prisma } from "../database/prisma";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { RefreshTokenModel } from "../models/RefreshTokenModel";
import { VerificationTokenModel } from "../models/VerificationTokenModel";
import { EventDedupeModel } from "../models/EventDedupeModel";

/**
 * Limpeza periódica (Fase 0): tokens expirados, chaves de dedupe velhas e
 * arquivos de upload órfãos (não referenciados por nenhum avatar).
 * Roda 1x/hora no servidor; em teste é chamada diretamente pelos testes.
 */
export async function cleanupOrphanUploads(): Promise<number> {
  const dir = path.resolve(env.uploadDir);
  let files: string[];
  try {
    files = await fs.promises.readdir(dir);
  } catch {
    return 0;
  }
  const users = await prisma.user.findMany({ where: { avatarUrl: { not: null } }, select: { avatarUrl: true } });
  const referenced = new Set(
    users.map((u) => (u.avatarUrl?.startsWith("/uploads/") ? path.basename(u.avatarUrl) : "")),
  );
  const now = Date.now();
  let removed = 0;
  for (const file of files) {
    if (file === ".gitkeep" || referenced.has(file)) continue;
    const full = path.join(dir, file);
    const stat = await fs.promises.stat(full).catch(() => null);
    // Margem de 1h: um upload recém-feito pode ainda não estar salvo no perfil.
    if (stat && now - stat.mtimeMs > 60 * 60 * 1000) {
      await fs.promises.rm(full, { force: true });
      removed++;
    }
  }
  return removed;
}

export async function runCleanup() {
  const [refresh, verification, dedupe] = await Promise.all([
    RefreshTokenModel.prune(),
    VerificationTokenModel.prune(),
    EventDedupeModel.prune(),
  ]);
  const orphans = await cleanupOrphanUploads();
  logger.info("limpeza periódica", {
    refreshTokensRemovidos: refresh.count,
    verificationTokensRemovidos: verification.count,
    dedupeRemovidos: dedupe.count,
    uploadsOrfaosRemovidos: orphans,
  });
}

export function startCleanupJob() {
  const ONE_HOUR = 60 * 60 * 1000;
  const timer = setInterval(() => {
    runCleanup().catch((err) => logger.error("falha na limpeza periódica", err));
  }, ONE_HOUR);
  timer.unref();
}
