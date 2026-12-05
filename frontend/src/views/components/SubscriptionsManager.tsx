"use client";

import { useState } from "react";
import { CalendarClock, FlaskConical, LoaderCircle, Pause, Play, Plus, Trash2, X } from "lucide-react";
import type { PspCharge, Subscription, SubscriptionTier } from "@/models/entities";
import { formatBRL, parseBRL } from "@/models/payment";
import { nextDueLabel, subscriptionOriginHint, subscriptionOriginLabel, subscriptionStatusLabel } from "@/models/subscriptions";
import { Button } from "./Button";
import { ProLock } from "./ProLock";

interface Props {
  plan: "free" | "pro";
  tiers: SubscriptionTier[];
  subscriptions: Subscription[];
  charges: PspCharge[];
  busyId: string | null;
  onCreateTier: (payload: { name: string; amountCents: number; benefits: string[] }) => Promise<boolean>;
  onUpdateTier: (id: string, payload: { name?: string; amountCents?: number; benefits?: string[]; active?: boolean }) => Promise<boolean>;
  onDeleteTier: (id: string) => void;
  onCancelSubscription: (id: string) => void;
  onPauseSubscription: (id: string) => void;
  onResumeSubscription: (id: string) => void;
  onCreateCharge: (subscriptionId: string) => void;
  onSimulateCharge: (chargeId: string) => void;
}

/**
 * Gestão da recorrência no painel (Fase 5 — P1-2/P1-3): tiers do criador
 * (até 3, Pro), lista de assinantes (pausar/retomar/cancelar) e, no modo
 * PSP simulado, a cobrança do mês + simulação do pagamento.
 */
export function SubscriptionsManager({
  plan,
  tiers,
  subscriptions,
  charges,
  busyId,
  onCreateTier,
  onUpdateTier,
  onDeleteTier,
  onCancelSubscription,
  onPauseSubscription,
  onResumeSubscription,
  onCreateCharge,
  onSimulateCharge,
}: Props) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [benefitsText, setBenefitsText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [creating, setCreating] = useState(false);

  const activeTiers = tiers.filter((t) => t.active);
  const canCreate = plan === "pro" && activeTiers.length < 3;

  async function create() {
    const amountCents = parseBRL(amount);
    if (name.trim().length < 2 || !amountCents || amountCents < 100) return;
    const benefits = benefitsText
      .split("\n")
      .map((b) => b.trim())
      .filter(Boolean)
      .slice(0, 5);
    setCreating(true);
    const ok = await onCreateTier({ name: name.trim(), amountCents, benefits });
    setCreating(false);
    if (ok) {
      setName("");
      setAmount("");
      setBenefitsText("");
    }
  }

  function startEdit(tier: SubscriptionTier) {
    setEditingId(tier.id);
    setEditName(tier.name);
    setEditAmount(formatBRL(tier.amountCents));
  }

  async function saveEdit(tier: SubscriptionTier) {
    const amountCents = parseBRL(editAmount);
    if (editName.trim().length < 2 || !amountCents || amountCents < 100) return;
    await onUpdateTier(tier.id, { name: editName.trim(), amountCents });
    setEditingId(null);
  }

  return (
    <div className="space-y-6">
      {plan !== "pro" && <ProLock feature="Café todo mês (recorrência)" />}

      <div>
        <p className="text-sm font-bold">Planos mensais (até 3)</p>
        {tiers.length === 0 ? (
          <p className="mt-1 text-sm text-mocha">Nenhum plano mensal ainda. Crie o primeiro abaixo — ex.: R$ 5, R$ 10 ou R$ 25 por mês.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {tiers.map((tier) => (
              <li key={tier.id} className="rounded-2xl bg-white p-3 ring-1 ring-black/5">
                {editingId === tier.id ? (
                  <div className="space-y-2">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={40}
                      className="w-full rounded-xl bg-latte/60 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
                    />
                    <input
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      inputMode="decimal"
                      placeholder="R$ 10,00"
                      className="w-full rounded-xl bg-latte/60 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => saveEdit(tier)}>
                        Salvar
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setEditingId(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        {tier.name} — {formatBRL(tier.amountCents)}/mês
                        {!tier.active && <span className="ml-2 rounded-full bg-latte px-2 py-0.5 text-xs font-semibold text-mocha">desativado</span>}
                      </p>
                      {tier.benefits.length > 0 && <p className="text-xs text-mocha">{tier.benefits.join(" • ")}</p>}
                    </div>
                    <button type="button" onClick={() => startEdit(tier)} className="text-xs font-bold text-brand-600 hover:underline">
                      Editar
                    </button>
                    {tier.active ? (
                      <button
                        type="button"
                        onClick={() => onDeleteTier(tier.id)}
                        disabled={busyId === tier.id}
                        className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline disabled:opacity-50"
                      >
                        <Trash2 className="size-3.5" /> Desativar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateTier(tier.id, { active: true })}
                        disabled={busyId === tier.id}
                        className="text-xs font-bold text-emerald-700 hover:underline disabled:opacity-50"
                      >
                        Reativar
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {canCreate && (
          <div className="mt-3 space-y-2 rounded-2xl bg-white p-3 ring-1 ring-black/5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Nome do plano — ex.: Café com pão de queijo"
              className="w-full rounded-xl bg-latte/60 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
            />
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="Valor mensal — ex.: R$ 10,00"
              className="w-full rounded-xl bg-latte/60 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
            />
            <textarea
              value={benefitsText}
              onChange={(e) => setBenefitsText(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Benefícios, um por linha (até 5) — ex.: Nome no mural"
              className="w-full resize-none rounded-xl bg-latte/60 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-400"
            />
            <Button size="sm" loading={creating} onClick={create} icon={<Plus className="size-4" />}>
              Criar plano mensal
            </Button>
          </div>
        )}
        {plan === "pro" && !canCreate && activeTiers.length >= 3 && (
          <p className="mt-2 text-xs text-mocha/70">Você já tem 3 planos mensais ativos. Desative um para criar outro.</p>
        )}
      </div>

      <div>
        <p className="text-sm font-bold">
          Assinantes ({subscriptions.filter((s) => s.status === "active").length} ativos)
        </p>
        {subscriptions.length === 0 ? (
          <p className="mt-1 text-sm text-mocha">Ninguém assina ainda. Quando alguém assinar um plano mensal, aparece aqui.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {subscriptions.map((sub) => {
              const subCharges = charges.filter((c) => c.subscriptionId === sub.id);
              const pendingCharge = subCharges.find((c) => c.status === "created");
              return (
                <li key={sub.id} className="rounded-2xl bg-white p-3 ring-1 ring-black/5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        {sub.supporterName ?? "Apoiador"} — {sub.tierName} ({formatBRL(sub.amountCents)}/mês)
                      </p>
                      <p className="text-xs text-mocha">
                        {subscriptionStatusLabel(sub.status)} • {subscriptionOriginLabel(sub.origin)} • próxima data: {nextDueLabel(sub.nextDueAt)}
                      </p>
                      <p className="text-xs text-mocha/70">{subscriptionOriginHint(sub.origin)}</p>
                      {sub.supporterEmail && <p className="text-xs text-mocha/70">{sub.supporterEmail}</p>}
                    </div>
                    {sub.status === "active" && (
                      <button
                        type="button"
                        onClick={() => onPauseSubscription(sub.id)}
                        disabled={busyId === sub.id}
                        className="inline-flex items-center gap-1 text-xs font-bold text-mocha hover:underline disabled:opacity-50"
                      >
                        <Pause className="size-3.5" /> Pausar
                      </button>
                    )}
                    {sub.status === "paused" && (
                      <button
                        type="button"
                        onClick={() => onResumeSubscription(sub.id)}
                        disabled={busyId === sub.id}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline disabled:opacity-50"
                      >
                        <Play className="size-3.5" /> Retomar
                      </button>
                    )}
                    {sub.status !== "cancelled" && (
                      <button
                        type="button"
                        onClick={() => onCancelSubscription(sub.id)}
                        disabled={busyId === sub.id}
                        className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline disabled:opacity-50"
                      >
                        <X className="size-3.5" /> Cancelar
                      </button>
                    )}
                  </div>
                  {sub.origin === "psp_mock" && sub.status === "active" && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-black/5 pt-2">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-mocha">
                        <FlaskConical className="size-3.5" /> Cobrança do mês (simulação)
                      </span>
                      {pendingCharge ? (
                        <Button size="sm" variant="secondary" loading={busyId === pendingCharge.id} onClick={() => onSimulateCharge(pendingCharge.id)}>
                          Simular pagamento
                        </Button>
                      ) : (
                        <Button size="sm" variant="secondary" loading={busyId === sub.id} onClick={() => onCreateCharge(sub.id)}>
                          Criar cobrança do mês
                        </Button>
                      )}
                      {subCharges.length > 0 && (
                        <span className="text-xs text-mocha">
                          {subCharges.filter((c) => c.status === "paid").length} paga(s) • {subCharges.filter((c) => c.status === "created").length} aguardando
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="flex items-start gap-2 text-xs text-mocha/70">
        <CalendarClock className="mt-0.5 size-4 shrink-0" />
        Um mês de assinatura são 30 dias. No modo direto, o assinante recebe o lembrete por e-mail na data de vencimento — sem cobrança
        automática. Assinaturas pausadas não recebem lembrete nem cobrança.
      </p>
      {busyId && <LoaderCircle className="size-4 animate-spin text-brand-500" aria-hidden />}
    </div>
  );
}
