"use client";

import { Download, LoaderCircle } from "lucide-react";
import { ANALYTICS_PERIODS, deltaLabel, shortDate, type Analytics } from "@/models/analytics";
import { formatBRL } from "@/models/payment";
import { Button } from "./Button";

interface Props {
  analytics: Analytics | null;
  days: number;
  loading: boolean;
  exporting: boolean;
  /** Free vê só 7 dias e não exporta CSV (Fase 5 — §5.3). */
  pro: boolean;
  onDaysChange: (days: number) => void;
  onExport: () => void;
}

function Stat({ label, value, previous }: { label: string; value: string; previous: number }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
      <p className="text-xs font-bold uppercase tracking-wide text-mocha/70">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-mocha">período anterior: {previous}</p>
    </div>
  );
}

/**
 * Dashboard de analytics (Fase 3 — P1-4): série diária, conversão por
 * botão/valor, origem e exportação CSV. Tudo com dados reais — sem dados,
 * os números são zero e a tabela vem vazia com aviso, nunca inventada.
 */
export function AnalyticsSection({ analytics, days, loading, exporting, pro, onDaysChange, onExport }: Props) {
  const totals = analytics?.totals;
  const hasData = totals && (totals.views > 0 || totals.clicks > 0 || totals.supportsConfirmed > 0);
  const periods = pro ? ANALYTICS_PERIODS : ([7] as const);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {periods.map((period) => (
          <button
            key={period}
            type="button"
            onClick={() => onDaysChange(period)}
            className={`rounded-full px-4 py-2 text-sm font-bold ring-1 transition ${
              days === period ? "bg-espresso text-white ring-transparent" : "bg-white text-espresso ring-black/10 hover:bg-black/5"
            }`}
          >
            {period} dias
          </button>
        ))}
        <span className="ml-auto text-xs text-mocha">
          {analytics ? `comparando com os ${analytics.days} dias anteriores` : ""}
          {analytics?.limitedToDays ? ` • plano Free: até ${analytics.limitedToDays} dias` : ""}
        </span>
        {pro ? (
          <Button variant="secondary" size="sm" onClick={onExport} loading={exporting} disabled={!analytics} icon={<Download className="size-4" />}>
            Exportar CSV
          </Button>
        ) : (
          <span className="text-xs font-semibold text-mocha">Exportar CSV é Pro</span>
        )}
      </div>

      {loading && !analytics ? (
        <p className="flex items-center gap-2 text-sm text-mocha">
          <LoaderCircle className="size-4 animate-spin" /> Carregando analytics…
        </p>
      ) : !analytics ? (
        <p className="text-sm text-mocha">Não foi possível carregar o analytics agora. Tente recarregar a página.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Visitas" value={`${totals!.views} (${deltaLabel(totals!.views, analytics.previousTotals.views)})`} previous={analytics.previousTotals.views} />
            <Stat label="Cliques" value={`${totals!.clicks} (${deltaLabel(totals!.clicks, analytics.previousTotals.clicks)})`} previous={analytics.previousTotals.clicks} />
            <Stat label="Cafés confirmados" value={`${totals!.supportsConfirmed} (${deltaLabel(totals!.supportsConfirmed, analytics.previousTotals.supportsConfirmed)})`} previous={analytics.previousTotals.supportsConfirmed} />
            <Stat label="Valor confirmado" value={formatBRL(totals!.confirmedAmountCents)} previous={analytics.previousTotals.confirmedAmountCents} />
          </div>

          {!hasData && (
            <p className="rounded-2xl bg-latte/60 px-4 py-3 text-sm text-mocha">
              Ainda não há dados neste período. Compartilhe sua página — visitas, cliques e apoios aparecem aqui por dia.
            </p>
          )}

          {analytics.series.length > 0 && hasData && (
            <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wide text-mocha/70">
                    <th className="px-4 py-3 font-bold">Dia</th>
                    <th className="px-4 py-3 text-right font-bold">Visitas</th>
                    <th className="px-4 py-3 text-right font-bold">Cliques</th>
                    <th className="px-4 py-3 text-right font-bold">Cafés</th>
                    <th className="px-4 py-3 text-right font-bold">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {[...analytics.series].reverse().map((point) => (
                    <tr key={point.date} className="border-b border-black/5 last:border-0">
                      <td className="px-4 py-2.5 font-semibold">{shortDate(point.date)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{point.views}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{point.clicks}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{point.supportsConfirmed}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatBRL(point.confirmedAmountCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold">Conversão por botão</h3>
            <p className="mt-0.5 text-xs text-mocha">Cliques que viraram apoio confirmado neste período.</p>
            <ul className="mt-3 space-y-2">
              {analytics.conversionByLink.map((row) => (
                <li key={row.paymentLinkId ?? "pix"} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-black/5">
                  <span className="font-semibold">{row.label}</span>
                  <span className="text-mocha">
                    {row.clicks} {row.clicks === 1 ? "clique" : "cliques"} → {row.confirmedCount}{" "}
                    {row.confirmedCount === 1 ? "café" : "cafés"} ({formatBRL(row.confirmedAmountCents)}) •{" "}
                    <strong className="text-espresso">{row.conversionRate === null ? "—" : `${row.conversionRate.toLocaleString("pt-BR")}%`}</strong>
                  </span>
                </li>
              ))}
            </ul>
            {analytics.conversionByAmount.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {analytics.conversionByAmount.map((row) => (
                  <span key={row.amountCents} className="rounded-full bg-latte/70 px-3 py-1 text-xs font-medium text-mocha">
                    {formatBRL(row.amountCents)}: <strong className="text-espresso">{row.confirmedCount} cafés</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold">De onde veio cada visita e apoio</h3>
            {analytics.origins.length === 0 ? (
              <p className="mt-1 text-sm text-mocha">Nenhuma origem registrada neste período.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {analytics.origins.map((origin) => (
                  <li key={origin.source} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-black/5">
                    <span className="font-semibold">{origin.source}</span>
                    <span className="text-mocha">
                      {origin.views} visitas • {origin.clicks} cliques • {origin.confirmedCount} cafés ({formatBRL(origin.confirmedAmountCents)})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {analytics.recentSupports.length > 0 && (
            <div>
              <h3 className="text-sm font-bold">Últimos apoios confirmados e sua origem</h3>
              <ul className="mt-3 space-y-2">
                {analytics.recentSupports.map((support) => (
                  <li key={support.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-black/5">
                    <span>
                      <strong>{support.supporterName ?? "Anônimo"}</strong> • {formatBRL(support.amountCents)}
                    </span>
                    <span className="text-mocha">
                      via {support.source} • {new Date(support.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
