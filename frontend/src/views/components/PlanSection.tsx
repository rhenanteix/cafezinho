"use client";

import { Check, Crown, X } from "lucide-react";
import { PRO_FEATURES, PRO_PRICE_LABEL, type PlanInfo, type PspMode } from "@/models/plan";
import { formatBRL } from "@/models/payment";
import { Button } from "./Button";

interface Props {
  plan: PlanInfo | null;
  busy: boolean;
  onUpgrade: () => void;
  onDowngrade: () => void;
  onPspMode: (mode: PspMode) => void;
}

/**
 * Seção Plano (Fase 5 — §5.3): plano atual, limites, o que o Pro libera,
 * upgrade/downgrade (mock — sem cobrança real) e o modo de recebimento
 * (Pix direto ou PSP simulado, opt-in).
 */
export function PlanSection({ plan, busy, onUpgrade, onDowngrade, onPspMode }: Props) {
  const isPro = plan?.plan === "pro";
  const pspMode = plan?.pspMode ?? "direct";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ${isPro ? "bg-brand-gradient text-white" : "bg-latte text-espresso"}`}>
          <Crown className="size-4" />
          Plano {isPro ? "Pro" : "Free"}
        </span>
        <span className="text-sm text-mocha">
          {isPro ? `Pro desde ${plan?.proSince ? new Date(plan.proSince).toLocaleDateString("pt-BR") : "hoje"}` : "Grátis para sempre, sem taxa sobre os apoios"}
        </span>
        <span className="ml-auto text-sm font-bold">{isPro ? PRO_PRICE_LABEL : "R$ 0"}</span>
        {isPro ? (
          <Button variant="secondary" size="sm" loading={busy} onClick={onDowngrade}>
            Voltar para o Free
          </Button>
        ) : (
          <Button size="sm" loading={busy} onClick={onUpgrade}>
            Assinar o Pro — {PRO_PRICE_LABEL}
          </Button>
        )}
      </div>

      {isPro && (
        <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-100">
          Simulação: nenhuma cobrança real foi feita. A cobrança real do Pro virá via PSP quando houver chaves — até lá, o upgrade é só
          uma demonstração do plano.
        </p>
      )}

      <ul className="grid gap-2 sm:grid-cols-2">
        {PRO_FEATURES.map((feature) => {
          const included =
            feature.title === "Metas ilimitadas"
              ? plan?.limits.activeGoals === null
              : feature.title === "Analytics completo + CSV"
                ? plan?.limits.csvExport === true
                : feature.title === "Widget insistente"
                  ? plan?.limits.widget === true
                  : feature.title === "Café todo mês"
                    ? plan?.limits.recurrence === true
                    : feature.title === "Temas e capa"
                      ? plan?.limits.themes === true
                      : plan?.limits.advancedNotifications === true;
          return (
            <li key={feature.title} className="flex items-start gap-2 text-sm">
              {included ? <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <X className="mt-0.5 size-4 shrink-0 text-mocha/50" />}
              <span>
                <strong>{feature.title}</strong>
                <span className="block text-xs text-mocha/70">{feature.description}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <div>
        <p className="text-sm font-bold">Como você recebe</p>
        <div className="mt-2 space-y-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-3 text-sm ring-1 ring-black/10 has-checked:ring-2 has-checked:ring-brand-400">
            <input type="radio" name="psp-mode" checked={pspMode === "direct"} onChange={() => onPspMode("direct")} className="mt-0.5 size-4 accent-brand-500" />
            <span>
              <strong>Pix direto (padrão, grátis)</strong>
              <span className="block text-xs text-mocha/70">
                O apoiador paga com o app do banco e o Pix cai direto na sua conta. Sem intermediário, sem taxa. A confirmação é manual
                (você confirma quando o Pix cai) — e o café todo mês vira lembrete mensal, sem cobrança automática.
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-3 text-sm ring-1 ring-black/10 has-checked:ring-2 has-checked:ring-brand-400">
            <input type="radio" name="psp-mode" checked={pspMode === "mock"} onChange={() => onPspMode("mock")} className="mt-0.5 size-4 accent-brand-500" />
            <span>
              <strong>PSP (simulação)</strong>
              <span className="block text-xs text-mocha/70">
                Demonstração da confirmação automática: cobranças simuladas, confirmadas por um webhook simulado. Nenhum dinheiro real se
                move — é só para ver como fica a receita confirmada no painel. O PSP real (Mercado Pago) chega quando houver chaves.
              </span>
            </span>
          </label>
        </div>
      </div>

      <p className="text-xs text-mocha/70">
        A plataforma nunca taxa o seu café: a receita vem do Pro, não do apoio. No Free, 1 meta ativa e 7 dias de analytics; no Pro,
        metas ilimitadas, {formatBRL(1900)}/mês.
      </p>
    </div>
  );
}
