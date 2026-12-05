-- CreateTable
CREATE TABLE "WidgetConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "phrases" TEXT NOT NULL DEFAULT '[]',
    "firstDelaySeconds" INTEGER NOT NULL DEFAULT 12,
    "intervalSeconds" INTEGER NOT NULL DEFAULT 45,
    "maxPerVisit" INTEGER NOT NULL DEFAULT 2,
    "remindAfterDays" INTEGER NOT NULL DEFAULT 3,
    "maxTotal" INTEGER NOT NULL DEFAULT 10,
    "format" TEXT NOT NULL DEFAULT 'corner',
    "showBadge" BOOLEAN NOT NULL DEFAULT true,
    "showUrls" TEXT NOT NULL DEFAULT '[]',
    "hideUrls" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WidgetConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "theme" TEXT NOT NULL DEFAULT 'uva',
    "coverUrl" TEXT,
    "layout" TEXT NOT NULL DEFAULT 'card',
    "coffeeOfDayCents" INTEGER,
    "pixVerified" BOOLEAN NOT NULL DEFAULT false,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "weeklySummary" BOOLEAN NOT NULL DEFAULT false,
    "category" TEXT,
    "discoverable" BOOLEAN NOT NULL DEFAULT true,
    "emailVerifiedAt" DATETIME,
    "passwordChangedAt" DATETIME,
    "termsVersion" TEXT,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_User" ("area", "avatarUrl", "bio", "coffeeOfDayCents", "coverUrl", "createdAt", "deletedAt", "discord", "email", "emailVerifiedAt", "facebook", "heardFrom", "id", "instagram", "layout", "linkedin", "name", "passwordChangedAt", "passwordHash", "pixCity", "pixKey", "pixKeyType", "pixName", "pixVerified", "plan", "showSupports", "slug", "spotify", "termsVersion", "theme", "tiktok", "updatedAt", "website", "weeklySummary", "x", "youtube") SELECT "area", "avatarUrl", "bio", "coffeeOfDayCents", "coverUrl", "createdAt", "deletedAt", "discord", "email", "emailVerifiedAt", "facebook", "heardFrom", "id", "instagram", "layout", "linkedin", "name", "passwordChangedAt", "passwordHash", "pixCity", "pixKey", "pixKeyType", "pixName", "pixVerified", "plan", "showSupports", "slug", "spotify", "termsVersion", "theme", "tiktok", "updatedAt", "website", "weeklySummary", "x", "youtube" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_slug_key" ON "User"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "WidgetConfig_userId_key" ON "WidgetConfig"("userId");
