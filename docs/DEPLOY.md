# Deploy — guia de staging e produção

> Status (Fase 0): **o fluxo com Docker não foi executado aqui** — não há
> Docker nesta VM. Dockerfiles, compose e este guia foram revisados em
> código; valide com `docker compose up --build` numa máquina com Docker
> antes do primeiro deploy real.

## Arquitetura

```
Navegador → web (Next.js, :3000) → /api/* → api (Express, :3333) → Postgres
                          └─ /uploads/* → api (arquivos em disco/volume)
```

- **web**: Next.js 16, faz proxy de `/api` e `/uploads` para a API
  (`API_ORIGIN`, padrão `http://localhost:3333`).
- **api**: Express + Prisma. Em produção exige `JWT_SECRET` com 32+
  caracteres (a API recusa subir sem ele).
- **db**: Postgres 16 (staging/produção). Dev/teste local continua no
  SQLite (`DATABASE_URL="file:./dev.db"`).

## Variáveis de ambiente (API)

| Variável | Obrigatória | Padrão (dev) | Notas |
|---|---|---|---|
| `PORT` | não | `3333` | |
| `DATABASE_URL` | sim | `file:./dev.db` | `postgresql://user:senha@host:5432/cafezinho` em produção |
| `JWT_SECRET` | sim em produção | `dev-secret` (com aviso) | 32+ caracteres aleatórios: `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | não | `15m` | Access token curto; sessão longa vive no refresh token HttpOnly |
| `REFRESH_TOKEN_EXPIRES_DAYS` | não | `30` | |
| `CORS_ORIGIN` | não | `http://localhost:3000` | Origem pública da web (lista separada por vírgula) |
| `PUBLIC_URL` | não | `` (vazio) | Origem pública da API — usada nos links de e-mail e nos uploads |
| `UPLOAD_DIR` | não | `uploads` | Diretório dos avatares (use um volume no Docker) |
| `TERMS_VERSION` | não | `1.0` | Suba quando os termos mudarem |
| `EMAIL_VERIFICATION_EXPIRES_HOURS` | não | `24` | |
| `PASSWORD_RESET_EXPIRES_MINUTES` | não | `60` | |
| `TRUST_PROXY` | não | `loopback` | Ajuste conforme o proxy/reverso à frente da API |

Variáveis da web: `API_ORIGIN` (origem da API, usada nos rewrites).

## Staging (Docker Compose)

```bash
# Na raiz do repo, com Docker instalado:
JWT_SECRET="$(openssl rand -hex 32)" POSTGRES_PASSWORD="uma-senha-forte" \
  docker compose -f docker-compose.yml -f docker-compose.staging.yml up --build -d

# Ver saúde da API:
curl http://localhost:3333/api/health   # {"status":"ok","db":"ok"}

# Perfil demo (só dev — o seed recusa NODE_ENV=production):
docker compose exec api npm run db:seed
```

O compose base (`docker-compose.yml`) é o stack local com Postgres e pode
ser usado sem o overlay de staging para desenvolvimento. O overlay
(`docker-compose.staging.yml`) torna o `JWT_SECRET` obrigatório, esconde a
porta do Postgres e liga `restart: unless-stopped`.

## Produção (VPS com Docker)

1. Provisione uma VM com Docker + Docker Compose.
2. Copie o repo (ou faça checkout) e crie um arquivo `.env` na raiz com
   `JWT_SECRET` e `POSTGRES_PASSWORD` (nunca commite esse arquivo).
3. Suba com o overlay de staging (acima).
4. Aponte um reverso (Caddy/Nginx) com TLS para `:3000` (web). A API não
   precisa ser exposta diretamente — só a web fala com ela.
5. Defina `PUBLIC_URL` com a origem pública da API (ou da web, se a API
   ficar atrás do mesmo domínio) e `CORS_ORIGIN` com a origem da web.
6. Rode as migrations Postgres versionadas antes de subir a API em
   produção — ver `docs/POSTGRES.md` (o compose de staging usa
   `prisma db push` como bootstrap; produção usa `prisma migrate deploy`).

## Produção (PaaS — Fly.io / Railway / Render)

- **API**: serviço Node com `npm ci && npm run build` e `npm start`;
  `DATABASE_URL` do Postgres gerenciado da plataforma; `JWT_SECRET` via
  segredo da plataforma (nunca no repo).
- **Web**: serviço Node com `API_ORIGIN` apontando para a URL pública da API.
- **Banco**: Postgres gerenciado (backup automático da plataforma) ou o
  Postgres do compose numa VM — ver backup abaixo.

## Backup

**Postgres (produção/staging)** — dump diário com retenção de 7 dias:

```bash
# Backup
docker compose exec -T db pg_dump -U cafezinho -d cafezinho \
  > backup/cafezinho-$(date +%F).sql

# Restore (num banco vazio, com a API parada)
docker compose exec -T db psql -U cafezinho -d cafezinho \
  < backup/cafezinho-2026-12-04.sql
```

Automatize com um cron no host (ex.: `0 3 * * *` + `find backup -mtime +7 -delete`).
O dump contém criadores, links, tokens e dedupes — trate como dado pessoal
(LGPD): guarde cifrado e com acesso restrito.

**SQLite (dev)** — o banco é um arquivo: copie `backend/prisma/dev.db`
com a API parada (ou use `.backup` do sqlite3 com a API rodando).

**Uploads** — o diretório `uploads/` (volume `uploads` no compose) precisa
de backup junto com o banco: `tar -czf uploads-$(date +%F).tar.gz uploads/`.
Os arquivos órfãos são limpos pela própria API (1x/hora, margem de 1h).

## Logs e saúde

- `GET /api/health` — `{"status":"ok","db":"ok"}` (503 se o banco cair).
- Em produção os logs saem em JSON por linha (um por requisição via morgan
  + eventos da API), sem senha, token ou stack. Erros 5xx devem ser
  alertados — não há integração de alerta na Fase 0.
- E-mail transacional ainda é mock (log) na Fase 0: verificação, recuperação
  e notificações **não chegam de verdade** até a Fase 2 trocar o provedor.

## O que NÃO fazer em produção

- Nunca rodar o seed (`npm run db:seed`) — ele recusa com `NODE_ENV=production`,
  mas não dependa disso: o perfil demo tem senha pública.
- Nunca subir sem `JWT_SECRET` próprio (a API recusa subir).
- Nunca expor a porta do Postgres (`5432`) publicamente.
- Nunca usar o `docker-compose.yml` base (com `JWT_SECRET` padrão de dev)
  como se fosse produção — use sempre o overlay de staging ou segredos da PaaS.
