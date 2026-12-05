import { Prisma } from "@prisma/client";
import { prisma } from "../database/prisma";

/**
 * Dedupe anti-inflação de visitas/cliques.
 * `tryRecord` devolve true só na primeira vez que a chave aparece —
 * repetições do mesmo visitante no mesmo dia não contam de novo.
 */
export const EventDedupeModel = {
  async tryRecord(key: string): Promise<boolean> {
    try {
      await prisma.eventDedupe.create({ data: { key } });
      return true;
    } catch (err) {
      // Violação de unique = chave já registrada → evento duplicado.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return false;
      throw err;
    }
  },

  /** Remove chaves com mais de 2 dias (o dedupe é por dia; nada a preservar). */
  async prune() {
    const cutoff = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    return prisma.eventDedupe.deleteMany({ where: { createdAt: { lt: cutoff } } });
  },
};
