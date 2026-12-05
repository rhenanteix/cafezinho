-- Fase 5 — Recorrência + PSP opcional (P1-2 + P1-3).
-- User: proSince (quando virou Pro) e pspMode ("direct" | "mock").
-- Novas tabelas: SubscriptionTier, Subscription e PspCharge.
-- Support ganha subscriptionId (apoio mensal de uma assinatura).
-- Tudo portátil (tipos básicos); nenhum dado real é tocado.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "proSince" DATETIME;
ALTER TABLE "User" ADD COLUMN "pspMode" TEXT NOT NULL DEFAULT 'direct';

-- AlterTable
ALTER TABLE "Support" ADD COLUMN "subscriptionId" TEXT REFERENCES "Subscription" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "SubscriptionTier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "benefits" TEXT NOT NULL DEFAULT '[]',
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SubscriptionTier_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "tierId" TEXT,
    "supporterId" TEXT,
    "tierName" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "origin" TEXT NOT NULL,
    "nextDueAt" DATETIME NOT NULL,
    "cancelToken" TEXT NOT NULL,
    "cancelledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Subscription_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Subscription_tierId_fkey" FOREIGN KEY ("tierId") REFERENCES "SubscriptionTier" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Subscription_supporterId_fkey" FOREIGN KEY ("supporterId") REFERENCES "Supporter" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PspCharge" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "creatorId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'created',
    "kind" TEXT NOT NULL,
    "supportId" TEXT,
    "subscriptionId" TEXT,
    "description" TEXT,
    "paidAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PspCharge_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PspCharge_supportId_fkey" FOREIGN KEY ("supportId") REFERENCES "Support" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PspCharge_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_cancelToken_key" ON "Subscription" ("cancelToken");
CREATE INDEX "Subscription_creatorId_status_createdAt_idx" ON "Subscription" ("creatorId", "status", "createdAt");
CREATE INDEX "Subscription_supporterId_idx" ON "Subscription" ("supporterId");
CREATE INDEX "SubscriptionTier_creatorId_position_idx" ON "SubscriptionTier" ("creatorId", "position");
CREATE UNIQUE INDEX "PspCharge_externalId_key" ON "PspCharge" ("externalId");
CREATE INDEX "PspCharge_creatorId_status_createdAt_idx" ON "PspCharge" ("creatorId", "status", "createdAt");
CREATE INDEX "Support_subscriptionId_idx" ON "Support" ("subscriptionId");
