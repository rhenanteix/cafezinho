-- Fase 3 (P1-4 + P1-6): personalização da página do criador e origem
-- dos eventos (UTM/referrer) para o analytics. Só ALTER TABLE com tipos
-- básicos — portátil para Postgres (ver docs/POSTGRES.md).

-- Personalização (User): tema, capa, layout, café do dia e selo verificado.
ALTER TABLE "User" ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'uva';
ALTER TABLE "User" ADD COLUMN "coverUrl" TEXT;
ALTER TABLE "User" ADD COLUMN "layout" TEXT NOT NULL DEFAULT 'card';
ALTER TABLE "User" ADD COLUMN "coffeeOfDayCents" INTEGER;
ALTER TABLE "User" ADD COLUMN "pixVerified" BOOLEAN NOT NULL DEFAULT false;

-- Origem dos eventos (Event): de onde veio a visita/clique/apoio.
-- Referrer é guardado como URL completa de origem (cabeçalho Referer);
-- nunca guardamos IP cru nem User-Agent (ver EventDedupe).
ALTER TABLE "Event" ADD COLUMN "utmSource" TEXT;
ALTER TABLE "Event" ADD COLUMN "utmMedium" TEXT;
ALTER TABLE "Event" ADD COLUMN "utmCampaign" TEXT;
ALTER TABLE "Event" ADD COLUMN "referrer" TEXT;
