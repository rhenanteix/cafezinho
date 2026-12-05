# Postgres — como trocar o banco (SQLite → PostgreSQL)

> Status (Fase 0): **não validado com um Postgres real** — não há Docker
> nem Postgres instalado nesta VM. O caminho de staging via
> `docker-compose.yml` (que usa `prisma db push`) é mecanicamente correto,
> mas só foi revisado em código, nunca executado. O primeiro deploy em
> staging com Postgres real deve validar este documento antes de ir para
> produção.

## Por que o provider não é dinâmico

O Prisma 6.19 **não aceita** `provider = env("DATABASE_PROVIDER")` no
schema (testado em 2026-12-04: `prisma validate` falha). O provider é um
literal no `schema.prisma`. Por isso:

- **Dev/teste (padrão):** `provider = "sqlite"`, `DATABASE_URL="file:./dev.db"`.
- **Produção/staging:** `provider = "postgresql"` + `DATABASE_URL=postgresql://...`.

O schema é portátil entre os dois (só usa `String`, `Int`, `DateTime` e
`cuid()` — nenhum tipo nativo de um provider só), então a troca é só o
provider + as migrations.

## Opção A — staging/dev (recomendado para validar o stack)

É o que o `docker-compose.yml` já faz:

```bash
docker compose up --build
```

- A imagem da API é construída com `DATABASE_PROVIDER=postgresql` e o
  `docker-entrypoint.sh` sincroniza o schema com `prisma db push`
  (bootstrap de staging — **não é o caminho de produção**).
- O perfil demo continua opt-in e só em dev: `docker compose exec api npm run db:seed`
  (o seed recusa rodar com `NODE_ENV=production`).

## Opção B — produção (migrations Postgres versionadas)

O `prisma migrate deploy` de produção precisa de migrations escritas para
Postgres. As migrations atuais (`20261124132940_init`, `20261204214616_fase0_fundamentos`,
`20261204214829_fase0_senha_alterada`) são SQLite e **não** aplicam num
Postgres. O caminho é gerar um baseline Postgres a partir do schema atual:

```bash
# 1. Aponte para um Postgres vazio (staging) e troque o provider no schema:
#    provider = "postgresql"
#    DATABASE_URL="postgresql://cafezinho:senha@host:5432/cafezinho"

# 2. Gere o SQL de baseline (schema atual, sem as migrations SQLite):
npx prisma migrate diff \
  --from-migrations ./prisma/migrations \
  --to-schema-datamodel ./prisma/schema.prisma \
  --shadow-database-url "$DATABASE_URL" \
  --script > ./prisma/migrations/20261204_postgres_baseline/migration.sql

# 3. Marque as migrations SQLite como já aplicadas
#    (o baseline já contém o schema completo delas):
npx prisma migrate resolve --applied 20261124132940_init
npx prisma migrate resolve --applied 20261204214616_fase0_fundamentos
npx prisma migrate resolve --applied 20261204214829_fase0_senha_alterada

# 4. Aplique o baseline no Postgres:
npx prisma migrate deploy
```

Também ajuste `backend/prisma/migrations/migration_lock.toml` para
`provider = "postgresql"` (o Prisma recria o arquivo se ele for removido).

> ⚠️ Estes comandos ainda não foram executados contra um Postgres real.
> Rode-os primeiro em staging, confira que as tabelas
> (`User`, `PaymentLink`, `RefreshToken`, `VerificationToken`, `EventDedupe`)
> foram criadas e que a API sobe com `DATABASE_URL` do Postgres antes de
> repetir em produção.

## Migrando dados existentes (SQLite → Postgres)

Para levar os criadores existentes:

```bash
# 1. Exporte do SQLite (ex.: via prisma db pull para um schema temporário,
#    ou exporte as tabelas com sqlite3 .dump e adapte os tipos)
# 2. Com o baseline aplicado no Postgres, importe com psql
# 3. Confira contagens: SELECT count(*) FROM "User"; etc.
```

Não há automação para isso na Fase 0 — é um passo manual do primeiro
deploy, com o banco SQLite original preservado como backup.

## Rollback

Migrations são só para frente. Se um deploy falhar depois do `migrate deploy`,
restaure o backup do banco (ver `docs/DEPLOY.md`) em vez de tentar reverter
a migration. Nenhuma migration da Fase 0 é destrutiva (só `ADD COLUMN` e
`CREATE TABLE`).
