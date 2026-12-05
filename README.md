# ☕ Cafezinho

Plataforma para criadores receberem apoio do público por meio de links de pagamento/PIX — inspirada no mepagaumcafe.com.br, com visual mais leve e um fluxo de cadastro mais simples.

- **Página pública** `/:slug` com foto, bio, redes sociais e até 3 botões de pagamento.
- **Pix direto com QR Code**: o criador cadastra a chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória) e a página gera o QR Code (BR Code, padrão do Banco Central) com valores R$ 3/5/7/10/15 ou livre, mais o botão "copiar código". O apoiador paga no app do banco e avisa com "já paguei" (nome e mensagem opcionais, sem criar conta); o criador confirma o recebimento no painel e o apoio aparece no mural "Últimos cafés".
- **Metas com barra de progresso**: o criador cria metas (título, valor-alvo, prazo e imagem opcionais) e os apoios confirmados somam na barra pública; a meta é concluída sozinha quando bate o alvo. Plano Free: 1 meta ativa; Pro: ilimitadas.
- **Mensagens e agradecimento**: o apoiador deixa nome + mensagem (máx. 140 caracteres); o criador agradece em 1 clique (texto pronto ou próprio) e pode ocultar/exibir mensagens no mural público.
- **Analytics de verdade**: série diária (visitas, cliques, apoios confirmados), conversão por botão e por valor, origem (UTM/referrer) e comparativo com o período anterior — tudo agregado da tabela de eventos, sem números inventados — com exportação CSV. O criador vê de onde veio cada apoio.
- **Personalização da página**: 6 temas de cor, capa/banner, layout (cartão central ou lista de links), "café do dia" (valor sugerido em destaque) e selo "Pix verificado" (manual, após testar o Pix, ou automático no primeiro apoio confirmado).
- **SEO/OG por criador**: o link da página no WhatsApp mostra foto, nome e meta ativa; sitemap com as páginas dos criadores.
- **Widget insistente para o seu site**: a xícara do Cafezinho pede um café no site do próprio criador — script leve (`/api/widget.js`), com frases editáveis que escalonam (até 8 tentativas), frequência com teto (1ª aparição em 12s, máx. 2x por visita, volta em 3 dias, máx. 10x no total), formato canto/banner/centro e regras de URL (onde mostrar / nunca mostrar). O pedido abre o mesmo fluxo Pix (valores, QR Code, copia-e-cola e "já paguei"). Sem som, sem bloquear a página, fecha fácil. Configurador no painel com prévia ao vivo, guias de instalação (código direto, GTM, WordPress, Webflow, Wix, Shopify) e teste de URL.
- **Explorar criadores**: vitrine pública em `/explorar` — busca por nome/slug/área, categorias (ilustração, música, vídeo, escrita, educação, podcast...), ordenação (novos, mais apoiados, perto da meta) e cards com meta, progresso e apoios confirmados. Só aparecem criadores com perfil completo + Pix configurado que optaram por aparecer.
- **Café todo mês (recorrência, Pro)**: o criador define até 3 planos mensais (ex.: R$ 5 / R$ 10 / R$ 25, com nome e benefícios); o apoiador assina sem criar conta (nome + e-mail) e, no modo direto, recebe um lembrete mensal por e-mail com o link Pix — **sem cobrança automática**. Gestão no painel (assinantes, pausar/retomar/cancelar) e cancelamento em 1 clique pelo apoiador (link com token, `/assinatura/:token/cancelar`).
- **PSP opcional (simulação, opt-in)**: interface de PSP (`services/psp.ts`) + implementação mock que simula o ciclo completo — cobrança criada → webhook simulado (`POST /webhooks/psp`, HMAC-SHA256) → apoio confirmado automaticamente como receita confirmada. O painel separa a receita confirmada via PSP da confirmada manualmente. Modo direto continua existindo, gratuito e intacto. Escolha documentada (Mercado Pago) em `docs/PSP.md` — sem chaves reais.
- **Plano Pro (R$ 19/mês, mock)**: upgrade/downgrade sem cobrança real (a cobrança real virá via PSP quando houver chaves). Gates: widget, recorrência, analytics completo + CSV, temas/capa e resumo semanal são Pro; Free fica com 1 meta ativa e 7 dias de analytics. Seção Plano no painel mostra o plano atual, os limites e o que o Pro libera.
- **Gamificação do apoiador**: selos automáticos — "Primeiro café", "5 cafés", "10 cafés" e "Apoiador do mês" — ranking de apoiadores e streak de meses consecutivos com apoio. O ranking e os selos públicos só incluem quem consentiu exibir o apoio; no mural, cada apoio mostra os selos do apoiador.
- **Agradecimento automático**: o criador liga e edita a mensagem de agradecimento (com `{nome}` e `{valor}`) e todo apoio confirmado já sai agradecido — na confirmação manual e no webhook do PSP. Cada apoio confirmado e consentido gera um **cartão de agradecimento** (imagem 1080×1080) pronto para compartilhar no WhatsApp/Instagram.
- **Conteúdo exclusivo para apoiadores (Pro)**: o criador cadastra um conteúdo (título, descrição, link/arquivo) liberado após apoio confirmado, entregue por **link com token** (expiração e limite de usos, sem login do apoiador) em `/conteudo/[token]`.
- **Campanhas e eventos**: campanha coletiva com título, valor-alvo, data de fim e imagem opcional; página pública `/campanha/[id]` com barra de progresso e contagem regressiva; ao fim, o resultado (atingida/não atingida) fica registrado e o criador recebe o e-mail "Campanha batida" uma única vez, quando o alvo é cruzado.
- **Integrações**: webhook do criador — até 5 URLs com eventos `support_confirmed`, `goal_reached` e `subscription_created`, POST JSON assinado com HMAC-SHA256 (`x-cafezinho-signature`), segredo mostrado uma única vez — e **overlay para OBS/Streamlabs** (`/creators/:slug/overlay`, HTML com atualização automática ou JSON) com os últimos apoios confirmados. Guia no painel.
- **PWA**: manifest, ícones 192/512 (incluindo maskable), service worker com cache do app shell e meta tags — dá para "adicionar à tela inicial" na página pública e no painel.
- **Equipes e coletivos**: página de grupo `/grupo/[slug]` com nome, descrição, membros convidados por slug (aceitam o convite) e metas agregadas — cada membro mantém sua página e seus apoios, e o grupo soma tudo numa barra só.
- **Notificações por e-mail (mock)**: apoio recebido, meta batida e resumo semanal opt-in — registrados num outbox local (`backend/outbox/emails.jsonl`), sem envio real; ver `docs/EMAIL.md`.
- **Cadastro em 3 passos** com prévia ao vivo, endereço verificado em tempo real e valores prontos (R$ 5 / 10 / 15 / livre) que preenchem o texto do botão sozinhos. O passo de pagamentos inclui a chave Pix (opcional, com QR de teste).
- **Painel** para editar tudo e acompanhar visitas, cliques por botão e apoios (recebidos e aguardando confirmação).
- **Guia** de como gerar o link no Nubank, Mercado Pago, PagBank e outros bancos.
- **Landing com demonstração interativa**: monte um café sem criar conta — sem números inventados.

O dinheiro vai direto para a conta do criador: a plataforma não processa pagamentos. O apoio nasce como "pendente" e só conta como recebido quando o criador confirma — nada aqui promete confirmação automática de pagamento. A única exceção é o **PSP mock** (opt-in, simulação): nele a confirmação é automática via webhook simulado, e o painel marca essa receita como "via PSP (simulação)".

## Arquitetura

```
cafezinho/
├── backend/   Node.js + Express + TypeScript — MVC
└── frontend/  Next.js (App Router) + React + Tailwind — MVVM
```

### Backend (MVC)

| Camada | Pasta | Responsabilidade |
| --- | --- | --- |
| Model | `src/models` | Acesso a dados (Prisma): `UserModel`, `PaymentLinkModel`, `SupportModel`, `GoalModel`, `EventModel`, `SubscriptionModel`, `PspChargeModel`, `CampaignModel`, `ExclusiveContentModel`, `GroupModel` |
| View | `src/views` | Serialização das respostas JSON (`CreatorView.public / private / session`, `SupportView.public / private`, `GoalView.public`, `TierView`, `SubscriptionView`, `CampaignView`, `GroupView`) — nunca expõe senha |
| Controller | `src/controllers` | Regras de cada rota: `Auth`, `Profile`, `Creator`, `Support`, `Goal`, `Upload`, `Plan`, `Tier`, `Subscription`, `Psp` (webhook em `services/pspWebhook.ts`), `Gamification`, `ThankSettings`, `ExclusiveContent`, `Campaign`, `CreatorWebhook`, `Overlay`, `Group` |
| Rotas / middlewares | `src/routes`, `src/middlewares` | Validação (Zod), JWT, upload (Multer), rate limit, erros |

Banco: Prisma + SQLite em dev/teste. Produção usa PostgreSQL — ver `docs/POSTGRES.md` (troca de provider, baseline de migrations e `docker-compose.yml` com Postgres + API + web). Deploy e backup: `docs/DEPLOY.md`. E-mail transacional (mock com outbox): `docs/EMAIL.md`. PSP (escolha + mock): `docs/PSP.md`. O que foi feito nas Fases 0, 1, 2, 3, 4, 5 e 6: `docs/IMPLEMENTACAO.md`.

**Endpoints** (prefixo `/api`):

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/health` | Saúde real (responde `ok` só se o banco responder) |
| POST | `/auth/register` | Cria conta + página + links; envia e-mail de verificação (mock, vai para o outbox) |
| POST | `/auth/login` | Login, retorna access token (15 min) + refresh token em cookie HttpOnly |
| POST | `/auth/refresh` | Renova o access token com o refresh token (rotaciona o refresh) |
| POST | `/auth/logout` | Revoga o refresh token e limpa o cookie |
| POST | `/auth/verify-email` | Confirma o e-mail com o token de uso único |
| POST | `/auth/resend-verification` | Reenvia o e-mail de confirmação (auth) |
| POST | `/auth/forgot-password` | Pede o link de recuperação (resposta idêntica existindo a conta ou não) |
| POST | `/auth/reset-password` | Troca a senha com o token de recuperação |
| POST | `/auth/change-password` | Troca a senha (auth) — revoga todas as sessões |
| GET / PUT | `/me` | Dados privados e edição do perfil (auth) |
| GET | `/me/export` | Exportação de dados — LGPD (auth) |
| DELETE | `/me` | Exclusão de conta com senha — LGPD (auth) |
| POST | `/uploads` | Upload de foto, até 2 MB (auth) |
| GET | `/me/analytics?days=7\|30\|90` | Analytics do criador: série diária, conversão, origem e comparativo (auth; Free limitado a 7 dias, com `limitedToDays` na resposta) |
| GET | `/me/analytics/export?days=7\|30\|90` | Exportação CSV da série diária (auth; Pro) |
| GET | `/me/plan` | Plano atual, limites e preço do Pro (auth; mock) |
| POST | `/me/plan` | Upgrade/downgrade Free/Pro — mock, sem cobrança real (auth) |
| POST | `/me/psp-mode` | Modo de recebimento: `direct` (Pix direto) ou `mock` (PSP simulado, opt-in) (auth) |
| GET / POST | `/me/tiers` | Tiers de assinatura mensal do criador (auth; criar é Pro, máx. 3 ativos) |
| PATCH / DELETE | `/me/tiers/:id` | Edita ou desativa um tier (auth) |
| GET | `/me/subscriptions` | Assinantes do criador (auth) |
| POST | `/me/subscriptions/:id/cancel` | Cancela uma assinatura (auth) |
| POST | `/me/subscriptions/:id/pause` | Pausa uma assinatura (auth) |
| POST | `/me/subscriptions/:id/resume` | Retoma uma assinatura pausada (auth) |
| POST | `/me/subscriptions/:id/charge` | Cria a cobrança do mês (mock, auth; só assinatura ativa de origem `psp_mock`) |
| GET | `/me/psp/charges` | Cobranças mock do criador (auth) |
| POST | `/me/psp/charges` | Cria cobrança mock para um apoio avulso pendente (auth) |
| POST | `/me/psp/charges/:id/simulate` | Simula o pagamento (mock, auth) — confirma via webhook assinado |
| POST | `/webhooks/psp` | Webhook do PSP (público; `x-psp-signature: sha256=<hmac do corpo cru>`) — confirma o apoio/assinatura |
| GET / PUT | `/me/widget` | Config do widget insistente: frases, frequência, aparência, URLs (auth) |
| GET | `/widget.js` | Script embutível do widget (JavaScript puro, sem dependências; CORS aberto) |
| GET | `/widget/:slug/config` | Config pública do widget de um criador (desligado/sem Pix = `{ enabled: false }`) |
| GET | `/widget/qr?payload=...` | QR Code do BR Code como SVG (para o widget) |
| POST | `/widget/:slug/supports` | "Já paguei" a partir do widget (público; CORS aberto) |
| GET | `/creators/explore?q&category&sort&page` | Vitrine pública: busca, categoria, ordenação (new/supported/near-goal) |
| GET | `/creators` | Lista pública de criadores (só slugs, para o sitemap) |
| GET | `/slugs/:slug/availability` | Verifica se o endereço está livre |
| GET | `/creators/:slug` | Página pública (conta 1 visita por visitante/dia) — inclui o Pix do criador, quando configurado |
| POST | `/creators/:slug/links/:id/click` | Registra clique (1 por visitante/dia) e retorna a URL |
| POST | `/creators/:slug/supports` | Registra um apoio ("já paguei", público, sem conta) — nasce `pending`; reenvio com a mesma `idempotencyKey` não duplica |
| GET | `/creators/:slug/supports` | Mural público: só apoios `confirmed` com exibição consentida |
| GET | `/creators/:slug/ranking` | Ranking de apoiadores do criador (só consentidos), com selos e streak |
| GET | `/creators/:slug/supports/:id/thank-card` | Cartão de agradecimento em SVG (só apoio confirmado + consentido) |
| GET | `/creators/:slug/overlay` | Overlay de apoios para OBS/Streamlabs (HTML com refresh ou `?format=json`) |
| GET / PUT | `/me/thank-settings` | Agradecimento automático do criador (liga/desliga + mensagem com `{nome}`/`{valor}`) |
| GET / POST | `/me/exclusive-content` | Conteúdo exclusivo do criador (auth; Pro) |
| PATCH / DELETE | `/me/exclusive-content/:id` | Edita ou apaga um conteúdo exclusivo (auth; Pro) |
| GET | `/content/:token` | Resgata um conteúdo exclusivo por token (público; expiração e limite de usos) |
| GET / POST | `/me/campaigns` | Campanhas do criador (auth) |
| PATCH / DELETE | `/me/campaigns/:id` | Edita ou apaga uma campanha (auth) |
| GET | `/campaigns/:id` | Campanha pública: progresso, contagem regressiva e resultado |
| GET / POST | `/me/webhooks` | Webhooks do criador, até 5 (auth; segredo mostrado uma única vez na criação) |
| PATCH / DELETE | `/me/webhooks/:id` | Ativa/desativa ou apaga um webhook (auth) |
| GET / POST | `/me/groups` | Grupos do criador (auth) |
| GET | `/me/groups/:id` | Detalhe do grupo com membros (auth; dono ou membro) |
| POST | `/me/groups/:id/invite` | Convida um criador pelo slug (auth; só o dono) |
| POST | `/me/groups/:id/accept` | Aceita o convite para o grupo (auth; só o convidado) |
| POST | `/me/groups/:id/leave` | Sai do grupo (auth; o dono não sai, só apaga) |
| DELETE | `/me/groups/:id` | Apaga o grupo (auth; só o dono) |
| GET | `/groups` | Lista pública de grupos |
| GET | `/groups/:slug` | Página pública do grupo: membros, metas e totais agregados |
| GET | `/creators/:slug/tiers` | Planos mensais públicos do criador (só ativos) |
| POST | `/creators/:slug/subscriptions` | Assinar um plano mensal (público, sem conta; e-mail obrigatório — é o canal do lembrete) |
| POST | `/subscriptions/:token/cancel` | Cancelamento em 1 clique pelo apoiador (link com token, público) |
| GET | `/me/supports` | Feed de apoios do criador (auth) |
| PATCH | `/me/supports/:id` | Confirma (`confirmed`) ou rejeita (`failed`) um apoio pendente (auth) |
| POST | `/me/supports/:id/thank` | Agradece um apoio confirmado em 1 clique, com texto pronto ou próprio (auth) |
| PATCH | `/me/supports/:id/visibility` | Oculta ou exibe a mensagem do apoio no mural público (auth) |
| GET | `/creators/:slug/goals` | Metas públicas do criador (ativas e concluídas), com progresso |
| GET | `/me/goals` | Metas do criador (auth) |
| POST | `/me/goals` | Cria uma meta (auth; plano Free: 1 meta ativa) |
| PATCH | `/me/goals/:id` | Edita título/alvo/prazo/imagem ou arquiva/reativa a meta (auth) |
| DELETE | `/me/goals/:id` | Apaga a meta; os apoios ficam sem meta (auth) |

Auth: access token JWT de 15 min no header `Authorization: Bearer`, renovado
sozinho pelo front via `POST /auth/refresh` (cookie HttpOnly). Rate limit:
login 10 tentativas/15 min por IP+e-mail; demais rotas de auth 50/15 min por IP.

### Frontend (MVVM)

| Camada | Pasta | Responsabilidade |
| --- | --- | --- |
| Model | `src/models` | Entidades, regras puras (`payment.ts`, `themes.ts`, `analytics.ts`) e serviços HTTP (`services/`) |
| ViewModel | `src/viewmodels` | Hooks com estado e ações da tela: `useSignupViewModel`, `useDashboardViewModel`, `useLoginViewModel`, `usePublicProfileViewModel`, `useSlugAvailability`… |
| View | `src/views` | Componentes de UI sem regra de negócio (`components/`) e telas (`screens/`) |
| Rotas | `src/app` | Páginas do Next que apenas renderizam a View correspondente |

Testes: API com Vitest + supertest (`backend/tests`, 224 testes); frontend com Vitest nos modelos puros (`frontend/src/models/*.test.ts`, 68 testes). `npm test` roda os dois.

O Next faz proxy de `/api` e `/uploads` para o backend (`API_ORIGIN`, padrão `http://localhost:3333`), então front e API rodam na mesma origem.

## Rodando localmente

Requer Node.js 20+.

```bash
npm run setup      # instala dependências, cria o banco e um perfil demo
npm run dev:api    # http://localhost:3333
npm run dev:web    # http://localhost:3000
```

Perfil demo: http://localhost:3000/marina — login `demo@cafezinho.dev` / `cafezinho`.

Testes: `npm test` (API: 224 testes; frontend: 68 testes).
