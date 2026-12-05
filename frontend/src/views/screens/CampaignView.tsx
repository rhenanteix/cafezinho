"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarClock, Coffee, LoaderCircle, PartyPopper } from "lucide-react";
import type { PublicCampaign, PublicCreator } from "@/models/entities";
import { creatorService } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { formatBRL } from "@/models/payment";
import { campaignResultLabel, countdownLabel, countdownParts } from "@/models/campaigns";
import { Logo } from "@/views/components/Logo";
import { PixSupport } from "@/views/components/PixSupport";

export function CampaignView() {
  const { id } = useParams<{ id: string }>();
  const [campaign, setCampaign] = useState<PublicCampaign | null>(null);
  const [creator, setCreator] = useState<PublicCreator | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "not-found" | "error">("loading");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let active = true;
    creatorService
      .getCampaign(id)
      .then(async (data) => {
        if (!active) return;
        setCampaign(data);
        try {
          setCreator(await creatorService.getPublic(data.creatorSlug));
        } catch {
          setCreator(null);
        }
        setStatus("ready");
      })
      .catch((e) => active && setStatus(e instanceof ApiError && e.status === 404 ? "not-found" : "error"));
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (campaign?.status !== "active") return;
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [campaign?.status]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle className="size-8 animate-spin text-brand-500" />
      </div>
    );
  }

  if (status !== "ready" || !campaign) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
        <span className="grid size-16 place-items-center rounded-3xl bg-latte text-brand-600">
          <Coffee className="size-8" />
        </span>
        <h1 className="mt-6 text-3xl font-extrabold">{status === "not-found" ? "Campanha não encontrada" : "Algo deu errado"}</h1>
        <p className="mt-2 max-w-sm text-mocha">Confira o link — a campanha pode ter sido apagada.</p>
        <Link href="/" className="mt-6 text-sm font-semibold text-brand-600 hover:underline">
          Voltar para o início
        </Link>
      </main>
    );
  }

  const result = campaignResultLabel(campaign.result);
  const parts = countdownParts(campaign.endsAt, now);

  return (
    <main className="min-h-screen px-4 py-10">
      <div className="relative mx-auto max-w-md animate-fade-up">
        <p className="text-center text-sm font-semibold text-mocha">
          Campanha de{" "}
          <Link href={`/${campaign.creatorSlug}`} className="text-brand-600 hover:underline">
            {campaign.creatorName}
          </Link>
        </p>
        <div className="mt-4 rounded-[28px] bg-white/80 p-6 shadow-lift ring-1 ring-black/5">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <CalendarClock className="size-6 shrink-0 text-brand-600" />
            {campaign.title}
          </h1>
          {campaign.description && <p className="mt-2 text-mocha">{campaign.description}</p>}
          <div className="mt-5">
            <div className="h-3 overflow-hidden rounded-full bg-black/10">
              <div className="h-full rounded-full bg-brand-gradient transition-all" style={{ width: `${campaign.percent}%` }} />
            </div>
            <p className="mt-2 text-sm text-mocha">
              <strong className="text-espresso">{formatBRL(campaign.raisedCents)}</strong> de {formatBRL(campaign.targetCents)} · {campaign.percent}%
              {campaign.confirmedCount > 0 ? ` · ${campaign.confirmedCount} ${campaign.confirmedCount === 1 ? "café" : "cafés"}` : ""}
            </p>
          </div>
          {result ? (
            <p className={`mt-4 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${campaign.result === "reached" ? "bg-emerald-50 text-emerald-800" : "bg-black/5 text-mocha"}`}>
              <PartyPopper className="size-5 shrink-0" />
              {result}
            </p>
          ) : (
            <p className="mt-4 text-sm font-semibold text-mocha">
              {countdownLabel(parts)} · termina em {new Date(campaign.endsAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
            </p>
          )}
        </div>
        {creator?.pix && campaign.status === "active" && (
          <div className="mt-5">
            <PixSupport
              creator={{ slug: creator.slug, name: creator.name, pix: creator.pix }}
              campaigns={[campaign]}
              preselectedCampaignId={campaign.id}
              featuredAmountCents={creator.coffeeOfDayCents}
            />
          </div>
        )}
        <div className="mt-10 flex flex-col items-center gap-2">
          <Logo className="scale-90 opacity-80" />
          <Link href={`/${campaign.creatorSlug}`} className="text-sm font-semibold text-brand-600 hover:underline">
            Ver a página de {campaign.creatorName.split(" ")[0]}
          </Link>
        </div>
      </div>
    </main>
  );
}
