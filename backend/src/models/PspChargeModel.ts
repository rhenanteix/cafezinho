import { Prisma } from "@prisma/client";
import { prisma } from "../database/prisma";

export type PspChargeStatus = "created" | "paid" | "failed";

const withRelations = { subscription: { include: { supporter: true } }, support: true } satisfies Prisma.PspChargeInclude;

export type PspChargeWithRelations = Prisma.PspChargeGetPayload<{ include: typeof withRelations }>;

export interface CreatePspChargeInput {
  creatorId: string;
  externalId: string;
  amountCents: number;
  kind: "subscription" | "support";
  subscriptionId?: string | null;
  supportId?: string | null;
  description?: string | null;
}

/** Cobranças do PSP (Fase 5 — P1-3). Só existem cobranças MOCK (externalId "mock_..."). */
export const PspChargeModel = {
  create(input: CreatePspChargeInput) {
    return prisma.pspCharge.create({
      data: {
        creatorId: input.creatorId,
        externalId: input.externalId,
        amountCents: input.amountCents,
        status: "created",
        kind: input.kind,
        subscriptionId: input.subscriptionId ?? null,
        supportId: input.supportId ?? null,
        description: input.description ?? null,
      },
      include: withRelations,
    });
  },

  findByExternalId(externalId: string) {
    return prisma.pspCharge.findUnique({ where: { externalId }, include: withRelations });
  },

  findForCreator(id: string, creatorId: string) {
    return prisma.pspCharge.findFirst({ where: { id, creatorId }, include: withRelations });
  },

  listForCreator(creatorId: string) {
    return prisma.pspCharge.findMany({
      where: { creatorId },
      include: withRelations,
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  },

  /** Marca como paga (idempotente: já paga não muda). */
  async markPaid(id: string) {
    const current = await prisma.pspCharge.findUnique({ where: { id } });
    if (!current) return null;
    if (current.status === "paid") return current;
    return prisma.pspCharge.update({ where: { id }, data: { status: "paid", paidAt: new Date() }, include: withRelations });
  },
};
