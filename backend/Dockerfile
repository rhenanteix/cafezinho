# API Cafezinho — Node 24 + Express + Prisma
#
# Build arg DATABASE_PROVIDER (sqlite | postgresql, padrão sqlite):
# - sqlite: dev/teste local (padrão do schema).
# - postgresql: staging/produção — o provider do schema é trocado em build
#   e o bootstrap usa `prisma db push` (ver docker-entrypoint.sh).
#   Produção de verdade deve usar migrations Postgres versionadas —
#   ver docs/POSTGRES.md.
FROM node:24-alpine

WORKDIR /app

ARG DATABASE_PROVIDER=sqlite
ENV DATABASE_PROVIDER=${DATABASE_PROVIDER}

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src
COPY docker-entrypoint.sh ./docker-entrypoint.sh

# Troca o provider do schema quando o build é para Postgres.
RUN if [ "$DATABASE_PROVIDER" = "postgresql" ]; then \
      sed -i 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma; \
    fi \
    && npx prisma generate \
    && npm run build \
    && chmod +x docker-entrypoint.sh

EXPOSE 3333

CMD ["./docker-entrypoint.sh"]
