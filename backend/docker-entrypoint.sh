#!/bin/sh
# Bootstrap da API no container.
# - sqlite: aplica as migrations versionadas (prisma migrate deploy).
# - postgresql: o compose de staging/dev ainda não tem migrations Postgres
#   versionadas — usa `prisma db push` como bootstrap. Para produção,
#   gere e versione as migrations Postgres (docs/POSTGRES.md) e use
#   `prisma migrate deploy` em vez de `db push`.
set -e

if [ "$DATABASE_PROVIDER" = "postgresql" ]; then
  echo "[api] Postgres (bootstrap de staging): sincronizando schema com prisma db push..."
  npx prisma db push --skip-generate
else
  echo "[api] Aplicando migrations (sqlite)..."
  npx prisma migrate deploy
fi

exec node dist/server.js
