"use client";

import { useState } from "react";
import { CalendarClock, Check, RefreshCw } from "lucide-react";
import type { CreatedSubscription, SubscriptionTier } from "@/models/entities";
import { formatBRL } from "@/models/payment";
import { Button } from "./Button";

interface Props {
  tiers: SubscriptionTier[];
  creatorName: string;
  onSubscribe: (payload: { tierId: string; supporterName: string | null; supporterEmail: string }) => Promise<CreatedSubscription | null>;
}

/**
 * "Café todo mês" na página pública (Fase 5 — P1-2): o visitante escolhe
 * um plano mensal, deixa nome + e-mail e assina sem criar conta.
 * O texto deixa claro que, no modo direto, não há cobrança automática —
 * só um lembrete mensal com o link Pix.
 */
export function SubscriptionTiers({ tiers, creatorName, onSubscribe }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(tiers[0]?.id ?? null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [done, setDone] = useState<CreatedSubscription | null>(null);

  if (tiers.length === 0) return null;

  async function subscribe() {
    if (!selectedId) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Informe um e-mail válido — é para onde vai o lembrete mensal.");
      return;
    }
    setError("");
    setSubscribing(true);
    const result = await onSubscribe({ tierId: selectedId, supporterName: name.trim() || null, supporterEmail: email.trim().toLowerCase() });
    setSubscribing(false);
    if (result) setDone(result);
    else setError("Não foi possível assinar agora. Tente de novo em instantes.");
  }

  if (done) {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-black/5">
        <p className="flex items-center gap-2 text-base font-bold">
          <Check className="size-5 text-emerald-600" /> Você agora apoia {creatorName.split(" ")[0]} todo mês!
        </p>
        <p className="mt-2 text-sm text-mocha">
          Plano {done.tierName} — {formatBRL(done.amountCents)}/mês. Todo mês você recebe um lembrete por e-mail com o link Pix —{" "}
          <strong>não há cobrança automática</strong>.
        </p>
        <p className="mt-2 text-sm text-mocha">
          Para cancelar quando quiser, em 1 clique, guarde este link (ele também foi enviado para o seu e-mail):{" "}
          <a href={done.cancelUrl} className="font-semibold text-brand-600 break-all hover:underline">
            {done.cancelUrl}
          </a>
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-black/5">
      <p className="flex items-center gap-2 text-base font-bold">
        <RefreshCw className="size-5 text-brand-600" /> Café todo mês
      </p>
      <p className="mt-1 text-sm text-mocha">
        Apoie {creatorName.split(" ")[0]} todos os meses, sem criar conta. No modo direto você recebe um lembrete mensal com o link Pix —
        sem cobrança automática.
      </p>
      <div className="mt-4 space-y-2">
        {tiers.map((tier) => (
          <label
            key={tier.id}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 transition ${selectedId === tier.id ? "bg-latte/60 ring-2 ring-brand-400" : "bg-latte/30 ring-black/10 hover:bg-latte/50"}`}
          >
            <input type="radio" name="tier" checked={selectedId === tier.id} onChange={() => setSelectedId(tier.id)} className="mt-1 size-4 accent-brand-500" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">
                {tier.name} — {formatBRL(tier.amountCents)}/mês
              </span>
              {tier.benefits.length > 0 && <span className="block text-xs text-mocha">{tier.benefits.join(" • ")}</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder="Seu nome (opcional)"
          className="w-full rounded-xl bg-latte/60 px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-brand-400"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          maxLength={120}
          placeholder="Seu e-mail (para o lembrete mensal)"
          className="w-full rounded-xl bg-latte/60 px-4 py-3 text-[15px] outline-none focus:ring-2 focus:ring-brand-400"
        />
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
        <Button onClick={subscribe} loading={subscribing} disabled={!selectedId} className="w-full justify-center">
          Assinar o café todo mês
        </Button>
        <p className="flex items-start gap-1.5 text-xs text-mocha/70">
          <CalendarClock className="mt-0.5 size-3.5 shrink-0" />
          Um mês são 30 dias. Cancele quando quiser em 1 clique, pelo link enviado no e-mail de boas-vindas.
        </p>
      </div>
    </div>
  );
}
