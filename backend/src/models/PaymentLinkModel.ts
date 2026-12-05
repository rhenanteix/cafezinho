import { prisma } from "../database/prisma";

export const PaymentLinkModel = {
  findForUser(linkId: string, userId: string) {
    return prisma.paymentLink.findFirst({ where: { id: linkId, userId } });
  },
};
