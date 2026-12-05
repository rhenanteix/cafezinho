-- Fase 6 — Retenção e crescimento (P2-1 a P2-7).
-- User: autoThankEnabled + autoThankMessage (agradecimento automático, P2-2).
-- Support: campaignId (apoio destinado a uma campanha, P2-4).
-- Novas tabelas: Campaign, ExclusiveContent, CreatorWebhook, Group, GroupMember.
-- Gamificação (P2-1) não precisa de tabela: selos, ranking e streak são
-- calculados na hora a partir dos apoios confirmados (ver services/gamification.ts).
-- PWA (P2-6) não toca o banco: manifest, ícones e service worker no frontend.
-- Tudo portátil (tipos básicos); nenhum dado real é tocado.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "autoThankEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "autoThankMessage" TEXT;

-- AlterTable
ALTER TABLE "Support" ADD COLUMN "campaignId" TEXT REFERENCES "Campaign" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "targetCents" INTEGER NOT NULL,
    "endsAt" DATETIME NOT NULL,
    "imageUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Campaign_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExclusiveContent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "linkUrl" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "tokenExpiresAt" DATETIME,
    "maxUses" INTEGER,
    "usesCount" INTEGER NOT NULL DEFAULT 0,
    "supportId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ExclusiveContent_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CreatorWebhook" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "events" TEXT NOT NULL DEFAULT '[]',
    "secret" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastStatus" INTEGER,
    "lastDeliveredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CreatorWebhook_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Group" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "ownerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Group_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GroupMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'invited',
    "invitedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Campaign_creatorId_createdAt_idx" ON "Campaign" ("creatorId", "createdAt");
CREATE UNIQUE INDEX "ExclusiveContent_accessToken_key" ON "ExclusiveContent" ("accessToken");
CREATE INDEX "ExclusiveContent_creatorId_createdAt_idx" ON "ExclusiveContent" ("creatorId", "createdAt");
CREATE INDEX "CreatorWebhook_creatorId_createdAt_idx" ON "CreatorWebhook" ("creatorId", "createdAt");
CREATE UNIQUE INDEX "Group_slug_key" ON "Group" ("slug");
CREATE INDEX "Group_ownerId_idx" ON "Group" ("ownerId");
CREATE UNIQUE INDEX "GroupMember_groupId_userId_key" ON "GroupMember" ("groupId", "userId");
CREATE INDEX "GroupMember_groupId_idx" ON "GroupMember" ("groupId");
CREATE INDEX "GroupMember_userId_status_idx" ON "GroupMember" ("userId", "status");
CREATE INDEX "Support_campaignId_idx" ON "Support" ("campaignId");
