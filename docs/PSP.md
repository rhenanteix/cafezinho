# PSP — escolha, interface e mock (Fase 5, P1-3)

Data: 2026-12-04. Status: **mock apenas** — nenhuma integração real,
nenhuma chave, nenhuma conta de PSP, nenhuma cobrança real.

## A escolha: Mercado Pago

Critérios do plano (§7, Fase 5): Pix Cobrança + webhook + custo.

| Critério | Mercado Pago | Efí | Observação |
|---|---|---|---|
| Pix Cobrança (QR dinâmico + copia-e-cola) | Sim (`POST /v1/payments`, `payment_method_id: "pix"`) | Sim (API Pix) | Os dois atendem |
| Webhook de confirmação | Sim (`x-signature`, HMAC-SHA256) | Sim (assinatura HMAC) | Os dois atendem |
| Taxa do Pix (valores aproximados, conferir a tabela vigente) | ~0,99% por Pix recebido, sem mensalidade | Sob consulta por volume | Efí pode sair mais barato em volume alto |
| Conta e homologação | Conta de vendedor + chaves de teste em minutos | Conta PJ + certificado mTLS para Pix | Mercado Pago é mais rápido para começar |
| Recorrência nativa | Básica (assinaturas via API de preapproval) | Pix Agendado | Nenhum dos dois é perfeito; o lembrete mensal do modo direto continua existindo |

**Decisão: Mercado Pago primeiro.** É o caminho mais curto até a
confirmação automática (conta + chaves de teste rápidas, webhook
documentado, taxa publicada), e a taxa de ~0,99% é repassada de forma
transparente ao criador (a plataforma não taxa o café — §5.3). A Efí
fica como alternativa documentada se o volume justificar negociar taxa
ou se o Pix Agendado virar requisito.

> Taxas conferidas em fontes públicas em 2026-12-04; **confirme a
> tabela vigente no site do PSP antes de contratar** — taxas mudam.

## O que existe hoje (mock)

- **Interface** (`backend/src/services/psp.ts`): `PspProvider` com
  `createCharge`, `signWebhookPayload` e `verifyWebhookSignature`.
  A implementação real do Mercado Pago implementa esta mesma interface
  quando houver chaves — nada fora dela precisa mudar.
- **Implementação mock** (`mockPsp`): cria cobranças com
  `externalId: "mock_<hex>"` e QR/copia-e-cola `mock-pix://...`
  (texto legível de simulação — **nunca** um BR Code válido).
- **Cobranças** (`PspCharge`): `created → paid` (ou `failed`), com
  `kind: "subscription" | "support"` e o vínculo com a assinatura/apoio.
- **Simulação de pagamento** (`POST /me/psp/charges/:id/simulate`,
  auth do criador): constrói o webhook assinado como o PSP faria e
  passa pelo handler de webhook de verdade. É o botão "Simular
  pagamento" do painel. Só existe no mock.

## O webhook

```
POST /api/webhooks/psp
Header: x-psp-signature: sha256=<hmac hex do corpo cru>
Corpo:  { "event": "charge.paid", "externalId": "mock_..." }
```

- A assinatura é HMAC-SHA256 do **corpo cru** com o segredo
  `PSP_MOCK_WEBHOOK_SECRET` (padrão só para dev/teste:
  `"mock-webhook-secret-dev"` — em produção, defina um valor
  aleatório). Sem assinatura válida: `401`.
- O `express.raw` em `app.ts` preserva o corpo cru só nesta rota;
  o resto da API continua com JSON.
- Eventos diferentes de `charge.paid` retornam `200` ignorados.
- Webhook repetido é idempotente: cobrança já paga devolve
  `{ ok: true, duplicate: true }`.
- Ao confirmar, o handler (`services/pspWebhook.ts`):
  1. marca a cobrança como `paid`;
  2. cria o apoio **confirmado** (`source: "psp_mock"`, vinculado à
     assinatura quando for mensalidade) — é assim que a mensalidade
     vira "receita confirmada" no painel;
  3. avança a próxima data da assinatura em 30 dias;
  4. marca o selo "Pix verificado" e envia o e-mail "apoio recebido"
     ao criador (mock/outbox).

**O webhook é o único caminho que confirma pagamento.** Nem o painel
nem o endpoint de simulação confirmam apoio diretamente — eles só
disparam este handler com um payload assinado.

## Como plugar o Mercado Pago de verdade (quando houver chaves)

1. Criar a conta de vendedor e a aplicação em "Suas integrações";
   guardar `MP_ACCESS_TOKEN` (e a chave pública, se precisar) **no
   cofre de segredos** — nunca no repo, nunca no frontend.
2. Implementar `MercadoPagoProvider implements PspProvider`:
   - `createCharge`: `POST https://api.mercadopago.com/v1/payments`
     com `transaction_amount`, `payment_method_id: "pix"`, e-mail do
     comprador e `X-Idempotency-Key` (evita cobrança duplicada);
     devolve o QR Code e o copia-e-cola de
     `point_of_interaction.transaction_data`. O pagamento nasce
     `pending` e expira em 24h por padrão (`date_of_expiration`).
   - `verifyWebhookSignature`: validar o cabeçalho `x-signature`
     do Mercado Pago (`ts` + `v1`, HMAC-SHA256 sobre
     `id + ts` com o segredo do webhook) e, por segurança, buscar
     o pagamento na API (`GET /v1/payments/:id`) antes de confirmar
     — nunca confiar só no corpo do webhook.
   - `handlePspWebhook`: mapear `type: "payment"` + `data.id` para
     o `externalId` da cobrança e `status: "approved"` para
     `charge.paid` — o resto do fluxo (confirmar apoio, avançar
     assinatura) não muda.
3. Trocar `getPspProvider()` para devolver o provedor real quando
   `MP_ACCESS_TOKEN` existir; sem ele, o mock continua (modo direto
   intacto, gratuito).
4. A cobrança do **plano Pro** (R$ 19/mês, §5.3) usa o mesmo provedor:
   é o único lugar onde a plataforma processa pagamento — a assinatura
   do Pro vira uma cobrança Pix recorrente via PSP, e o upgrade deixa
   de ser mock. Até lá, o upgrade é simulação (ver `PlanController`).
5. Testar tudo em sandbox (chaves de teste) antes de qualquer chave
   de produção — e nunca commitar chaves.

## O que o mock NÃO faz (de propósito)

- Não move dinheiro, não gera BR Code válido, não fala com nenhum PSP.
- Não confirma pagamento fora do webhook assinado.
- Não cobra taxa de ninguém: no modo direto o dinheiro vai direto do
  apoiador para o criador; no mock, nada vai para lugar nenhum.
