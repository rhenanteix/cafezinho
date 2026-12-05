"use client";

import { useMemo, useState } from "react";
import { Check, Copy, LoaderCircle, Plus, Save, X } from "lucide-react";
import type { PixConfig } from "@/models/entities";
import type { WidgetConfig } from "@/models/widget";
import {
  INSTALL_GUIDES,
  WIDGET_FORMATS,
  WIDGET_PHRASE_MAX,
  WIDGET_PHRASE_MAX_LENGTH,
  buildWidgetSnippet,
  evaluateWidgetForUrl,
} from "@/models/widget";
import { useWidgetViewModel } from "@/viewmodels/useWidgetViewModel";
import { Button } from "./Button";
import { ProLock } from "./ProLock";
import { WidgetPreview } from "./WidgetPreview";

function NumberField({
  id,
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-espresso">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const parsed = Number.parseInt(e.target.value, 10);
          if (Number.isFinite(parsed)) onChange(Math.min(max, Math.max(min, parsed)));
        }}
        className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
      />
      <p className="text-xs text-mocha/70">{hint}</p>
    </div>
  );
}

function UrlList({
  title,
  hint,
  values,
  placeholder,
  onAdd,
  onRemove,
}: {
  title: string;
  hint: string;
  values: string[];
  placeholder: string;
  onAdd: (value: string) => void;
  onRemove: (index: number) => void;
}) {
  const [draft, setDraft] = useState("");
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-espresso">{title}</p>
      <p className="text-xs text-mocha/70">{hint}</p>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAdd(draft);
              setDraft("");
            }
          }}
          placeholder={placeholder}
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none placeholder:text-mocha/40 focus:ring-2 focus:ring-brand-400"
        />
        <Button
          variant="secondary"
          onClick={() => {
            onAdd(draft);
            setDraft("");
          }}
        >
          Adicionar
        </Button>
      </div>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((pattern, i) => (
            <li key={`${pattern}-${i}`} className="flex items-center gap-1.5 rounded-full bg-latte/70 py-1 pl-3 pr-1.5 text-xs font-medium">
              <span className="max-w-56 truncate">{pattern}</span>
              <button type="button" onClick={() => onRemove(i)} aria-label={`Remover ${pattern}`} className="grid size-5 place-items-center rounded-full hover:bg-black/10">
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface WidgetConfiguratorProps {
  slug: string;
  creatorName: string;
  pix: PixConfig | null;
  /** O widget é Pro (Fase 5 — §5.3): no Free, ligar é bloqueado. */
  plan: "free" | "pro";
}

/**
 * Configurador do widget (Fase 4 — P1-1): frases com escalonamento,
 * frequência com teto, aparência, URLs, prévia ao vivo, guias de
 * instalação e teste de URL. Salva em `/me/widget`, separado do perfil.
 */
export function WidgetConfigurator({ slug, creatorName, pix, plan }: WidgetConfiguratorProps) {
  const vm = useWidgetViewModel();
  const [guideId, setGuideId] = useState(INSTALL_GUIDES[0].id);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [testUrl, setTestUrl] = useState("");
  const [testResult, setTestResult] = useState<{ show: boolean; reason: string } | null>(null);

  const siteOrigin = typeof window !== "undefined" ? window.location.origin : "";
  const snippet = useMemo(() => buildWidgetSnippet(siteOrigin, slug), [siteOrigin, slug]);
  const guide = INSTALL_GUIDES.find((g) => g.id === guideId) ?? INSTALL_GUIDES[0];
  const config: WidgetConfig | null = vm.config;

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } catch {
      return;
    }
  }

  function runUrlTest() {
    if (!config || !testUrl.trim()) return;
    setTestResult(evaluateWidgetForUrl(config, testUrl.trim()));
  }

  if (vm.loading || !config) {
    return (
      <div className="flex items-center justify-center py-8">
        <LoaderCircle className="size-6 animate-spin text-brand-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {plan !== "pro" && <ProLock feature="O widget insistente" />}
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-latte/60 p-4 ring-1 ring-black/5">
        <input
          type="checkbox"
          checked={config.enabled}
          disabled={plan !== "pro"}
          title={plan !== "pro" ? "O widget insistente é recurso do plano Pro" : undefined}
          onChange={(e) => vm.set({ enabled: e.target.checked })}
          className="mt-0.5 size-4 accent-brand-500 disabled:opacity-50"
        />
        <span className="text-sm">
          <strong>Widget ativado</strong>
          <span className="block text-mocha">
            A xícara pede um café no seu próprio site ou blog. Sem som, sem bloquear a página, e sempre dentro dos limites abaixo — o visitante fecha fácil e pode pedir para não ver mais.
          </span>
        </span>
      </label>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-espresso">
          Frases da xícara <span className="font-normal text-mocha/70">(até {WIDGET_PHRASE_MAX} tentativas — a cada pedido, ela usa a próxima; {"{nome}"} vira o seu primeiro nome)</span>
        </p>
        {config.phrases.map((phrase, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="mt-3 w-20 shrink-0 text-right text-xs font-bold text-mocha/70">Tentativa {i + 1}</span>
            <input
              value={phrase}
              maxLength={WIDGET_PHRASE_MAX_LENGTH}
              onChange={(e) => vm.setPhrase(i, e.target.value)}
              aria-label={`Frase da tentativa ${i + 1}`}
              className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
            />
            <button
              type="button"
              onClick={() => vm.removePhrase(i)}
              disabled={config.phrases.length <= 1}
              aria-label={`Remover frase ${i + 1}`}
              className="mt-2.5 grid size-8 shrink-0 place-items-center rounded-full text-mocha hover:bg-black/5 disabled:opacity-30"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={vm.addPhrase} disabled={config.phrases.length >= WIDGET_PHRASE_MAX} icon={<Plus className="size-4" />}>
          Adicionar frase ({config.phrases.length}/{WIDGET_PHRASE_MAX})
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField id="widget-first-delay" label="Primeira aparição (segundos)" hint="Quanto tempo depois de abrir a página o pedido aparece." value={config.firstDelaySeconds} min={0} max={120} onChange={(v) => vm.set({ firstDelaySeconds: v })} />
        <NumberField id="widget-interval" label="Intervalo entre pedidos (segundos)" hint="Tempo mínimo entre um pedido e o próximo na mesma visita." value={config.intervalSeconds} min={10} max={300} onChange={(v) => vm.set({ intervalSeconds: v })} />
        <NumberField id="widget-max-visit" label="Máximo por visita" hint="Quantas vezes o pedido pode aparecer na mesma visita." value={config.maxPerVisit} min={1} max={5} onChange={(v) => vm.set({ maxPerVisit: v })} />
        <NumberField id="widget-remind" label="Pedir de novo em (dias)" hint="Depois de fechado, quantos dias até o pedido voltar." value={config.remindAfterDays} min={1} max={30} onChange={(v) => vm.set({ remindAfterDays: v })} />
        <NumberField id="widget-max-total" label="Máximo total" hint="Quantas vezes o pedido aparece para o mesmo visitante, no total." value={config.maxTotal} min={1} max={50} onChange={(v) => vm.set({ maxTotal: v })} />
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-espresso">Aparência</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {WIDGET_FORMATS.map((format) => (
            <button
              key={format.id}
              type="button"
              onClick={() => vm.set({ format: format.id })}
              className={`rounded-2xl p-4 text-left ring-1 transition ${config.format === format.id ? "bg-brand-50 ring-brand-400" : "bg-white ring-black/10 hover:bg-latte/50"}`}
            >
              <span className="block text-sm font-bold">{format.label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-mocha">{format.hint}</span>
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={config.showBadge} onChange={(e) => vm.set({ showBadge: e.target.checked })} className="size-4 accent-brand-500" />
          Mostrar o selo com o número da tentativa na bolinha do canto
        </label>
      </div>

      <div className="space-y-5">
        <UrlList
          title="Onde mostrar"
          hint="Vazio = em todas as páginas. Um trecho casa quando a URL contém ele — ex.: /blog mostra em todas as páginas do blog."
          values={config.showUrls}
          placeholder="Ex: /blog"
          onAdd={(value) => vm.addUrl("showUrls", value)}
          onRemove={(i) => vm.removeUrl("showUrls", i)}
        />
        <UrlList
          title="Nunca mostrar"
          hint="Sempre respeitado, mesmo que a URL também esteja em “onde mostrar”."
          values={config.hideUrls}
          placeholder="Ex: /checkout"
          onAdd={(value) => vm.addUrl("hideUrls", value)}
          onRemove={(i) => vm.removeUrl("hideUrls", i)}
        />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-espresso">Prévia ao vivo</p>
        <WidgetPreview config={config} creatorName={creatorName} pix={pix} />
      </div>

      <div className="space-y-3 border-t border-black/5 pt-5">
        <p className="text-sm font-semibold text-espresso">Instalar no seu site</p>
        <div className="flex flex-wrap gap-2">
          {INSTALL_GUIDES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGuideId(g.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${guideId === g.id ? "bg-brand-gradient text-white ring-transparent" : "bg-white text-espresso ring-black/10"}`}
            >
              {g.title}
            </button>
          ))}
        </div>
        <p className="text-sm text-mocha">{guide.intro}</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-mocha">
          {guide.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        <pre className="overflow-x-auto rounded-2xl bg-espresso p-4 text-xs leading-relaxed text-latte">{snippet}</pre>
        <Button variant="secondary" size="sm" onClick={copySnippet} icon={copiedSnippet ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}>
          {copiedSnippet ? "Código copiado" : "Copiar código"}
        </Button>
      </div>

      <div className="space-y-3 border-t border-black/5 pt-5">
        <p className="text-sm font-semibold text-espresso">Testar uma URL</p>
        <p className="text-xs text-mocha/70">Veja se o widget apareceria numa página do seu site, com a config atual e para um visitante novo.</p>
        <div className="flex gap-2">
          <input
            value={testUrl}
            onChange={(e) => {
              setTestUrl(e.target.value);
              setTestResult(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                runUrlTest();
              }
            }}
            placeholder="Ex: https://seusite.com.br/blog/meu-post"
            className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none placeholder:text-mocha/40 focus:ring-2 focus:ring-brand-400"
          />
          <Button variant="secondary" onClick={runUrlTest} disabled={!testUrl.trim()}>
            Testar
          </Button>
        </div>
        {testResult && (
          <p className={`rounded-2xl px-4 py-3 text-sm font-medium ${testResult.show ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100" : "bg-amber-50 text-amber-800 ring-1 ring-amber-100"}`}>
            {testResult.reason}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-black/5 pt-5">
        <Button onClick={vm.save} loading={vm.saving} icon={<Save className="size-4" />}>
          Salvar widget
        </Button>
        {vm.feedback && (
          <p className={`text-sm font-medium ${vm.feedback.type === "success" ? "text-emerald-700" : "text-red-600"}`}>{vm.feedback.message}</p>
        )}
      </div>
    </div>
  );
}
