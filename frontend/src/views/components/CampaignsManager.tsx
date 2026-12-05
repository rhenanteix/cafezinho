"use client";

import { useState } from "react";
import { CalendarClock, PartyPopper, Trash2 } from "lucide-react";
import type { Campaign } from "@/models/entities";
import { formatBRL, parseBRL } from "@/models/payment";
import { campaignResultLabel, countdownLabel, countdownParts } from "@/models/campaigns";

interface Props {
  campaigns: Campaign[];
  busyId: string | null;
  onCreate: (payload: { title: string; description: string | null; targetCents: number; endsAt: string }) => Promise<boolean>;
  onDelete: (id: string) => void;
}

function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Fim padrão de uma campanha nova: daqui a 7 dias. */
const DEFAULT_ENDS_AT = toDateInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

/**
 * Campanhas do painel (Fase 6 — P2-4): criar vaquinha com prazo e
 * meta, acompanhar a barra e o resultado. Ao fim do prazo, o resultado
 * (atingida ou não) aparece sozinho — é derivado do progresso.
 */
export function CampaignsManager({ campaigns, busyId, onCreate, onDelete }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState("");
  const [endsAt, setEndsAt] = useState(DEFAULT_ENDS_AT);
  const [creating, setCreating] = useState(false);

  async function create() {
    const targetCents = Math.round(parseBRL(target) * 100);
    if (!title.trim() || targetCents < 100 || !endsAt) return;
    setCreating(true);
    const ok = await onCreate({ title: title.trim(), description: description.trim() || null, targetCents, endsAt });
    setCreating(false);
    if (ok) {
      setTitle("");
      setDescription("");
      setTarget("");
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-mocha">
        Uma campanha é uma vaquinha com prazo: “semana do café”, live com meta coletiva, ajuda para um equipamento. Os apoios confirmados somam na barra — e o resultado aparece quando o prazo acaba.
      </p>
      <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <input
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nome da campanha (ex.: Semana do café)"
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <input
          value={description}
          maxLength={200}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição curta (opcional)"
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 text-sm">
            Meta
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="R$ 300,00"
              inputMode="decimal"
              className="w-32 rounded-xl px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            Termina em
            <input
              type="date"
              value={endsAt}
              min={toDateInput(new Date())}
              onChange={(e) => setEndsAt(e.target.value)}
              className="rounded-xl px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
            />
          </label>
        </div>
        <button
          type="button"
          disabled={creating || !title.trim() || !target.trim() || !endsAt}
          onClick={create}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
        >
          <CalendarClock className="size-4" />
          Criar campanha
        </button>
      </div>

      {campaigns.length === 0 ? (
        <p className="text-sm text-mocha">Nenhuma campanha ainda. Crie a primeira e compartilhe o link da página da campanha.</p>
      ) : (
        <ul className="space-y-3">
          {campaigns.map((campaign) => {
            const result = campaignResultLabel(campaign.result);
            return (
              <li key={campaign.id} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold">{campaign.title}</p>
                    <p className="mt-0.5 text-sm text-mocha">
                      {formatBRL(campaign.raisedCents)} de {formatBRL(campaign.targetCents)} · {campaign.percent}%
                    </p>
                    <div className="mt-2 h-2 w-full max-w-xs overflow-hidden rounded-full bg-black/10">
                      <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${campaign.percent}%` }} />
                    </div>
                    {result ? (
                      <p className={`mt-2 flex items-center gap-1.5 text-sm font-bold ${campaign.result === "reached" ? "text-emerald-700" : "text-mocha"}`}>
                        <PartyPopper className="size-4" />
                        {result}
                      </p>
                    ) : (
                      <p className="mt-2 text-sm font-semibold text-mocha">{countdownLabel(countdownParts(campaign.endsAt))}</p>
                    )}
                    <a href={`/campanha/${campaign.id}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm font-semibold text-brand-600 hover:underline">
                      Ver página pública da campanha
                    </a>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === campaign.id}
                    onClick={() => onDelete(campaign.id)}
                    aria-label="Apagar campanha"
                    className="rounded-full p-2 text-mocha transition hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
