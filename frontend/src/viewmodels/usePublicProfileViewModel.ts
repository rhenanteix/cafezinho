"use client";

import { useCallback, useEffect, useState } from "react";
import type { Campaign, CreatedSubscription, Goal, PaymentLink, PublicCreator, PublicSupport, RankingEntry, SubscriptionTier } from "@/models/entities";
import { creatorService } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";

export function usePublicProfileViewModel(slug: string) {
  const [creator, setCreator] = useState<PublicCreator | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "not-found" | "error">("loading");
  const [shared, setShared] = useState(false);
  const [supports, setSupports] = useState<PublicSupport[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  // Recorrência (Fase 5 — P1-2): planos mensais públicos do criador.
  const [tiers, setTiers] = useState<SubscriptionTier[]>([]);
  // Gamificação (Fase 6 — P2-1): ranking público (só quem consentiu).
  const [ranking, setRanking] = useState<RankingEntry[]>([]);
  // Campanhas (Fase 6 — P2-4): vaquinhas com prazo do criador.
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const loadSupports = useCallback(() => {
    creatorService
      .listPublicSupports(slug)
      .then(setSupports)
      .catch(() => undefined);
  }, [slug]);

  const loadGoals = useCallback(() => {
    creatorService
      .listPublicGoals(slug)
      .then(setGoals)
      .catch(() => undefined);
  }, [slug]);

  const loadTiers = useCallback(() => {
    creatorService
      .listPublicTiers(slug)
      .then(setTiers)
      .catch(() => undefined);
  }, [slug]);

  const loadRanking = useCallback(() => {
    creatorService
      .getRanking(slug)
      .then(setRanking)
      .catch(() => undefined);
  }, [slug]);

  const loadCampaigns = useCallback(() => {
    creatorService
      .listPublicCampaigns(slug)
      .then(setCampaigns)
      .catch(() => undefined);
  }, [slug]);

  async function subscribe(payload: { tierId: string; supporterName: string | null; supporterEmail: string }): Promise<CreatedSubscription | null> {
    try {
      return await creatorService.subscribe(slug, payload);
    } catch {
      return null;
    }
  }

  useEffect(() => {
    let active = true;
    creatorService
      .getPublic(slug)
      .then((data) => {
        if (!active) return;
        setCreator(data);
        setStatus("ready");
        loadSupports();
        loadGoals();
        loadTiers();
        loadRanking();
        loadCampaigns();
      })
      .catch((e) => active && setStatus(e instanceof ApiError && e.status === 404 ? "not-found" : "error"));
    return () => {
      active = false;
    };
  }, [slug, loadSupports, loadGoals, loadTiers, loadRanking, loadCampaigns]);

  function openLink(link: PaymentLink) {
    creatorService.registerClick(slug, link.id).catch(() => undefined);
    window.open(link.url, "_blank", "noopener,noreferrer");
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: creator?.name, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setShared(true);
    setTimeout(() => setShared(false), 2000);
  }

  return { creator, status, shared, supports, goals, tiers, ranking, campaigns, subscribe, openLink, share, refreshSupports: loadSupports, refreshGoals: loadGoals, refreshCampaigns: loadCampaigns };
}
