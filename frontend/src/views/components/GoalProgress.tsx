"use client";

import { CalendarDays, PartyPopper, Target } from "lucide-react";
import type { Goal } from "@/models/entities";
import { formatBRL } from "@/models/payment";

/** Barra de progresso de uma meta (só apoios confirmados contam). */
export function GoalBar({ raisedCents, targetCents, percent }: { raisedCents: number; targetCents: number; percent: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>
          <strong className="text-brand-600">{formatBRL(raisedCents)}</strong>{" "}
          <span className="text-mocha">de {formatBRL(targetCents)}</span>
        </span>
        <span className="font-bold tabular-nums">{percent}%</span>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-black/8" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-brand-gradient transition-all" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function deadlineLabel(deadline: string | null): string | null {
  if (!deadline) return null;
  return new Date(deadline).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

/** Cartão público de uma meta: título, barra e celebração quando batida. */
export function PublicGoalCard({ goal }: { goal: Goal }) {
  const completed = goal.status === "completed";
  const deadline = deadlineLabel(goal.deadline);
  return (
    <section className="rounded-[28px] bg-white p-6 shadow-lift ring-1 ring-black/5">
      <div className="flex items-start gap-3">
        {goal.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={goal.imageUrl} alt="" className="size-12 shrink-0 rounded-2xl object-cover ring-1 ring-black/5" />
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <Target className="size-6" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold leading-tight">{goal.title}</h2>
          {deadline && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-mocha/70">
              <CalendarDays className="size-3.5" />
              Prazo: {deadline}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4">
        <GoalBar raisedCents={goal.raisedCents} targetCents={goal.targetCents} percent={goal.percent} />
      </div>
      {completed ? (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
          <PartyPopper className="size-5 shrink-0" />
          Meta batida! Obrigado a todo mundo que apoiou.
        </p>
      ) : (
        <p className="mt-3 text-sm text-mocha">
          {goal.confirmedCount === 0
            ? "Seja a primeira pessoa a apoiar esta meta."
            : `${goal.confirmedCount} ${goal.confirmedCount === 1 ? "café confirmado" : "cafés confirmados"} para esta meta.`}
        </p>
      )}
    </section>
  );
}
