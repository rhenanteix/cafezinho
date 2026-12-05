import crypto from "node:crypto";

/**
 * Interface do PSP (Fase 5 — P1-3): criar cobrança Pix, receber webhook
 * e confirmar o pagamento. Só existe a implementação MOCK nesta fase:
 * nenhum dinheiro real se move, nenhuma chave real existe, nenhuma conta
 * de PSP é usada. A implementação real (Mercado Pago — ver docs/PSP.md)
 * implementa esta mesma interface quando houver chaves no cofre.
 *
 * O mock simula o ciclo completo: cobrança criada → webhook simulado →
 * apoio confirmado automaticamente como receita confirmada. Tudo o que
 * o mock produz é marcado como simulação (externalId começa com
 * "mock_", o QR/copia-e-cola são textos "mock-pix://..." — nunca um
 * BR Code válido — e a UI/painel mostra "simulação").
 */
export type PspChargeKind = "subscription" | "support";

export interface PspChargeRequest {
  creatorId: string;
  amountCents: number;
  kind: PspChargeKind;
  subscriptionId?: string;
  supportId?: string;
  description?: string;
}

export interface PspChargeResult {
  externalId: string;
  /** QR Code (mock): texto "mock-pix://..." — NÃO é um BR Code válido. */
  qrPayload: string;
  /** Pix copia e cola (mock): o mesmo texto — nunca pague de verdade. */
  copyPaste: string;
}

export interface PspProvider {
  readonly id: "mock";
  createCharge(req: PspChargeRequest): Promise<PspChargeResult>;
  /** Assina o corpo cru do webhook: devolve "sha256=<hex>". */
  signWebhookPayload(payload: string): string;
  /** Valida o cabeçalho x-psp-signature contra o corpo cru. */
  verifyWebhookSignature(rawBody: Buffer, signature: string | null): boolean;
}

/**
 * Segredo do webhook mock. Padrão só para dev/teste — nunca é uma chave
 * real de PSP. Em produção, defina PSP_MOCK_WEBHOOK_SECRET com um valor
 * aleatório; o mock continua sendo só uma simulação.
 */
export function mockWebhookSecret(): string {
  return process.env.PSP_MOCK_WEBHOOK_SECRET ?? "mock-webhook-secret-dev";
}

function hmacHex(secret: string, body: Buffer | string): string {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}

export const mockPsp: PspProvider = {
  id: "mock",

  async createCharge(_req: PspChargeRequest): Promise<PspChargeResult> {
    const externalId = `mock_${crypto.randomBytes(12).toString("hex")}`;
    // O mock não gera BR Code de verdade: o payload é só um marcador
    // legível de simulação (nunca escaneie/considere como pagamento).
    const qrPayload = `mock-pix://cafezinho/${externalId}`;
    return { externalId, qrPayload, copyPaste: qrPayload };
  },

  signWebhookPayload(payload: string): string {
    return `sha256=${hmacHex(mockWebhookSecret(), payload)}`;
  },

  verifyWebhookSignature(rawBody: Buffer, signature: string | null): boolean {
    if (!signature) return false;
    const expected = `sha256=${hmacHex(mockWebhookSecret(), rawBody)}`;
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  },
};

/** O provedor ativo hoje: só o mock. A troca pela implementação real é aqui. */
export function getPspProvider(): PspProvider {
  return mockPsp;
}
