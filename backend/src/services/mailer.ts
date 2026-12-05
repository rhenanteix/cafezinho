import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env";
import { logger } from "../utils/logger";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Serviço de e-mail (Fase 2 — P0-5): interface estável para um provedor
 * transacional (Resend/SES) depois, com implementação mock que registra
 * cada e-mail num arquivo local de outbox (JSONL) para inspeção em dev.
 *
 * NUNCA envia e-mail real e NUNCA usa credenciais reais: sem provedor
 * configurado, tudo cai no outbox. Como plugar um provedor de verdade:
 * ver docs/EMAIL.md.
 *
 * Em produção o outbox guarda só destinatário + assunto (nunca o corpo,
 * que pode conter token) — mesmo cuidado do mailer de log da Fase 0.
 */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export const logMailer: Mailer = {
  async send({ to, subject, text }) {
    if (env.isProduction) {
      logger.info("email enviado (mock)", { to, subject });
      return;
    }
    logger.info("email (mock — nenhum e-mail real foi enviado)", { to, subject, text });
  },
};

interface OutboxRecord {
  sentAt: string;
  to: string;
  subject: string;
  text?: string;
}

/** Caminho do arquivo de outbox: lido a cada envio (testes podem apontar para um arquivo temporário via env). */
function outboxFilePath(): string {
  return process.env.MAIL_OUTBOX_PATH ?? env.mailOutboxPath;
}

export function createFileOutboxMailer(): Mailer {
  return {
    async send(message: MailMessage) {
      const file = outboxFilePath();
      const record: OutboxRecord = env.isProduction
        ? { sentAt: new Date().toISOString(), to: message.to, subject: message.subject }
        : { sentAt: new Date().toISOString(), to: message.to, subject: message.subject, text: message.text };
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.appendFile(file, `${JSON.stringify(record)}\n`, "utf8");
      logger.info("email registrado no outbox (mock — nenhum e-mail real foi enviado)", {
        to: message.to,
        subject: message.subject,
        outbox: file,
      });
    },
  };
}

/** Mailer em memória (para testes unitários dos templates/notificações). */
export function createMemoryMailer() {
  const sent: MailMessage[] = [];
  return {
    sent,
    mailer: {
      async send(message: MailMessage) {
        sent.push(message);
      },
    } satisfies Mailer,
  };
}

/** Implementação padrão: outbox em arquivo (mock). Troque aqui quando houver um provedor real. */
export const mailer: Mailer = createFileOutboxMailer();

export function verificationEmailLink(token: string): string {
  const base = env.publicUrl || "http://localhost:3000";
  return `${base}/verificar-email?token=${token}`;
}

export function passwordResetLink(token: string): string {
  const base = env.publicUrl || "http://localhost:3000";
  return `${base}/redefinir-senha?token=${token}`;
}
