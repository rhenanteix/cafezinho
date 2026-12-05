"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, PartyPopper, Timer } from "lucide-react";
import type { Campaign } from "@/models/entities";
import { formatBRL } from "@/models/payment";
import { campaignResultLabel, countdownLabel, countdownParts } from "@/models/campaigns";

function useNowTick(active: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

function CampaignProgressBar({ campaign }: { campaign: Campaign }) {
  return (
    <div>
      <div className="h-2.5 overflow-hidden rounded-full bg-black/10">
        <div className="h-full rounded-full bg-brand-gradient transition-all" style={{ width: `${campaign.percent}%` }} />
      </div>
      <p className="mt-2 text-sm text-mocha">
        <strong className="text-espresso">{formatBRL(campaign.raisedCents)}</strong> de {formatBRL(campaign.targetCents)} · {campaign.percent}%
        {campaign.confirmedCount > 0 ? ` · ${campaign.confirmedCount} ${campaign.confirmedCount === 1 ? "café" : "cafés"}` : ""}
      </p>
    </div>
  );
}

function CampaignCountdown({ endsAt, active }: { endsAt: string; active: boolean }) {
  const now = useNowTick(active);
  const parts = countdownParts(endsAt, now);
  return (
    <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-mocha">
      <Timer className="size-4 text-brand-600" />
      {countdownLabel(parts)}
      {!parts.ended && (
        <span className="text-xs font-normal text-mocha/70">
          · termina em {new Date(endsAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
        </span>
      )}
    </p>
  );
}

/** Cartão público da campanha: barra, contagem regressiva e resultado. */
export function CampaignCard({ campaign }: { campaign: Campaign }) {
  const result = campaignResultLabel(campaign.result);
  return (
    <Link href={`/campanha/${campaign.id}`} className="block rounded-[28px] bg-white/80 p-6 shadow-lift ring-1 ring-black/5 transition hover:ring-brand-300">
      <h2 className="flex items-center gap-2 text-lg font-extrabold">
        <CalendarClock className="size-5 text-brand-600" />
        {campaign.title}
      </h2>
      {campaign.description && <p className="mt-1 text-sm text-mocha">{campaign.description}</p>}
      <div className="mt-4">
        <CampaignProgressBar campaign={campaign} />
      </div>
      {result ? (
        <p className={`mt-3 flex items-center gap-1.5 text-sm font-bold ${campaign.result === "reached" ? "text-emerald-700" : "text-mocha"}`}>
          <PartyPopper className="size-4" />
          {result}
        </p>
      ) : (
        <CampaignCountdown endsAt={campaign.endsAt} active={campaign.status === "active"} />
      )}
    </Link>
  );
}
