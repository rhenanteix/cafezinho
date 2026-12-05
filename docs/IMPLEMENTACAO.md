# Implementação — Fase 6 (Retenção e crescimento)

Data: 2026-12-04. Branch local: `main` (commits abaixo). Sem push/PR (não há remote).
Plano: `~/workspace/cafezinho-PLAN.md` §7, Fase 6 (P2-1 a P2-7). Fases 0–5 acima, neste mesmo arquivo.
**Métrica de sucesso de cada item está definida no item correspondente abaixo.**

## O que foi feito (por item do plano)

### 0. Banco (base de toda a fase)
- Migração `20261204230003_fase6_retencao_crescimento`: tabelas novas `Campaign`, `ExclusiveContent`, `CreatorWebhook`, `Group` (+ `GroupMember`) e, em `User`, `autoThankEnabled`/`autoThankMessage`; em `Support`, `campaignId`.
- Slugs reservados novos em `utils/slug.ts`: `campanha`, `grupo`, `conteudo`, `assinatura` (esta última já era rota desde a Fase 5).

### 1. Gamificação do apoiador (P2-1)
- **Métrica:** % de apoiadores com um 2º apoio confirmado em 90 dias (retenção) — medida pelo ranking + selos visíveis no mural e no perfil.
- Selos calculados na hora a partir de apoios confirmados (nunca contador guardado): `first_coffee` (≥1), `five_coffees` (≥5), `ten_coffees` (≥10), `supporter_of_month` (maior valor confirmado no mês corrente). Streak = meses consecutivos com apoio, contando do mês corrente ou anterior para trás, sem buraco.
- **Consentimento:** o ranking público e os selos no mural só incluem apoios confirmados com `showPublic=true` (o mesmo consentimento do mural, P0-4). Sem consentimento, o apoiador não aparece no ranking público. O painel do criador vê todos (com e-mail).
- Endpoints `GET /creators/:slug/ranking` e selos em `SupportView.public`; seção de ranking + selos na página pública e no painel.
- Testes: `backend/tests/gamification.test.ts` (9) + `frontend/src/models/gamification.test.ts` (5).

### 2. Agradecimento automático + cartão compartilhável (P2-2)
- **Métrica:** 100% dos apoios confirmados recebem o agradecimento automático quando o criador ativou (`thankedAt` preenchido na confirmação); o cartão só existe para apoio confirmado e consentido.
- O criador liga/desliga e edita a mensagem em `GET/PUT /me/thank-settings` (máx. 280 caracteres; placeholders `{nome}` — ou "você" se anônimo — e `{valor}`, ex.: R$ 5,00). Sem mensagem configurada usa o padrão "Obrigado pelo café! Você fez meu dia."
- Aplicado nos **dois caminhos de confirmação**: confirmação manual no painel e webhook do PSP (`pspWebhook.afterConfirmation`). O agradecimento manual em 1 clique continua podendo atualizar o texto depois.
- Cartão: `GET /creators/:slug/supports/:id/thank-card` devolve um SVG 1080×1080 (escapado) com nome/valor/mensagem — pronto para compartilhar no WhatsApp/Instagram. Só existe para apoio confirmado + `showPublic`; nos outros casos é 404. O mural e o painel ganham botão de compartilhar (copiar texto + link do cartão).
- Testes: `backend/tests/thanks-auto.test.ts` (10) + `frontend/src/models/thankCard.test.ts` (4).

### 3. Conteúdo exclusivo para apoiadores — Pro (P2-3)
- **Métrica:** conteúdo acessível só via token válido; token expira/esgota; 100% dos acessos inválidos recusados (404/410).
- Criador Pro cadastra conteúdo (título, descrição, link ou arquivo) em `POST /me/exclusive-content` e vincula a um apoio confirmado (422 se o apoio ainda estiver pendente). **Gate Pro explícito**: `exclusiveContent` em `PlanLimits` (backend + frontend) e na lista de recursos do Pro; Free recebe 403.
- Entrega via link com token: token de 48 caracteres hex, expiração padrão 30 dias (1–90), máx. de usos padrão 10 (1–100). O resgate `GET /content/:token` incrementa o uso com `updateMany` condicional (anti-corrida) e nunca devolve o token na resposta pública. Token expirado/esgotado = 410; inexistente = 404. Página pública `/conteudo/[token]` (requer apoio vinculado).
- Testes: `backend/tests/exclusive-content.test.ts` (7) + `frontend/src/models/exclusiveContent.test.ts` (4).

### 4. Campanhas e eventos (P2-4)
- **Métrica:** campanha com barra + contagem regressiva; ao fim, o resultado é registrado (atingida/não atingida).
- Modelo `Campaign` separado (não reutilizou `Goal`: a campanha é coletiva, tem prazo fixo e resultado ao fim). Campos: título, descrição, valor-alvo, `endsAt`, imagem opcional. Status derivado (`active`/`ended` por `endsAt`); `result` fica nulo enquanto ativa e vira `reached`/`not_reached` após o prazo.
- O apoio pode ter `goalId` e `campaignId` ao mesmo tempo. O progresso soma os apoios confirmados com `campaignId`. E-mail "Campanha batida" dispara **uma única vez**, no apoio que cruza o alvo (comparação arrecadado antes/depois). Página pública `/campanha/[id]` com barra de progresso e contagem regressiva; seletor de campanha no componente de apoio (PixSupport).
- Testes: `backend/tests/campaigns.test.ts` (8) + `frontend/src/models/campaigns.test.ts` (4).

### 5. Integrações — webhook do criador + overlay (P2-5)
- **Métrica:** webhooks entregues com assinatura HMAC válida (2xx no receptor de teste); o overlay retorna os últimos apoios confirmados.
- Webhook: o criador cadastra até 5 URLs (`POST /me/webhooks`) com eventos exatamente `support_confirmed`, `goal_reached`, `subscription_created`. Disparo: `POST` JSON `{event, createdAt, data}` com `x-cafezinho-event` e `x-cafezinho-signature: sha256=<HMAC-SHA256 do corpo>`. O segredo é gerado no servidor, **mostrado uma única vez** na criação e nunca listado depois. Entrega com timeout de 5s, nunca quebra o fluxo principal; `lastStatus`/`lastDeliveredAt` guardados (0 = sem resposta). Disparo nos três ganchos: confirmação manual, webhook do PSP e nova assinatura.
- Overlay para OBS/Streamlabs: `GET /creators/:slug/overlay` (HTML com meta refresh de 30s) ou `?format=json`; só apoios confirmados + consentidos; CORS aberto via `widgetCors`. Guia de uso no painel (seção Integrações).
- Testes: `backend/tests/integrations.test.ts` (5, com servidor HTTP local capturando entregas e verificando o HMAC com `crypto.timingSafeEqual`) + `frontend/src/models/integrations.test.ts` (2).

### 6. PWA (P2-6)
- **Métrica:** manifest válido + service worker registrado + ícones 192/512; página pública e painel com as meta tags de PWA.
- `frontend/public/manifest.json` (`standalone`, tema `#7c3aed`, ícones 192/512 + maskable), ícones PNG gerados por `frontend/scripts/generate-icons.mjs` (codificador PNG mínimo com zlib+CRC32 — xícara branca sobre gradiente roxo, verificados visualmente), `public/sw.js` (cache `cafezinho-shell-v1` com `/`, `/explorar`, manifest e ícones; navegação network-first com fallback, estáticos cache-first; **nunca cacheia `/api/` nem `/uploads/`**), registro via `ServiceWorkerRegister` no layout, metadata `manifest`, `appleWebApp`, ícones e `viewport.themeColor`.
- Verificado servido: manifest, `sw.js` e ícone com 200, `theme-color` + `rel="manifest"` no HTML.
- Testes: `frontend/src/models/pwa.test.ts` (4).

### 7. Equipes / coletivos (P2-7)
- **Métrica:** grupo criado, convite aceito, página pública com membros e metas agregadas.
- Criar grupo (nome, slug próprio, descrição) em `POST /me/groups`; convidar criadores existentes por slug (`POST /me/groups/:id/invite` — só o dono; slug desconhecido é 404, já membro é 422); aceitar (`POST .../accept` — só o convidado); sair (`POST .../leave` — o dono não pode sair, só apagar); apagar (`DELETE /me/groups/:id` — só o dono). O dono conta como membro.
- Página pública `/grupo/[slug]`: membros ativos (com link para a página de cada um e botão "Pagar um café"), metas de cada membro com progresso e **totais agregados** (arrecadado de metas, alvo total, nº de apoios, total confirmado). Lista pública `GET /groups`.
- Testes: `backend/tests/groups.test.ts` (5) + `frontend/src/models/groups.test.ts` (3).

### 8. Frontend público (geral da fase)
- Selos no mural e no perfil do apoiador (só o consentido), seção de ranking, seletor de campanha no apoio, cartão de agradecimento compartilhável, seção de conteúdo exclusivo no painel, gerenciador de campanhas, seção de integrações (webhooks + overlay) e seção de equipes no painel, páginas `/campanha/[id]`, `/conteudo/[token]`, `/grupo/[slug]`, meta tags de PWA no layout.

## Testes

- Antes: **222** testes (backend 180 + frontend 42). Depois: **292** testes, todos passando:
  - Backend: **224** (180 + 44 novos: `gamification.test.ts` 9, `thanks-auto.test.ts` 10, `exclusive-content.test.ts` 7, `campaigns.test.ts` 8, `integrations.test.ts` 5, `groups.test.ts` 5).
  - Frontend: **68** (42 + 26 novos: `gamification.test.ts` 5, `thankCard.test.ts` 4, `exclusiveContent.test.ts` 4, `campaigns.test.ts` 4, `integrations.test.ts` 2, `pwa.test.ts` 4, `groups.test.ts` 3).
- Smoke manual de ponta a ponta (API real em `localhost:3336` + front de produção em `localhost:3002`, banco descartável com seed — 26 verificações, todas certas): registro → agradecimento automático ligado → campanha criada → apoio R$ 40 confirmado com `thankMessage` "Valeu, Fã Um! R$ 40,00 de carinho." → ranking com selo `first_coffee` e `supporter_of_month` → campanha pública 40% → cartão SVG com nome e valor → upgrade Pro (mock) → conteúdo exclusivo criado → resgate por token (1 uso restante) → 2º uso → 3º resgate 410 → webhook criado → apoio R$ 60 confirmado → webhook `support_confirmed` entregue com assinatura (receptor local) → campanha 100% → overlay JSON com 2 apoios → grupo criado → convite → aceite → página pública do grupo com 2 membros e 2 apoios → manifest 200 → `sw.js` 200 → páginas `/campanha/:id`, `/grupo/:slug`, `/conteudo/:token` com 200.

## Verificação final (tudo verde)

```
npm test                 # backend: 224/224 + frontend: 68/68
npm run build            # backend (tsc) + frontend (next build, 20 rotas, /campanha/[id], /conteudo/[token] e /grupo/[slug] incluídas)
npm --prefix backend run typecheck && npm --prefix frontend run typecheck   # a raiz não tem script typecheck
npm run lint             # backend (oxlint) + frontend (eslint)
```

## O que NÃO foi validado (Fase 6)

- **PWA em dispositivo real**: manifest + service worker verificados servidos por HTTP; a instalação "adicionar à tela inicial" nunca foi testada num celular, nem o comportamento offline real.
- **Overlay em OBS real**: o endpoint retorna HTML/JSON correto e foi verificado por HTTP; nunca foi carregado como fonte de navegador no OBS/Streamlabs de verdade.
- **Webhook contra receptor real**: a entrega com HMAC foi verificada só contra um servidor HTTP local de teste; nenhum servidor de criador de verdade recebeu um webhook.
- **Ícones gerados por script**: os PNGs 192/512/maskable foram gerados por um codificador PNG mínimo próprio e conferidos visualmente; não passaram por validação de instalabilidade em loja/navegador.
- **Agradecimento automático com e-mail real**: o texto é aplicado na confirmação; nenhum e-mail real foi enviado (outbox mock).
- **Navegador real**: build/typecheck/lint verdes e smoke por HTTP; os fluxos novos do painel (gamificação, agradecimento, conteúdo exclusivo, campanhas, webhooks, grupos) e das páginas públicas não foram clicados manualmente num navegador.
- Herdado das fases anteriores: sem Pix real, sem PSP real, sem e-mail real, sem Postgres real, sem CI no GitHub, sem agendadores reais rodando.

## Commits

```
d0a879c feat(db): Fase 6 — Campaign, ExclusiveContent, CreatorWebhook, Group e agradecimento automático
b427b16 feat(fase6): P2-1 — gamificação do apoiador (selos, ranking com consentimento, streak)
087583d feat(fase6): P2-2 — agradecimento automático com placeholders e cartão compartilhável (SVG)
c298371 feat(fase6): P2-3 — conteúdo exclusivo para apoiadores (Pro, token com expiração e limite de usos)
af780ff feat(fase6): P2-4 — campanhas e eventos com prazo, progresso, contagem regressiva e resultado
d6b08c5 feat(fase6): P2-5 — webhook do criador com HMAC, overlay para OBS/Streamlabs e guia no painel
ac79be5 feat(fase6): P2-6 — PWA (manifest, ícones gerados, service worker com cache do app shell, meta tags)
af19943 feat(fase6): P2-7 — equipes/coletivos (grupo, convite/aceite, página pública com metas agregadas)
```

## Arquivos principais criados/alterados

- Backend: `prisma/schema.prisma` + migração `20261204230003_fase6_retencao_crescimento`, `src/services/{gamification,thankYou,creatorWebhooks}.ts`, `src/models/{ExclusiveContent,Campaign,Group}Model.ts`, `src/models/SupportModel.ts` (`campaignId`), `src/services/{plan,notifications,pspWebhook}.ts` (gate Pro do conteúdo exclusivo, e-mail "Campanha batida", agradecimento no caminho PSP), `src/controllers/{Gamification,ThankSettings,ExclusiveContent,Campaign,CreatorWebhook,Overlay,Group}Controller.ts`, `src/controllers/SupportController.ts` (selos no mural, agradecimento na confirmação, cartão SVG, ganchos de webhook), `src/controllers/SubscriptionController.ts` (gancho `subscription_created`), `src/services/notifications.ts` (campanha batida), `src/validators/creatorValidators.ts`, `src/views/CreatorView.ts` (`badges`, `campaignId`), `src/utils/slug.ts` (slugs reservados), `src/routes/index.ts`, `tests/{gamification,thanks-auto,exclusive-content,campaigns,integrations,groups}.test.ts`.
- Frontend: `src/models/{gamification,thankCard,exclusiveContent,campaigns,integrations,groups}.ts` (+ testes), `src/models/entities.ts` (selos, ranking, conteúdo, campanha, webhook, grupo), `src/models/services/creatorService.ts`, `src/viewmodels/{useDashboard,usePublicProfile}ViewModel.ts`, `src/views/components/{GamificationSection,ThankYouSection,ShareThankCard,ExclusiveContentSection,CampaignCard,CampaignsManager,IntegrationsSection,GroupsSection,ServiceWorkerRegister,BadgeChips}.tsx`, `src/views/components/{PixSupport,SupportsFeed}.tsx` (selos, seletor de campanha, compartilhar cartão), `src/views/screens/{PublicProfile,Dashboard,Campaign,ContentRedeem,Group}View.tsx`, `src/app/{campanha/[id],conteudo/[token],grupo/[slug]}/page.tsx`, `src/app/layout.tsx` (meta tags PWA), `public/{manifest.json,sw.js,icons/*.png}`, `scripts/generate-icons.mjs`.
- Docs: `docs/IMPLEMENTACAO.md` (esta seção), `README.md`.

---

# Implementação — Fase 5 (Recorrência + PSP opcional)

Data: 2026-12-04. Branch local: `main` (commits abaixo). Sem push/PR (não há remote).
Plano: `~/workspace/cafezinho-PLAN.md` §7, Fase 5 (P1-2 + P1-3). Fase 4 acima, neste mesmo arquivo.

## O que foi feito (por item do plano)

### 1. Recorrência — "café todo mês" (P1-2)
- `SubscriptionTier` (até 3 ativos por criador, com nome, valor e até 5 benefícios) e `Subscription` (retrato do tier + valor, `status active | paused | cancelled`, `origin reminder | psp_mock`, `nextDueAt` a cada 30 dias, `cancelToken` único). Migração `20261204230002_fase5_recorrencia_psp`.
- **Modo direto (padrão): lembrete mensal, sem cobrança automática.** O apoiador assina na página pública sem criar conta (nome + e-mail obrigatório — é o canal do lembrete); o e-mail de boas-vindas e o lembrete mensal dizem explicitamente que não há cobrança automática. O lembrete é enviado por `sendDueReminders()` (serviço + script `npm run monthly-reminders`, pensado para rodar 1x/dia por agendador externo) só para assinaturas ativas de origem `reminder` com a data vencida — e avança a próxima data em 30 dias. Pausadas não recebem lembrete.
- **Gestão no painel:** criar/editar/desativar/reativar tiers, lista de assinantes (nome, e-mail, plano, status, origem, próxima data), pausar/retomar/cancelar. **Cancelamento em 1 clique pelo apoiador:** link com token (`/assinatura/:token/cancelar`, página com 1 botão, sem login) e pelo criador no painel. O token nunca aparece em listagens — só na resposta da assinatura e no e-mail.
- Anti-duplicação: mesmo e-mail + tier ativo devolve a assinatura existente (`duplicate: true`).
- Seed da demo: Marina virou Pro com 2 tiers (R$ 5,00 e R$ 10,00).

### 2. PSP opcional — mock (P1-3)
- **Escolha documentada em `docs/PSP.md`: Mercado Pago** (Pix Cobrança + webhook + ~0,99% por Pix, sem mensalidade; Efí como alternativa). Taxas conferidas em fontes públicas em 2026-12-04 — confirmar a tabela vigente antes de contratar.
- **Interface `PspProvider`** (`services/psp.ts`: `createCharge`, `signWebhookPayload`, `verifyWebhookSignature`) + **implementação MOCK**: cobranças com `externalId "mock_..."`, QR/copia-e-cola `mock-pix://...` (texto legível de simulação — nunca um BR Code válido). Nenhuma chave real, nenhuma conta, nenhum dinheiro real.
- **Webhook `POST /webhooks/psp`:** corpo cru preservado só nesta rota (`express.raw` em `app.ts`), assinatura HMAC-SHA256 no cabeçalho `x-psp-signature` (`PSP_MOCK_WEBHOOK_SECRET`, padrão só para dev). Sem assinatura: 401. Evento diferente de `charge.paid`: 200 ignorado. Repetido: idempotente (`duplicate: true`). Ao confirmar: marca a cobrança como `paid`, cria o apoio **confirmado** (`source: "psp_mock"`, vinculado à assinatura quando for mensalidade), avança a próxima data em 30 dias, marca o selo "Pix verificado" e envia o e-mail "apoio recebido" ao criador.
- **O webhook é o único caminho que confirma pagamento.** O painel só cria a cobrança (`POST /me/subscriptions/:id/charge`, mensalidade) ou simula o pagamento (`POST /me/psp/charges/:id/simulate`, que constrói o webhook assinado como o PSP faria). Também há cobrança mock para apoio avulso pendente (`POST /me/psp/charges`); ao confirmar, a origem do apoio vira `psp_mock`.
- **O painel distingue a receita:** `stats.supports` ganhou `confirmedPspCount`/`confirmedPspAmountCents` (confirmado via PSP) ao lado do total confirmado e dos pendentes; o card do painel mostra "R$ X via PSP (simulação)" quando há.
- `User.pspMode`: `direct` (padrão, gratuito, intacto) ou `mock` (opt-in por criador, em `POST /me/psp-mode`).

### 3. Plano Pro — R$ 19/mês (mock)
- `GET /me/plan` (plano, `proSince`, `pspMode`, preço, limites, `mock: true`) e `POST /me/plan` (upgrade/downgrade **mock, sem cobrança real** — a resposta diz isso; a cobrança real virá via PSP quando houver chaves). O downgrade não apaga nada: widget e tiers ficam configurados, mas param de funcionar até novo upgrade; assinaturas existentes continuam valendo.
- **Gates completos** (`services/plan.ts`, `requirePro` com 403 explicativo): widget insistente = Pro (ligar exige Pro; config pública devolve desligado para Free — inclusive após downgrade), recorrência = Pro (criar tier e assinar), analytics completo + CSV = Pro (Free vê só 7 dias — limitado, não recusado, com `limitedToDays` na resposta; exportação CSV é 403 no Free), temas/capa/layout/café do dia = Pro (voltar ao padrão é livre), resumo semanal = Pro. Metas ilimitadas no Pro já existiam (Fase 2).
- **Mudança deliberada nos testes antigos:** os testes de widget, personalização, analytics e notificações agora fazem upgrade mock para Pro antes de usar esses recursos (o comportamento da Fase 4 continua igual para criadores Pro).
- Frontend: seção **Plano** no painel (plano atual, preço, o que o Pro libera, upgrade/downgrade, modo de recebimento direto/mock), seção **Café todo mês** (tiers + assinantes + cobrança do mês/simulação), `ProLock` nas seções Pro, analytics com só 7 dias + sem exportar no Free, e planos Free/Pro na landing.

### 4. Frontend público
- Página pública: seção "Café todo mês" com os tiers, nome + e-mail e botão de assinar; após assinar, mostra o link de cancelamento em 1 clique (que também vai por e-mail).
- Página `/assinatura/[token]/cancelar`: 1 botão cancela a assinatura, sem login.

## Testes

- Antes: **188** testes (backend 151 + frontend 37). Depois: **222** testes, todos passando:
  - Backend: **180** (151 + 29 novos: `plan.test.ts` 8, `subscriptions.test.ts` 12, `psp.test.ts` 9) — upgrade/downgrade mock, gates do Pro (widget, tema/capa/layout/café do dia, resumo semanal, analytics 7 dias + CSV), tiers (máx. 3, validação, desativar), assinatura direta (boas-vindas sem prometer cobrança, anti-duplicação, lembrete só para vencidos com avanço da data, pausa sem lembrete, cancelamento por token e pelo painel, isolamento entre criadores), PSP mock (cobrança do mês, webhook 401/404/evento ignorado, confirmação como receita confirmada com `confirmedPsp*`, próxima data avançada, mural público, replay idempotente, simulação do apoio avulso).
  - Frontend: **42** (37 + 5 novos em `plan.test.ts`) — preço/limites do Pro, lista de recursos, rótulos e textos da recorrência (o modo direto nunca promete cobrança automática), próxima data em pt-BR.
- Smoke manual de ponta a ponta (API real em `localhost:3335` + front de produção em `localhost:3001`, banco descartável com seed): login demo (Marina, Pro, 2 tiers) → assinar "Café simples" no modo direto (origem `reminder`, próxima data +30 dias) → cancelar via token (200) → trocar para modo mock → assinar "Café com pão de queijo" (`psp_mock`) → criar cobrança do mês (`mock_...`, `created`) → webhook assinado com o segredo mock → `paid`, apoio confirmado R$ 10,00, `stats.supports = { confirmedCount: 1, confirmedAmountCents: 1000, confirmedPspCount: 1, confirmedPspAmountCents: 1000 }`, próxima data +60 dias, mural público com o café → downgrade para Free (200) → página pública intacta com Pix. Outbox com 2 e-mails de boas-vindas (um por assinatura) + 1 "Você recebeu R$ 10,00". Páginas `/`, `/marina`, `/painel`, `/assinatura/abc/cancelar` com 200.

## Verificação final (tudo verde)

```
npm test                 # backend: 180/180 + frontend: 42/42
npm run build            # backend (tsc) + frontend (next build, 17 rotas, /assinatura/[token]/cancelar incluída)
npm run typecheck        # backend + frontend
npm run lint             # backend (oxlint) + frontend (eslint)
```

## O que NÃO foi validado

- **PSP real**: tudo é mock — nenhuma cobrança real, nenhuma chave, nenhum webhook do Mercado Pago de verdade. A integração real segue `docs/PSP.md` quando houver chaves no cofre.
- **E-mail real**: boas-vindas e lembrete mensal usam o outbox mock; nenhum e-mail saiu de verdade.
- **Lembrete mensal agendado**: o script `npm run monthly-reminders` existe e foi testado por chamada direta (`sendDueReminders`); nenhum agendador (cron/Actions) está rodando de verdade.
- **Navegador real**: build/typecheck/lint verdes e smoke por HTTP; os fluxos do painel (Plano, tiers, simulação) e da página pública (assinar, cancelar) não foram clicados manualmente num navegador.
- **Postgres real**: a migração nova é portátil (só tipos básicos + `CREATE TABLE`/`ALTER TABLE`), mas nunca rodou em Postgres (sem Docker aqui). O `migrate deploy` limpo foi verificado em SQLite.
- **CI no GitHub**: workflow existente cobre backend + frontend, nunca executado (não há remote).

## Commits

```
92f424e feat(db): Fase 5 — SubscriptionTier, Subscription, PspCharge, pspMode e proSince
645967d feat(api): Fase 5 — plano Free/Pro (R$ 19/mês, mock), gates e modo PSP
b852df9 feat(api): Fase 5 — recorrência: tiers, assinatura mensal, lembrete e cancelamento em 1 clique
99a3b2b feat(api): Fase 5 — PSP mock (interface, cobrança, webhook HMAC e simulação) + docs/PSP.md
222f484 feat(web): Fase 5 — seção Plano, recorrência no painel e na página pública, cancelamento e gates Pro na UI
```

## Arquivos principais criados/alterados

- Backend: `prisma/schema.prisma` + migração `20261204230002_fase5_recorrencia_psp`, `src/services/{plan,psp,pspWebhook,recurrence}.ts`, `src/models/{Subscription,PspCharge}Model.ts`, `src/models/SupportModel.ts` (`subscriptionId`, `setSource`, totais com `confirmedPsp*`), `src/controllers/{Plan,Tier,Subscription,Psp}Controller.ts`, `src/controllers/{Widget,Profile,Analytics}Controller.ts` (gates), `src/services/notifications.ts` (boas-vindas + lembrete mensal), `src/scripts/sendMonthlyReminders.ts`, `src/validators/creatorValidators.ts`, `src/views/CreatorView.ts` (`TierView`, `SubscriptionView`, `pspMode`/`proSince`), `src/routes/index.ts`, `src/app.ts` (corpo cru do webhook), `prisma/seed.ts` (Marina Pro + 2 tiers), `tests/{plan,subscriptions,psp}.test.ts`, `backend/.env.example` (`PSP_MOCK_WEBHOOK_SECRET`).
- Frontend: `src/models/{plan,subscriptions}.ts`, `src/models/entities.ts` (tiers, assinaturas, cobranças, `pspMode`/`proSince`, `confirmedPsp*`), `src/models/services/creatorService.ts`, `src/viewmodels/{useDashboard,usePublicProfile}ViewModel.ts`, `src/views/components/{PlanSection,ProLock,SubscriptionsManager,SubscriptionTiers}.tsx`, `src/views/components/{AnalyticsSection,WidgetConfigurator}.tsx` (gates), `src/views/screens/{Dashboard,PublicProfile,Landing}View.tsx`, `src/views/screens/CancelSubscriptionView.tsx`, `src/app/assinatura/[token]/cancelar/page.tsx`, `src/models/plan.test.ts`.
- Docs: `docs/IMPLEMENTACAO.md` (esta seção), `docs/PSP.md` (novo), `README.md`.

---

# Implementação — Fase 4 (Widget insistente + Explorar)

Data: 2026-12-04. Branch local: `main` (commits abaixo). Sem push/PR (não há remote).
Plano: `~/workspace/cafezinho-PLAN.md` §7, Fase 4 (P1-1 + P1-5). Fase 3 acima, neste mesmo arquivo.

## O que foi feito (por item do plano)

### 1. Widget insistente — P1-1
- `WidgetConfig` (1 por criador, opt-in desligado por padrão): frases, frequência com teto, formato, selo, URLs. Migração `20261204230001_fase4_widget_explorar`.
- **Personagem próprio:** uma xícara simpática com falas originais em pt-BR (8 frases padrão, `{nome}` vira o primeiro nome do criador). Nada copiado do Mandolate: nem personagem, nem frases, nem marca — só a mecânica (insistência com limites, configurador, script).
- **Script leve** (`GET /api/widget.js`, JavaScript puro, sem dependências): a tag carrega `data-slug` e descobre a API pelo próprio `src` — funciona atrás do proxy do Next (`/api/widget.js`) ou direto na API. Busca a config pública (`GET /widget/:slug/config`, 200 com `{ enabled: false }` quando desligado/sem Pix), respeita as regras de URL e os limites de frequência (localStorage/sessionStorage no site do criador), mostra o pedido no formato configurado (canto/banner/centro) e abre o mesmo fluxo Pix: valores R$ 3/5/7/10/15/livre, QR Code (imagem de `GET /widget/qr?payload=...`, SVG gerado no backend com `qrcode`), copia-e-cola e "já paguei" (`POST /widget/:slug/supports`, reutiliza o fluxo de apoio). Sem som, sem bloquear a página, fecha fácil, "não mostrar mais" sempre respeitado.
- **Frequência — semântica decidida:** "pedir de novo em N dias" vale **entre visitas** (o fechamento desta visita não conta — senão o "máx por visita" seria inalcançável); dentro da visita manda o intervalo entre pedidos. O início da visita vive em sessionStorage. O agendador distingue bloqueio permanente (desligado, "nunca mais", máx total, máx por visita, N dias) de bloqueio temporário (intervalo) e tenta de novo quando o intervalo passa.
- **CORS aberto** nos endpoints públicos do widget (`widgetCors`, `ACAO: *`): o script roda em sites de terceiros. Achado no caminho: o `cors` global interceptava o preflight OPTIONS e devolvia 204 sem `ACAO` — o POST "já paguei" seria bloqueado no navegador. Há um handler OPTIONS antecipado em `app.ts` para `/api/widget/*`.
- **Limites conservadores padrão:** 1ª aparição 12s, intervalo 45s, máx 2x/visita, voltar em 3 dias, máx total 10x. Validação Zod: até 8 frases de até 140 caracteres, intervalo ≥ 10s, máx/visita ≤ 5, máx total ≤ 50.
- **Configurador no painel** (salvamento próprio em `PUT /me/widget`): frases com escalonamento, frequência, aparência, URLs, **prévia ao vivo** com o QR Code real do criador (clicar na bolinha/barra abre o painel de mentirinha), guias de instalação (código direto, GTM, WordPress, Webflow, Wix, Shopify) com botão copiar código e **teste de URL** (diz se o widget apareceria naquela URL e por quê, para um visitante novo).
- A lógica de decisão (URL + frequência) vive em dois lugares que precisam andar juntos: `backend/src/widget/widgetScript.ts` (a que roda) e `frontend/src/models/widget.ts` (a testada em unidade + usada na página de teste).

### 2. Explorar — P1-5
- `GET /creators/explore?q&category&sort&page`: busca por nome/slug/área, filtro por categoria, ordenação (novos, mais apoiados, perto da meta), paginação de 12. **Elegibilidade (moderação mínima anti-spam):** conta ativa + `discoverable` + Pix configurado + ao menos 1 link de pagamento. Cards com meta ativa e progresso, nº de apoios confirmados e valor, selo Pix verificado — sem e-mail nem segredo. Rota registrada antes de `/creators/:slug`.
- `User`: `category` (9 categorias) + `discoverable` (padrão true); o painel tem seletor de categoria e o checkbox "Aparecer no Explorar"; `explorar` virou slug reservado; exclusão de conta zera os dois campos. Seed da demo: Marina é `ilustracao`.
- Frontend: `/explorar` com busca, chips de categoria, ordenação, paginação e cards que levam à página do criador (para apoiar por lá); links no cabeçalho/rodapé e no sitemap.

### 3. Correções encontradas no caminho
- **Cadeia de migrations quebrada num banco novo:** a migração da Fase 4 nasceu com timestamp `...223822`, que ordena antes da Fase 3 (`...230000`) — num `migrate deploy` limpo, o redefine da Fase 4 criava as colunas da Fase 3 antes dela e o `ADD COLUMN theme` falhava. Renomeada para `...230001` (registro em `dev.db` atualizado junto); `migrate deploy` limpo verificado depois.
- **O smoke em DOM real achou 2 defeitos de lógica** (ver § "Smoke manual"): o N-dias bloqueando o 2º pedido da mesma visita e o agendador desistindo quando o intervalo ainda não tinha passado — corrigidos no script e no modelo TS, com teste novo.

## Testes

- Antes: **150** testes (backend 135 + frontend 15). Depois: **188** testes, todos passando:
  - Backend: **151** (135 + 16 novos: `widget.test.ts` 11, `explore.test.ts` 5) — padrões conservadores, validação da config, config pública ligada/desligada/sem Pix, script servido como JS, QR SVG, "já paguei" via widget com preflight CORS, explorar (elegibilidade, busca, categoria, ordenação, card sem dados sensíveis).
  - Frontend: **37** (15 + 22 novos em `widget.test.ts`) — teto de frequência (todos os limites, incluindo N-dias entre visitas vs. 2º pedido na mesma visita), regras de URL, escalonamento de frases, snippet, guias e página de teste de URL.
- Smoke manual de ponta a ponta (API real em `localhost:3333` + front de produção em `localhost:3000`, banco descartável com seed): login demo → widget da Marina ativado (1s / 10s / 2x por visita / 3 dias / 10x, nunca mostrar `/checkout`) → script servido via proxy do site (`/api/widget.js`) → **DOM real (jsdom)**: bolinha aparece após 1s com selo "1", abre o painel com a frase "Oi! Eu sou a xícara daqui. Que tal pagar um café para Marina?", valores R$ 3/5/7/10/15, QR Code do endpoint, fechar esconde, volta após 10s com a 2ª frase e selo "2", não volta após o máx por visita, nada aparece em `/checkout`, "já paguei" via widget cria o apoio → confirmar no painel → Explorar mostra Marina com 1 café confirmado (R$ 5,00) e a meta "Tablet novo" → `/explorar` e `/marina` servidos com 200, sitemap com `/explorar` e `/marina`.

## Verificação final (tudo verde)

```
npm test                 # backend: 151/151 + frontend: 37/37
npm run build            # backend (tsc) + frontend (next build, 16 rotas, /explorar incluída)
npm run typecheck        # backend + frontend
npm run lint             # backend (oxlint) + frontend (eslint)
```

## O que NÃO foi validado

- **Navegador real**: build/typecheck/lint verdes e smoke por HTTP + jsdom; os fluxos do configurador (editar frase, salvar, copiar código) e da página /explorar não foram clicados manualmente num navegador.
- **Site real de terceiro com o widget instalado**: o script foi executado num DOM real (jsdom) contra a API local, não num site publicado.
- **Pagamento Pix real de ponta a ponta**: como nas fases anteriores — o QR Code é o BR Code validado contra os vetores do BCB, mas nenhum Pix de verdade foi pago.
- **Postgres real**: a migração nova é portátil (só tipos básicos + `CREATE TABLE`), mas nunca rodou em Postgres (sem Docker aqui). O `migrate deploy` limpo foi verificado em SQLite.
- **CI no GitHub**: workflow existente cobre backend + frontend, nunca executado (não há remote).

## Commits

```
5911099 feat(db): Fase 4 — WidgetConfig, categoria e discoverable no perfil
432071f feat(api): Fase 4 — widget insistente (config, script e QR Pix)
a243c1b feat(api): Fase 4 — /explorar (busca, categoria, ordenação, elegibilidade)
baefa9b test(api): Fase 4 — widget (config, frequência, script, QR, CORS) e explorar
e5724cf feat(web): Fase 4 — configurador do widget com prévia, guias e teste de URL
7bd0154 feat(web): Fase 4 — /explorar (vitrine pública de criadores)
07032bc fix(db): Fase 4 — migração renomeada para ordenar depois da Fase 3
4e00089 fix(widget): 'pedir de novo em N dias' só vale entre visitas; agendador espera o intervalo
```

## Arquivos principais criados/alterados

- Backend: `prisma/schema.prisma` + migração `20261204230001_fase4_widget_explorar`, `src/models/{WidgetConfigModel,UserModel}.ts`, `src/services/explore.ts`, `src/controllers/{Widget,Explore}Controller.ts`, `src/middlewares/widgetCors.ts`, `src/widget/widgetScript.ts`, `src/views/CreatorView.ts`, `src/validators/creatorValidators.ts`, `src/utils/{pix,slug}.ts`, `src/routes/index.ts`, `src/app.ts` (preflight do widget), `prisma/seed.ts`, `tests/{widget,explore}.test.ts`, `package.json` (+ `qrcode`).
- Frontend: `src/models/{widget,categories}.ts`, `src/models/widget.test.ts`, `src/models/{entities,payment}.ts`, `src/models/services/creatorService.ts`, `src/viewmodels/{useWidgetViewModel,useDashboardViewModel,useSignupViewModel}.ts`, `src/views/components/{WidgetConfigurator,WidgetPreview}.tsx`, `src/views/screens/{ExploreView,DashboardView,LandingView}.tsx`, `src/views/components/{SiteHeader,SiteFooter}.tsx`, `src/app/{explorar/page,explorar/loading,sitemap}.ts`, `src/models/payment.test.ts`.
- Docs: `docs/IMPLEMENTACAO.md` (esta seção), `README.md`.

---

# Implementação — Fase 3 (Analytics + personalização)

Data: 2026-12-04. Branch local: `main` (commits abaixo). Sem push/PR (não há remote).
Plano: `~/workspace/cafezinho-PLAN.md` §7, Fase 3 (P1-4 + P1-6). Fase 2 acima, neste mesmo arquivo.

## O que foi feito (por item do plano)

### 1. Analytics de verdade — P1-4
- `Event` ganhou `utmSource`, `utmMedium`, `utmCampaign` e `referrer` (migração `20261204230000_fase3_analytics_personalizacao`). Visita, clique e "já paguei" capturam UTM da query + cabeçalho `Referer` (`parseAttribution`); nada de IP/User-Agent guardado — só a origem. O dedupe por visitante/dia da Fase 0 continua valendo, então a mesma visita repetida não infla a série.
- `GET /me/analytics?days=7|30|90` (padrão 30): série diária (visitas, cliques, apoios registrados/confirmados, valor confirmado), totais do período **e do período anterior** (mesmo tamanho, para comparar), conversão por botão (cliques → apoios confirmados, com o Pix direto como linha própria) e por valor, origem (UTM, senão domínio do referrer, senão "Direto") e os 10 apoios confirmados mais recentes com a origem de cada um. Tudo agregado de `Event` + `Support` (`services/analytics.ts`) — sem contadores soltos, zeros quando não há dados.
- `GET /me/analytics/export?days=...`: CSV da série diária (`data,visitas,cliques,apoios_registrados,apoios_confirmados,valor_confirmado_centavos`), download no painel.
- Frontend: `AnalyticsSection` no topo do painel — seletor 7/30/90, 4 cartões com variação vs. período anterior, tabela da série, conversão por botão/valor, origens e últimos apoios com origem, botão "Exportar CSV" (baixa via `httpText`, com o refresh de token do `httpClient`).

### 2. Personalização da página — P1-6
- `User`: `theme` (6 temas: Uva — o visual atual e padrão — Café, Menta, Oceano, Rosa, Grafite; nome + primária/escura/fundo em `frontend/src/models/themes.ts`), `coverUrl` (capa/banner, mesmo upload autenticado do avatar, com remoção do arquivo antigo ao trocar), `layout` (`card` central ou `list` compacta), `coffeeOfDayCents` (valor sugerido, já selecionado na página pública com o selo "Café do dia") e `pixVerified`.
- **Selo "Pix verificado" — critério escolhido:** (a) o criador marca manualmente no painel "Já testei meu Pix" (só permitido com chave Pix configurada — sem Pix, 422), ou (b) automático no primeiro apoio confirmado (`SupportController.decide` → `UserModel.markPixVerified`). Apagar o Pix apaga o selo junto. O selo **não** é verificação de identidade — só diz que aquele Pix já recebeu um apoio de verdade (ou foi testado pelo criador); o texto no painel deixa isso explícito.
- Frontend: seção "Aparência da página" no painel (temas, layout, capa, café do dia, selo) com prévia ao vivo no `CreatorCard` ao lado; página pública aplica o fundo do tema, a capa (ou o gradiente do tema), o layout e o selo ao lado do nome.

### 3. SEO/OG por criador
- `generateMetadata` em `app/[slug]/page.tsx`: título `${nome} — Pague meu Cafezinho`, descrição = bio + meta ativa ("Meta ativa: {título} — R$ X de R$ Y"), Open Graph + Twitter com a foto do criador (URL absoluta). A busca usa `?preview=1` para o crawler não contar como visita.
- `app/sitemap.ts`: rotas públicas + páginas de criadores (`GET /creators`, só slugs — novo endpoint público).
- `loading.tsx` e `error.tsx` na raiz, em `[slug]` e em `/painel` (no Next 16 o erro usa a prop `retry`, conforme a doc instalada).

### 4. Testes de frontend começam aqui
- Vitest 4.1.12 no frontend (`npm test` em `frontend/`, config `vitest.config.ts` com alias `@/`; CI passou a rodar os testes do frontend). 15 testes de modelos puros: `analytics.test.ts` (conversão, variação, CSV), `themes.test.ts` (6 temas, fallback) e `payment.test.ts` (formatação, payload/prévia com personalização). Testes de API dos novos endpoints em `backend/tests/{analytics,personalization}.test.ts` (13 testes).
- **Correções encontradas pelos testes:** `deltaPercent` calculava a variação com fator errado; o `slugify` do frontend não tirava o hífen final, ao contrário do `normalizeSlug` do backend — os dois agora concordam.
- **Instalação do vitest:** `npm i -D vitest` falhou com erro do arborist do npm 10 (`Cannot read properties of null (reading 'edgesOut')`); funcionou com `--legacy-peer-deps`. O lock só ganhou o vitest e deduplicações.

## Testes

- Antes: **122** testes (só backend). Depois: **150** testes, todos passando:
  - Backend: **135** (122 + 13 novos: `analytics.test.ts` 7, `personalization.test.ts` 6).
  - Frontend: **15** (novos: `analytics.test.ts` 6, `themes.test.ts` 3, `payment.test.ts` 6).
- Smoke manual de ponta a ponta (API real + front de produção, banco descartável): login demo → tema Oceano + layout lista + café do dia R$ 7,00 → meta "Tablet novo" R$ 300,00 → apoio R$ 7,00 via `?utm_source=whatsapp` → confirmar → analytics 7d: 1 apoio criado/confirmado, R$ 7,00, origem whatsapp, CSV `2026-12-04,0,0,1,1,700` → selo `pixVerified: true` automático → `/marina` com `og:title`, `og:description` com a meta ativa e `og:image` → `/sitemap.xml` com `/marina`.

## Verificação final (tudo verde)

```
npm test                 # backend: 135/135 + frontend: 15/15
npm run build            # backend (tsc) + frontend (next build, 15 rotas)
npm run typecheck        # backend + frontend (por pacote; o root não tem esse script)
npm run lint             # backend (oxlint) + frontend (eslint)
```

## O que NÃO foi validado

- **Navegador real**: build/typecheck/lint verdes e smoke por HTTP; os fluxos de analytics/aparência não foram clicados manualmente num navegador.
- **WhatsApp real**: as meta tags foram conferidas no HTML servido (título, descrição com meta, `og:image`); o cartão de prévia do WhatsApp em si não foi visto.
- **Postgres real**: a migração nova é portátil (só `ALTER TABLE` com tipos básicos), mas nunca rodou em Postgres (sem Docker aqui).
- **CI no GitHub**: workflow atualizado com o passo de testes do frontend, nunca executado (não há remote).

## Commits

```
8424ba1 feat(db): Fase 3 — tema/capa/layout/café do dia/selo verificado e UTM+referrer em Event
5eeba11 feat(api): Fase 3 — analytics (série, conversão, origem, CSV), UTM/referrer e personalização
c3ba497 test(api): Fase 3 — analytics (série, origem, CSV) e personalização (tema, selo)
c633d5b feat(web): Fase 3 — analytics no painel (série, conversão, origem, CSV) e personalização (temas, capa, layout, café do dia, selo)
d9642b1 feat(web): Fase 3 — SEO/OG por criador (generateMetadata), sitemap e loading/error
185d615 test(web): Fase 3 — vitest no frontend (analytics, temas, pagamento) + CI
```

## Arquivos principais criados/alterados

- Backend: `prisma/schema.prisma` + migração `20261204230000_fase3_analytics_personalizacao`, `src/services/analytics.ts`, `src/utils/attribution.ts`, `src/controllers/{Analytics,Creator,Support,Profile}Controller.ts`, `src/models/{Event,Support,User}Model.ts`, `src/validators/creatorValidators.ts` (THEME_IDS, LAYOUT_IDS, personalização), `src/views/CreatorView.ts`, `src/routes/index.ts`, `tests/{analytics,personalization}.test.ts`.
- Frontend: `src/models/{themes,analytics}.ts`, `src/models/{entities,payment}.ts`, `src/models/services/{creatorService,httpClient}.ts` (`httpText`), `src/viewmodels/useDashboardViewModel.ts`, `src/views/components/{AnalyticsSection,AppearanceEditor}.tsx`, `src/views/components/{CreatorCard,PixSupport}.tsx`, `src/views/screens/{Dashboard,PublicProfile}View.tsx`, `src/app/{[slug]/page,sitemap,loading,error,[slug]/loading,[slug]/error,painel/loading,painel/error}.tsx`, `vitest.config.ts`, `src/models/{analytics,themes,payment}.test.ts`, `.github/workflows/ci.yml`, `package.json` (raiz + frontend).
- Docs: `docs/IMPLEMENTACAO.md` (esta seção), `README.md`.

---

# Implementação — Fase 2 (Metas + mensagens + notificações)

Data: 2026-12-04. Branch local: `main` (commits abaixo). Sem push/PR (não há remote).
Plano: `~/workspace/cafezinho-PLAN.md` §7, Fase 2 (P0-3 + P0-4 + P0-5). Fase 1 acima, neste mesmo arquivo.

## O que foi feito (por item do plano)

### 1. Metas (Goal) — P0-3
- `Goal` (título, alvo em centavos, prazo e imagem opcionais, status `active | completed | archived`); `Support.goalId` virou relação real (apagar a meta desvincula os apoios, não os apaga). Migração `20261204221426_fase2_metas_mensagens_notificacoes`.
- CRUD do criador (`GET/POST/PATCH/DELETE /me/goals`) + lista pública (`GET /creators/:slug/goals`, só ativas e concluídas). O progresso é calculado na hora a partir dos apoios **confirmados** vinculados — nunca um contador guardado; pendentes e rejeitados não somam.
- **Regra de plano:** `User.plan` (`free` por padrão; Pro = ilimitadas, cobrança na Fase 5). Free = 1 meta ativa — a 2ª criação e a reativação com outra ativa são recusadas com 403. Meta concluída não conta no limite.
- **Meta batida → celebração:** ao confirmar o apoio que atinge o alvo, a meta vira `completed` sozinha (`GoalModel.completeIfReached`, idempotente) e aparece como "Meta batida!" na página pública. Se o criador aumentar o alvo de uma meta concluída acima do arrecadado, ela volta a ativa; baixar o alvo abaixo do arrecadado conclui na edição.
- Frontend: `GoalsManager` no painel (criar/editar/arquivar/reativar/apagar, com o limite do Free visível) e `PublicGoalCard` na página pública (barra + prazo + celebração). O "já paguei" tem seletor de meta — o café soma na meta escolhida.

### 2. Mensagens de apoio + agradecimento — P0-4
- Limite de **140 caracteres** validado nos dois lados (Zod no backend, `maxLength` + contador + validação no envio no frontend).
- **Mural público opt-in completo:** o `PublicSupportsFeed` já existia; agora mostra também o agradecimento do criador abaixo de cada mensagem, e o criador pode ocultar/exibir qualquer mensagem (`PATCH /me/supports/:id/visibility`) — ocultar tira do mural, exibir traz de volta.
- **Agradecimento em 1 clique** (`POST /me/supports/:id/thank`, só para apoio confirmado): sem mensagem, usa o texto pronto "Obrigado pelo café! Você fez meu dia."; com texto próprio (máx. 140), registra o texto. Registrado no apoio como `thankedAt`/`thankMessage`; agradecer de novo atualiza o texto. O mural público exibe o agradecimento.

### 3. E-mail transacional (mock) — P0-5
- O mailer de log da Fase 0 evoluiu para um serviço com interface clara (`Mailer.send({ to, subject, text })`) + **implementação mock com outbox em arquivo**: cada e-mail vira uma linha JSON em `backend/outbox/emails.jsonl` (gitignore) para inspeção em dev — **nenhum e-mail real é enviado, nenhuma credencial existe**. Em produção o outbox guarda só `to` + `subject` (nunca o corpo, que pode conter token). Caminho configurável por `MAIL_OUTBOX_PATH`.
- Templates puros em `src/services/notifications.ts`: **apoio recebido** (ao confirmar o apoio), **meta batida** (quando a meta completa) e **resumo semanal** (opt-in `weeklySummary` no perfil; `npm run weekly-summary` envia o balanço dos últimos 7 dias só para quem optou e só quando há algo para contar). O envio nunca quebra o fluxo principal (`sendSafely`: falha vira só log).
- `docs/EMAIL.md` documenta o mock, a lista de e-mails, o resumo semanal e como plugar um provedor real (exemplo com Resend + onde trocar a implementação).

### 4. Landing sem números fictícios
- Removidos os apoiadores inventados (Ana/Lucas/Bia/Rafa), o "+38 apoios neste mês" e os "1284 visitas / 312 cliques" fixos. Os passos do "Como funciona" passaram a descrever o fluxo Pix direto, e os cartões falam de metas/mensagens/agradecimento (sem números).
- No lugar: **demonstração interativa** (`LandingDemo`) — monte um café sem criar conta: valor, nome, mensagem de até 140 caracteres, meta de exemplo e mural local, tudo só no navegador e marcado como simulação ("nenhum pagamento acontece de verdade"). A meta e o mural começam vazios e só andam com o que o visitante simular.

## Testes

- Antes: **91** testes. Depois: **122** testes, 9 arquivos, todos passando:
  - `goals.test.ts` (14): CRUD, gate Free, progresso só com confirmados, meta batida automática, arquivar/reativar, alvo menor que o arrecadado conclui / maior reabre, apagar desvincula apoios, auth e isolamento entre criadores.
  - `thanks.test.ts` (8): limite de 140 caracteres, agradecimento em 1 clique (texto pronto/próprio, só confirmado), mural com agradecimento, ocultar/exibir.
  - `notifications.test.ts` (9): templates puros, outbox real no fluxo (apoio recebido ao confirmar, meta batida com 2 apoios), resumo semanal só para opt-in com atividade, e guarda da landing sem números/apoiadores inventados.
- Smoke manual de ponta a ponta (API real + front de produção, banco descartável): login demo → meta "Microfone novo" R$ 10,00 → 2 apoios de R$ 5,00 com meta → barra 0% → 50% (após 1ª confirmação) → 100% + `completed` (após 2ª) → outbox com 2 e-mails "Você recebeu R$ 5,00" + 1 "Meta batida" → agradecimento em 1 clique → mural com mensagens + agradecimento → ocultar a mensagem do 2º apoio tira do mural. Landing servida sem números fictícios e com a demonstração.

## Verificação final (tudo verde)

```
npm test                 # backend: 122/122
npm run build            # backend (tsc) + frontend (next build, 14 rotas)
npm run typecheck        # backend + frontend
npm run lint             # backend (oxlint) + frontend (eslint)
```

## O que NÃO foi validado

- **Pagamento Pix real de ponta a ponta**: como na Fase 1 — o QR Code foi validado contra os vetores do BCB, mas nenhum Pix de verdade foi pago.
- **E-mail real**: tudo é mock com outbox; nenhum e-mail saiu de verdade. O provedor real (Resend/SES) ainda não existe.
- **Navegador real**: build/typecheck/lint verdes e smoke por HTTP; os fluxos de meta/agradecimento/demonstração não foram clicados manualmente num navegador.
- **Postgres real**: a migração nova é portátil (só tipos básicos), mas nunca rodou em Postgres (sem Docker aqui).
- **Resumo semanal agendado**: o script existe e foi testado por chamada direta; nenhum agendador (cron/Actions) está rodando de verdade.

## Commits

```
90553f8 feat(db): Fase 2 — Goal, plano, agradecimento e resumo semanal
9e43966 feat(api): Fase 2 — CRUD de metas com progresso e gate do plano Free
f5d8883 feat(api): Fase 2 — agradecimento em 1 clique e ocultar/exibir mensagem
0ff7224 feat(api): Fase 2 — mailer com outbox em arquivo e notificações
5124485 feat(web): Fase 2 — metas, mural e agradecimento no painel e na página pública
5f070d7 feat(web): Fase 2 — landing sem números fictícios + demonstração interativa
15ae3ec test(api): Fase 2 — metas, mensagens, agradecimento, mural e e-mails
```

## Arquivos principais criados/alterados

- Backend: `prisma/schema.prisma` + migração `20261204221426_fase2_metas_mensagens_notificacoes`, `src/models/GoalModel.ts`, `src/models/SupportModel.ts` (thank + visibilidade), `src/models/UserModel.ts` (soft delete apaga metas), `src/controllers/{Goal,Support,Profile}Controller.ts`, `src/services/{mailer,notifications}.ts`, `src/scripts/sendWeeklySummary.ts`, `src/validators/creatorValidators.ts`, `src/views/CreatorView.ts` (GoalView, plan/weeklySummary, thankedAt/thankMessage), `src/routes/index.ts`, `src/config/env.ts` (MAIL_OUTBOX_PATH), `backend/.env.example`, `tests/{goals,thanks,notifications}.test.ts`.
- Frontend: `src/models/entities.ts` (Goal, plan, weeklySummary, thankedAt/thankMessage), `src/models/services/creatorService.ts`, `src/models/payment.ts`, `src/viewmodels/{usePublicProfile,useDashboard}ViewModel.ts`, `src/views/components/{GoalProgress,GoalsManager,LandingDemo}.tsx`, `src/views/components/{PixSupport,SupportsFeed}.tsx`, `src/views/screens/{PublicProfile,Dashboard,Landing}View.tsx`.
- Docs: `docs/IMPLEMENTACAO.md` (esta seção), `docs/EMAIL.md` (novo), `README.md`.

---

# Implementação — Fase 1 (Pix + confirmação)

Data: 2026-12-04. Branch local: `main` (commits abaixo). Sem push/PR (não há remote).
Plano: `~/workspace/cafezinho-PLAN.md` §7, Fase 1 (P0-1 + P0-2). Fase 0 acima, neste mesmo arquivo.

## O que foi feito (por item do plano)

### 1. Pix no perfil do criador (P0-1)
- `User`: `pixKey`, `pixKeyType` (`cpf | cnpj | email | phone | random`), `pixName`, `pixCity` e `showSupports` (mural público ligado por padrão).
- Validação por tipo nos dois lados (mesmas regras): CPF/CNPJ com dígitos verificadores, e-mail, telefone (10/11 dígitos, com ou sem +55) e aleatória (UUID). O tipo é detectado sozinho quando não informado; a chave é normalizada para o formato do BR Code (só dígitos / +55 / minúsculo / UUID com hífens).
- Cadastro (passo 3, opcional, com QR de teste ao vivo) e painel aceitam o Pix; apagar a chave limpa nome/cidade/tipo junto. Seed do perfil demo (`/marina`) já vem com Pix (chave aleatória fictícia).
- A chave Pix é pública por natureza (vai no QR Code) e aparece em `GET /creators/:slug`.

### 2. BR Code + QR Code
- `frontend/src/models/pix.ts`: payload EMV gerado no cliente a partir de chave + valor + nome + cidade — GUI `br.gov.bcb.pix`, MCC `0000`, moeda `986`, país `BR`, nome (máx. 25) e cidade (máx. 15) sem acento e com case preservado, txid `***`, CRC16-CCITT (poly `0x1021`, init `0xFFFF`) no campo 63.
- **Vetores conhecidos**: reproduz byte a byte os dois exemplos do Manual de Padrões do BCB (§1.5.4) — sem valor (CRC `1D3D`) e com R$ 25,90 / São Paulo (CRC `9AF0`) — e o CRC16 contra o valor de referência (`"123456789"` → `0x29B1`). O CRC foi conferido por cálculo independente (Python) antes de virar teste.
- Página pública: valores R$ 3/5/7/10/15/livre (o campo livre aceita a partir de R$ 1,00), QR Code renderizado com `qrcode` e botão "copiar código" (Pix copia e cola).
- **Decisão:** o payload é gerado no cliente (uma única implementação, em `frontend/src/models/pix.ts`) e coberto pelos testes do backend, que importam esse arquivo — nada de duplicar o EMV no servidor. O backend valida e normaliza a chave ao salvar.

### 3. Apoios — Supporter / Support (P0-2)
- `Supporter` (nome/e-mail opcionais, reutilizado por nome+e-mail) e `Support` (`amountCents`, mensagem até 140 caracteres, `status pending | confirmed | failed`, `source pix_direct`, `paymentLinkId`, `goalId` preparado para a Fase 2, `showPublic`, `idempotencyKey` única).
- Fluxo "já paguei" (`POST /creators/:slug/supports`, público, sem conta): o apoio nasce `pending`. Reenvio com a mesma `idempotencyKey` devolve o apoio original sem duplicar (200 + `duplicate: true`).
- Feed do criador (`GET /me/supports`) e confirmação (`PATCH /me/supports/:id` com `confirmed | failed`): só sai de `pending` — apoio já decidido não muda, e outro criador não decide. Feed público (`GET /creators/:slug/supports`): só `confirmed` + `showPublic` + `showSupports` do criador.
- **Regra de ouro mantida:** nada processa pagamento — o Pix acontece no banco do apoiador, fora da plataforma. O apoio é `pending` até o criador confirmar que o Pix caiu; só `confirmed` soma em "recebido" (`stats.supports`: quantidade, total em centavos e pendentes). Nenhuma tela promete "pagamento confirmado na hora".

### 4. Eventos no lugar dos contadores
- Nova tabela `Event` (`view | click | support_created | support_confirmed`, com `creatorId`, `paymentLinkId?`, `supportId?`). `User.views` e `PaymentLink.clicks` foram removidos: as estatísticas do painel passam a agregar `Event` (+ `Support`).
- Migração `20261204220500_fase1_pix_supports` faz o backfill antes de remover as colunas: 1 evento por visita/clique contado, com a data do criador/link (aproximação — antes não havia série), via CTE recursiva (teto de 100.000 por contador). Verificado numa cópia do `dev.db` (3 visitas + 2+1 cliques preservados). O trecho de backfill usa `randomblob()`/`hex()` do SQLite — o baseline Postgres (`docs/POSTGRES.md`) precisa do equivalente (`gen_random_uuid()`).
- Dedupe por visitante/dia (Fase 0) continua valendo para visitas e cliques. Correção junto: editar os links de pagamento preserva o id do link com a mesma URL, para o histórico de cliques não se perder na edição.

### 5. Frontend
- Página pública: `PixSupport` (valores, QR, copia-e-cola, "já paguei") + mural "Últimos cafés" (`PublicSupportsFeed`); sem Pix configurado, a página segue só com os botões de link.
- Painel: seção "Pix direto" (`PixFields`, com detecção de tipo e prévia do QR), card de apoios confirmados (R$ + nº de cafés + pendentes), seção "Apoios recebidos" (`SupportsFeed`) com confirmar/não recebi, e o mural pode ser desligado.
- Cadastro: passo opcional "sua chave Pix" com QR de teste ao vivo.
- `POSTGRES.md`/`DEPLOY.md` não mudaram: a migração nova é SQLite como as anteriores; o backfill é o único trecho específico do SQLite (ver §4).

## Testes

- Antes: **32** testes. Depois: **91** testes, 6 arquivos, todos passando:
  - `pix.test.ts` (44): vetores oficiais do BCB, CRC de referência, validação de chave por tipo (cliente e backend concordam), detecção de tipo, normalização.
  - `supports.test.ts` (15): Pix no cadastro/página pública, detecção/limpeza do Pix, já paguei, anti-duplicação (sequencial e simultânea), feed público só após confirmação, rejeição, consentimento de exibição, anônimo, auth.
  - `api.test.ts` (11), `auth.test.ts` (13), `lgpd.test.ts` (3), `anti-abuse.test.ts` (5): atualizados onde o formato de `stats` mudou (agora inclui `supports`); o teste de "editar perfil mantendo cliques" passou a cobrir a preservação do id do link.
- Smoke manual de ponta a ponta (API real + front de produção, banco de dev migrado): login demo → salvar Pix (CPF) → página pública com Pix → apoio R$ 7,00 pendente → confirmar → feed público com o apoio → `stats.supports = { confirmedCount: 1, confirmedAmountCents: 700 }` → reenvio idempotente (`duplicate: true`). Páginas `/`, `/marina`, `/painel`, `/cadastro` retornam 200 e o proxy `/api` do front responde.

## Verificação final (tudo verde)

```
npm test                 # backend: 91/91
npm run build            # backend (tsc) + frontend (next build, 14 rotas)
npm run typecheck        # backend + frontend
npm run lint             # backend (oxlint) + frontend (eslint)
```

## O que NÃO foi validado

- **Pagamento Pix real de ponta a ponta**: o QR Code foi validado contra os vetores oficiais do BCB, mas nenhum Pix de verdade foi pago com a chave de teste nem escaneado num app de banco real. Validar com uma chave real do criador antes de divulgar a página.
- **Postgres real**: a migração nova nunca rodou em Postgres (sem Docker aqui); o backfill usa funções do SQLite e precisa do equivalente no baseline Postgres.
- **Navegador real**: build/typecheck/lint verdes e smoke por HTTP; o fluxo de QR/copiar/"já paguei" não foi clicado manualmente num navegador.
- **Concorrência**: idempotência testada sequencialmente; dois "já paguei" simultâneos com a mesma chave dependem da constraint única (segunda escrita falha com P2002 — o controller não trata esse caso como duplicata; ver pendência abaixo).

## Pendências conhecidas (para a Fase 2 ou um fix pequeno)

- `docs/POSTGRES.md` ainda não documenta o equivalente do backfill em Postgres.

## Commits

```
8598780 feat(db): Fase 1 — tabelas Supporter/Support/Event, campos Pix e backfill de views/clicks
f9137e5 feat(api): Fase 1 — Pix no perfil, apoios e eventos
cdb8054 test(api): Fase 1 — BR Code com vetores oficiais, fluxo de apoio e feed
9941e95 feat(web): Fase 1 — QR Code Pix, já paguei e feed de apoios
```

## Arquivos principais criados/alterados

- Backend: `prisma/schema.prisma` + migração `20261204220500_fase1_pix_supports`, `src/utils/pix.ts`, `src/models/{Event,Support}Model.ts`, `src/models/UserModel.ts`, `src/models/PaymentLinkModel.ts`, `src/services/creatorStats.ts`, `src/controllers/{Support,Creator,Profile,Auth}Controller.ts`, `src/validators/creatorValidators.ts`, `src/views/CreatorView.ts`, `src/routes/index.ts`, `prisma/seed.ts`, `tests/{pix,supports}.test.ts`.
- Frontend: `src/models/pix.ts`, `src/models/{entities,payment}.ts`, `src/models/services/creatorService.ts`, `src/viewmodels/{usePublicProfile,useDashboard,useSignup}ViewModel.ts`, `src/views/components/{PixSupport,PixFields,SupportsFeed}.tsx`, `src/views/screens/{PublicProfile,Dashboard,Signup,Landing}View.tsx`, `package.json` (+ `qrcode`).

---

# Implementação — Fase 0 (Fundamentos)

Data: 2026-12-04. Branch local: `main` (commits abaixo). Sem push/PR (não há remote).
Plano: `~/workspace/cafezinho-PLAN.md` §7, Fase 0.

## O que foi feito (por item do plano)

### 1. Postgres
- `docker-compose.yml`: stack `db` (Postgres 16) + `api` + `web` para dev/staging.
- `docker-compose.staging.yml`: overlay de produção (JWT_SECRET obrigatório, sem expor o Postgres).
- Schema Prisma preparado: só usa tipos portáteis (`String`/`Int`/`DateTime`/`cuid()`).
- **Decisão:** provider dinâmico via env **não é viável** — o Prisma 6.19 não aceita
  `provider = env("DATABASE_PROVIDER")` (`prisma validate` falha; testado).
  SQLite continua o padrão de dev/teste; a troca está documentada em
  `docs/POSTGRES.md` (baseline Postgres via `migrate diff` + `migrate resolve`,
  e `prisma db push` como bootstrap de staging no compose).
- Seed ajustado: recusa rodar com `NODE_ENV=production` (a senha demo é pública);
  `termsVersion` registrado no seed.

### 2. CI
- `.github/workflows/ci.yml`: backend (typecheck, lint, testes, build) e
  frontend (typecheck, lint, build) no Node 24, em push para `main` e PRs.
- Lint do backend é o **oxlint** (ver decisão abaixo).

### 3. Auth
- Access token JWT curto: **15 min** (`JWT_EXPIRES_IN`, padrão `15m`).
- Refresh token opaco em **cookie HttpOnly** (`SameSite=Lax`, `Secure` em produção,
  path `/api/auth`), com **rotação** a cada uso e **revogação**
  (tabela `RefreshToken`, só o hash SHA-256 guardado).
- Verificação de e-mail e recuperação de senha por token de uso único
  (tabela `VerificationToken`, expiração 24h / 60min, só o hash guardado).
  E-mail via **mailer de log (mock)** — nenhum e-mail real é enviado; a interface
  `Mailer` já existe para o provedor transacional da Fase 2.
- Troca de senha (`POST /auth/change-password`) revoga todas as sessões e
  invalida access tokens antigos (`passwordChangedAt` vs `iat` do JWT).
- Recuperação não revela se o e-mail existe (resposta idêntica).
- Senha mínima subiu de 6 para **8 caracteres**.
- Rotas: `POST /auth/register|login|refresh|logout|verify-email|resend-verification|forgot-password|reset-password|change-password`.
- Frontend: `httpClient` envia o cookie e renova o access token sozinho ao
  receber 401; logout revoga no servidor; páginas `/esqueci-senha`,
  `/redefinir-senha`, `/verificar-email`; banner de e-mail não verificado no painel.

### 4. Upload autenticado + limpeza de órfãos
- `POST /uploads` agora exige auth (S4 corrigido).
- Troca de avatar apaga o arquivo antigo; limpeza periódica (1x/hora, margem
  de 1h) remove órfãos do disco (`services/cleanup.ts`, `cleanupOrphanUploads`).

### 5. Rate limit + anti-inflação
- Login: 10 tentativas/15 min **por IP+e-mail** (não trava um IP compartilhado
  por causa de um e-mail). Auth/upload: 50/15 min por IP. Rotas públicas:
  300/min por IP (teto anti-flood).
- Visitas e cliques: dedupe por visitante/dia via hash
  (`sha256(alvo + dia + IP + User-Agent)`, tabela `EventDedupe`) — **nenhum IP
  cru é guardado**. Repetir a visita/click no mesmo dia não conta de novo.

### 6. LGPD
- `GET /me/export`: JSON com perfil, redes, links, visitas/cliques e
  `termsVersion` — sem `passwordHash` e sem tokens.
- `DELETE /me`: pede a senha, anonimiza (e-mail/slug viram `deleted-<id>`,
  nome/bio zerados, links apagados, senha inutilizada), revoga sessões e
  libera o slug. Linha permanece com `deletedAt` (soft delete).
- Aceite versionado: `termsVersion` (`"1.0"`, via `TERMS_VERSION`) gravado
  no registro e devolvido em `/me`.

### 7. Deploy
- `backend/Dockerfile` + `docker-entrypoint.sh` (migrate deploy em SQLite,
  `db push` como bootstrap em Postgres) e `frontend/Dockerfile` multi-stage.
- Guia em `docs/DEPLOY.md` (staging via compose, produção VPS/PaaS, envs) e
  backup documentado (`pg_dump` diário + restore, uploads em tar, retenção 7 dias).

### 8. Logs e saúde
- `GET /health` real: responde `ok` só se o banco responder (`SELECT 1`),
  503 caso contrário.
- Logger estruturado (`utils/logger.ts`): JSON por linha em produção, com
  **redaction** de senha/token/authorization/cookie; stack só fora de produção.
  `console.error` com stack foi removido do `errorHandler`.

### Correções extras no caminho
- `RootLayout` usava `LayoutProps<"/">` (tipo gerado no build) e quebrava
  `tsc --noEmit` sem `.next/` — trocado por `{ children: React.ReactNode }`.
- Script `typecheck` adicionado ao frontend (`tsc --noEmit`).

## Decisões técnicas

| Decisão | Por quê |
|---|---|
| oxlint em vez de typescript-eslint no backend | typescript-eslint 8 **não suporta TS 7** (o backend usa TS 7.0.2); oxlint tem parser próprio e passou limpo |
| `db push` no compose de staging | As migrations atuais são SQLite; gerar migrations Postgres versionadas exige um Postgres real (ver POSTGRES.md) |
| Mailer de log na Fase 0 | Sem provedor/conta real; o fluxo (token → link → verificação) já é o final, só falta trocar a implementação |
| Dedupe por hash, sem tabela de eventos | A tabela `Event` completa (série temporal) é da Fase 1; o dedupe resolve a inflação agora sem mudar o modelo |
| `passwordChangedAt` + `iat` | Fecha a janela de 15 min do access token após troca de senha, sem lista de revogação de JWT |
| Access token continua em `localStorage` no front | O segredo longo (refresh) está no cookie HttpOnly; o access vive 15 min e é renovado sozinho |

## Testes

- Antes: **10** testes (`backend/tests/api.test.ts`).
- Depois: **32** testes, 4 arquivos, todos passando:
  - `api.test.ts` (11): fluxo original + upload exige auth.
  - `auth.test.ts` (13): cookie HttpOnly, rotação, logout, verificação (uso único/expirado), reenvio, forgot/reset (sem enumeração), troca de senha (invalida token antigo), rate limit de login.
  - `lgpd.test.ts` (3): export sem segredos, exclusão (anonimiza, libera slug, bloqueia login).
  - `anti-abuse.test.ts` (5): dedupe de visita/clique, health real, troca de avatar apaga o antigo, limpeza de órfãos.
- Smoke manual de ponta a ponta (API real em `localhost:3334`, banco descartável):
  registro → cookie de refresh → verificação por link do log → refresh com rotação →
  troca de senha (token antigo 401) → login novo → export → exclusão (login 401,
  página 404, slug livre). Tudo passou; `exp - iat` do JWT = 900s (15 min).

## Verificação final (tudo verde)

```
npm test                 # backend: 32/32
npm run build            # backend (tsc) + frontend (next build, 14 rotas)
npm run typecheck        # backend + frontend
npm run lint             # backend (oxlint) + frontend (eslint)
```

## O que NÃO foi validado

- **Postgres real**: sem Docker/Postgres nesta VM — compose, Dockerfiles e o
  procedimento de `docs/POSTGRES.md` nunca foram executados. Validar no
  primeiro staging com Docker.
- **CI no GitHub**: workflow criado, nunca executado (não há remote).
- **E-mail real**: verificação/recuperação usam o mailer de log; nenhum e-mail
  sai de verdade até a Fase 2.
- **Docker build**: Dockerfiles escritos e revisados, nunca construídos aqui.
- **Concorrência/carga**: dedupe testado sequencialmente; dois cliques
  simultâneos do mesmo visitante não foram testados sob carga.
- **Frontend em navegador real**: build/typecheck/lint verdes; o fluxo de
  refresh automático no navegador não foi clicado manualmente (só via API).
- **Acessibilidade/responsivo** das 3 páginas novas: seguem o padrão visual
  existente, sem revisão dedicada.

## Commits

```
b7bf193 feat(db): Fase 0 — RefreshToken, VerificationToken, EventDedupe e campos LGPD
43f1cc0 feat(auth): refresh token HttpOnly + revogação, verificação de e-mail, recuperação e troca de senha
555df7f test(api): cobertura da Fase 0 — refresh/verify/reset/senha, LGPD, dedupe e uploads
9c8d0ed feat(infra): CI (GitHub Actions), Dockerfiles e compose com Postgres
a77da9b feat(web): refresh automático, recuperação/verificação de e-mail e seção Conta
```

## Arquivos principais criados/alterados

- Backend: `prisma/schema.prisma` + 2 migrations, `src/config/env.ts`,
  `src/utils/{logger,crypto,cookies}.ts`, `src/services/{mailer,cleanup}.ts`,
  `src/models/{RefreshToken,VerificationToken,EventDedupe}Model.ts`,
  `src/models/UserModel.ts`, `src/controllers/{Auth,Profile,Creator}Controller.ts`,
  `src/middlewares/{auth,rateLimit,errorHandler,upload}.ts`,
  `src/routes/index.ts`, `src/app.ts`, `src/server.ts`, `prisma/seed.ts`,
  `tests/{auth,lgpd,anti-abuse}.test.ts`, `backend/Dockerfile`,
  `backend/docker-entrypoint.sh`.
- Frontend: `src/models/services/{httpClient,authService}.ts`,
  `src/viewmodels/{useForgotPassword,useResetPassword,useVerifyEmail,useAccount}ViewModel.ts`,
  `src/views/screens/{ForgotPassword,ResetPassword,VerifyEmail}View.tsx`,
  `src/views/components/AccountSection.tsx`, `src/app/{esqueci-senha,redefinir-senha,verificar-email}/page.tsx`,
  `src/views/screens/{Login,Dashboard}View.tsx`.
- Repo: `.github/workflows/ci.yml`, `docker-compose.yml`,
  `docker-compose.staging.yml`, `docs/{IMPLEMENTACAO,POSTGRES,DEPLOY}.md`.
