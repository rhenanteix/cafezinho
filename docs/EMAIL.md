# E-mail transacional (Fase 2 — P0-5)

## O que existe hoje: mock com outbox em arquivo

Nenhum e-mail real é enviado e nenhuma conta de provedor existe. O
`mailer` (`backend/src/services/mailer.ts`) tem uma interface estável
(`send({ to, subject, text })`) e uma implementação mock que registra
cada e-mail como uma linha JSON em **`backend/outbox/emails.jsonl`**
(um e-mail por linha: `sentAt`, `to`, `subject`, `text`). O arquivo é
criado sozinho no primeiro envio e está no `.gitignore` — é só para
inspeção em desenvolvimento/teste.

```bash
# ver os e-mails registrados (ex.: após confirmar um apoio)
cat backend/outbox/emails.jsonl | python3 -m json.tool
```

Em produção o outbox guarda só `to` + `subject` (nunca o corpo, que pode
conter token de verificação). O caminho pode ser mudado com a variável
`MAIL_OUTBOX_PATH` (padrão: `outbox/emails.jsonl`).

## Quais e-mails são enviados (todos mock)

| E-mail | Quando | Para quem |
|---|---|---|
| Apoio recebido | o criador confirma um apoio no painel | criador |
| Meta batida | os apoios confirmados atingem o alvo da meta | criador |
| Resumo semanal | 1x/semana, via `npm run weekly-summary` | criadores com `weeklySummary=true` (opt-in no perfil) |
| Verificação de e-mail | cadastro / reenvio | criador |
| Recuperação de senha | pedido de recuperação | criador |

Os templates vivem em `backend/src/services/notifications.ts` (funções
puras — `supportReceivedEmail`, `goalReachedEmail`,
`weeklySummaryEmail` — fáceis de testar sem enviar nada). O envio nunca
quebra o fluxo principal: falha no e-mail vira só um log (`sendSafely`).

O resumo semanal é pensado para rodar 1x/semana por um agendador
externo (cron do sistema, GitHub Actions, etc.):
`npm --prefix backend run weekly-summary`. Ele só manda e-mail para
quem optou (`weeklySummary` no perfil) e só quando há algo para contar
na semana (apoios, visitas ou meta batida).

## Como plugar um provedor real (Resend, SES, etc.)

1. Crie uma implementação de `Mailer` com a mesma interface:

```ts
// backend/src/services/resendMailer.ts
import { Resend } from "resend";
import type { Mailer, MailMessage } from "./mailer";

export function createResendMailer(): Mailer {
  const resend = new Resend(process.env.RESEND_API_KEY);
  return {
    async send({ to, subject, text }: MailMessage) {
      await resend.emails.send({
        from: "Cafezinho <oi@cafezinho.dev>",
        to,
        subject,
        text,
      });
    },
  };
}
```

2. Troque a implementação padrão em `mailer.ts`:

```ts
export const mailer: Mailer =
  process.env.RESEND_API_KEY ? createResendMailer() : createFileOutboxMailer();
```

3. Guarde a chave **só por variável de ambiente / cofre** — nunca no
   repositório. O remetente precisa ser um domínio verificado no
   provedor (SPF/DKIM), senão o e-mail cai no spam.

Regras que continuam valendo com provedor real:

- Nunca mandar marketing para apoiadores (eles nunca deram
  consentimento para isso) — só e-mails transacionais para o criador.
- O resumo semanal continua opt-in e com link de descadastro (a
  implementar junto com o provedor; hoje o opt-out é o checkbox no
  painel).
- Os templates continuam em `notifications.ts` — só o transporte muda.
