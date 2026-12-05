-- CreateTable
CREATE TABLE "Supporter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT,
    "email" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Support" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "supporterId" TEXT,
    "amountCents" INTEGER NOT NULL,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "source" TEXT NOT NULL DEFAULT 'pix_direct',
    "paymentLinkId" TEXT,
    "goalId" TEXT,
    "showPublic" BOOLEAN NOT NULL DEFAULT true,
    "idempotencyKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Support_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Support_supporterId_fkey" FOREIGN KEY ("supporterId") REFERENCES "Supporter" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Support_paymentLinkId_fkey" FOREIGN KEY ("paymentLinkId") REFERENCES "PaymentLink" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "paymentLinkId" TEXT,
    "supportId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Event_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Event_paymentLinkId_fkey" FOREIGN KEY ("paymentLinkId") REFERENCES "PaymentLink" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Event_supportId_fkey" FOREIGN KEY ("supportId") REFERENCES "Support" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Backfill Fase 1: cada visita/clique contado até aqui vira um Evento, para os
-- totais não se perderem quando as colunas views/clicks caírem (a série é
-- gerada por CTE recursiva, teto de 100.000 por contador — os totais reais
-- do produto estão muito abaixo disso). A data do evento é a data de criação
-- do criador/link (aproximação: antes não havia série temporal).
-- NOTA: usa randomblob()/hex() do SQLite; o baseline Postgres (docs/POSTGRES.md)
-- precisa do equivalente (gen_random_uuid()) neste trecho.
INSERT INTO "Event" ("id", "type", "creatorId", "createdAt")
WITH RECURSIVE seq(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM seq WHERE n < 100000
)
SELECT lower(hex(randomblob(8))), 'view', u."id", u."createdAt"
FROM "User" u JOIN seq ON seq.n <= u."views";

INSERT INTO "Event" ("id", "type", "creatorId", "paymentLinkId", "createdAt")
WITH RECURSIVE seq(n) AS (
  SELECT 1
  UNION ALL
  SELECT n + 1 FROM seq WHERE n < 100000
)
SELECT lower(hex(randomblob(8))), 'click', pl."userId", pl."id", pl."createdAt"
FROM "PaymentLink" pl JOIN seq ON seq.n <= pl."clicks";

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PaymentLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "url" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "amountCents" INTEGER,
    "position" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaymentLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_PaymentLink" ("amountCents", "createdAt", "id", "label", "position", "url", "userId") SELECT "amountCents", "createdAt", "id", "label", "position", "url", "userId" FROM "PaymentLink";
DROP TABLE "PaymentLink";
ALTER TABLE "new_PaymentLink" RENAME TO "PaymentLink";
CREATE INDEX "PaymentLink_userId_idx" ON "PaymentLink"("userId");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "heardFrom" TEXT,
    "instagram" TEXT,
    "youtube" TEXT,
    "tiktok" TEXT,
    "linkedin" TEXT,
    "x" TEXT,
    "facebook" TEXT,
    "discord" TEXT,
    "spotify" TEXT,
    "website" TEXT,
    "pixKey" TEXT,
    "pixKeyType" TEXT,
    "pixName" TEXT,
    "pixCity" TEXT,
    "showSupports" BOOLEAN NOT NULL DEFAULT true,
    "emailVerifiedAt" DATETIME,
    "passwordChangedAt" DATETIME,
    "termsVersion" TEXT,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("area", "avatarUrl", "bio", "createdAt", "deletedAt", "discord", "email", "emailVerifiedAt", "facebook", "heardFrom", "id", "instagram", "linkedin", "name", "passwordChangedAt", "passwordHash", "slug", "spotify", "termsVersion", "tiktok", "updatedAt", "website", "x", "youtube") SELECT "area", "avatarUrl", "bio", "createdAt", "deletedAt", "discord", "email", "emailVerifiedAt", "facebook", "heardFrom", "id", "instagram", "linkedin", "name", "passwordChangedAt", "passwordHash", "slug", "spotify", "termsVersion", "tiktok", "updatedAt", "website", "x", "youtube" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_slug_key" ON "User"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Supporter_name_email_idx" ON "Supporter"("name", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Support_idempotencyKey_key" ON "Support"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Support_creatorId_status_createdAt_idx" ON "Support"("creatorId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Support_creatorId_createdAt_idx" ON "Support"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "Event_creatorId_type_createdAt_idx" ON "Event"("creatorId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "Event_creatorId_createdAt_idx" ON "Event"("creatorId", "createdAt");

