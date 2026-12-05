import { Award, Flame, Trophy } from "lucide-react";
import type { Badge, GamificationEntry, RankingEntry } from "@/models/entities";
import { formatBRL } from "@/models/payment";
import { streakLabel } from "@/models/gamification";

/** Selos do apoiador como etiquetas (mural público e ranking). */
export function BadgeChips({ badges }: { badges?: Badge[] }) {
  if (!badges || badges.length === 0) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {badges.map((badge) => (
        <span key={badge.id} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
          <Award className="size-3" />
          {badge.label}
        </span>
      ))}
    </span>
  );
}

/** Ranking público de apoiadores (só quem consentiu exibição). */
export function RankingList({ ranking }: { ranking: RankingEntry[] }) {
  if (ranking.length === 0) return null;
  return (
    <section className="mt-6 rounded-[28px] bg-white/80 p-6 shadow-lift ring-1 ring-black/5">
      <h2 className="flex items-center gap-2 text-lg font-extrabold">
        <Trophy className="size-5 text-brand-600" />
        Maiores apoiadores
      </h2>
      <p className="mt-1 text-xs text-mocha/70">Só aparecem aqui os apoiadores que quiseram ser vistos.</p>
      <ol className="mt-4 space-y-3">
        {ranking.map((entry, index) => (
          <li key={`${entry.name}-${index}`} className="flex items-start justify-between gap-3 border-t border-black/5 pt-3 first:border-0 first:pt-0">
            <div className="min-w-0">
              <p className="text-sm">
                <span className="mr-2 font-extrabold text-brand-600">#{index + 1}</span>
                <strong>{entry.name}</strong>
                <span className="text-mocha"> · {entry.confirmedCount} {entry.confirmedCount === 1 ? "café" : "cafés"}</span>
              </p>
              <BadgeChips badges={entry.badges} />
              {entry.streakMonths > 1 && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-orange-600">
                  <Flame className="size-3" />
                  {streakLabel(entry.streakMonths)}
                </p>
              )}
            </div>
            <span className="shrink-0 text-sm font-extrabold text-brand-600">{formatBRL(entry.totalCents)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Ranking do painel: o criador vê todos, com e-mail e consentimento. */
export function GamificationSection({ ranking }: { ranking: GamificationEntry[] }) {
  if (ranking.length === 0) {
    return <p className="text-sm text-mocha">Ainda não há apoiadores confirmados. Quando o primeiro café for confirmado, os selos e o ranking aparecem aqui — e na sua página pública, para quem consentir.</p>;
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-mocha">
        Selos automáticos: <strong>Primeiro café</strong>, <strong>5 cafés</strong>, <strong>10 cafés</strong> e <strong>Apoiador do mês</strong> (quem mais apoiou neste mês). O ranking público só mostra quem consentiu aparecer.
      </p>
      <ul className="space-y-2">
        {ranking.map((entry, index) => (
          <li key={`${entry.supporterEmail ?? entry.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 ring-1 ring-black/5">
            <div className="min-w-0">
              <p className="text-sm">
                <span className="mr-2 font-extrabold text-brand-600">#{index + 1}</span>
                <strong>{entry.name}</strong>
                {entry.supporterEmail && <span className="text-mocha"> · {entry.supporterEmail}</span>}
                {!entry.consented && <span className="ml-2 rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold text-mocha">sem exibição pública</span>}
              </p>
              <BadgeChips badges={entry.badges} />
              {entry.streakMonths > 1 && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-orange-600">
                  <Flame className="size-3" />
                  {streakLabel(entry.streakMonths)}
                </p>
              )}
            </div>
            <span className="text-sm">
              <strong className="text-brand-600">{formatBRL(entry.totalCents)}</strong>
              <span className="text-mocha"> · {entry.confirmedCount} {entry.confirmedCount === 1 ? "café" : "cafés"}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
