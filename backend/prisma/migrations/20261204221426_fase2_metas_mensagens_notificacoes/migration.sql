-- CreateTable
CREATE TABLE "Goal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "targetCents" INTEGER NOT NULL,
    "deadline" DATETIME,
    "imageUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Goal_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Support" (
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
    "thankedAt" DATETIME,
    "thankMessage" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Support_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Support_supporterId_fkey" FOREIGN KEY ("supporterId") REFERENCES "Supporter" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Support_paymentLinkId_fkey" FOREIGN KEY ("paymentLinkId") REFERENCES "PaymentLink" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Support_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Support" ("amountCents", "createdAt", "creatorId", "goalId", "id", "idempotencyKey", "message", "paymentLinkId", "showPublic", "source", "status", "supporterId", "updatedAt") SELECT "amountCents", "createdAt", "creatorId", "goalId", "id", "idempotencyKey", "message", "paymentLinkId", "showPublic", "source", "status", "supporterId", "updatedAt" FROM "Support";
DROP TABLE "Support";
ALTER TABLE "new_Support" RENAME TO "Support";
CREATE UNIQUE INDEX "Support_idempotencyKey_key" ON "Support"("idempotencyKey");
CREATE INDEX "Support_creatorId_status_createdAt_idx" ON "Support"("creatorId", "status", "createdAt");
CREATE INDEX "Support_creatorId_createdAt_idx" ON "Support"("creatorId", "createdAt");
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
    "plan" TEXT NOT NULL DEFAULT 'free',
    "weeklySummary" BOOLEAN NOT NULL DEFAULT false,
    "emailVerifiedAt" DATETIME,
    "passwordChangedAt" DATETIME,
    "termsVersion" TEXT,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("area", "avatarUrl", "bio", "createdAt", "deletedAt", "discord", "email", "emailVerifiedAt", "facebook", "heardFrom", "id", "instagram", "linkedin", "name", "passwordChangedAt", "passwordHash", "pixCity", "pixKey", "pixKeyType", "pixName", "showSupports", "slug", "spotify", "termsVersion", "tiktok", "updatedAt", "website", "x", "youtube") SELECT "area", "avatarUrl", "bio", "createdAt", "deletedAt", "discord", "email", "emailVerifiedAt", "facebook", "heardFrom", "id", "instagram", "linkedin", "name", "passwordChangedAt", "passwordHash", "pixCity", "pixKey", "pixKeyType", "pixName", "showSupports", "slug", "spotify", "termsVersion", "tiktok", "updatedAt", "website", "x", "youtube" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_slug_key" ON "User"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Goal_creatorId_status_createdAt_idx" ON "Goal"("creatorId", "status", "createdAt");
