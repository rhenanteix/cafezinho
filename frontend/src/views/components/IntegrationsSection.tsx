"use client";

import { useState } from "react";
import { Check, Copy, Eye, EyeOff, Trash2, Webhook } from "lucide-react";
import type { CreatorWebhook } from "@/models/entities";
import { CREATOR_WEBHOOK_EVENT_LABELS, CREATOR_WEBHOOK_EVENTS, overlayJsonUrl, overlayUrl, type CreatorWebhookEvent } from "@/models/integrations";

interface Props {
  slug: string;
  webhooks: CreatorWebhook[];
  onCreate: (payload: { url: string; events: CreatorWebhookEvent[] }) => Promise<{ secret: string } | null>;
  onToggle: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
}

/**
 * Integrações (Fase 6 — P2-5): webhook do criador (POST JSON assinado
 * com HMAC a cada evento) + alerta para OBS/Streamlabs (fonte de
 * navegador com os últimos apoios confirmados).
 */
export function IntegrationsSection({ slug, webhooks, onCreate, onToggle, onDelete }: Props) {
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<CreatorWebhookEvent[]>(["support_confirmed"]);
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  function toggleEvent(event: CreatorWebhookEvent) {
    setEvents((prev) => (prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]));
  }

  async function create() {
    if (!url.trim() || events.length === 0) return;
    const result = await onCreate({ url: url.trim(), events });
    if (result) {
      setSecret(result.secret);
      setUrl("");
    }
  }

  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h3 className="flex items-center gap-2 font-bold">
          <Webhook className="size-5 text-brand-600" />
          Webhook do criador
        </h3>
        <p className="text-sm text-mocha">
          Receba um POST JSON na sua URL a cada evento, com assinatura HMAC-SHA256 no cabeçalho{" "}
          <code className="rounded bg-black/5 px-1 py-0.5 font-semibold">x-cafezinho-signature</code> e o evento em{" "}
          <code className="rounded bg-black/5 px-1 py-0.5 font-semibold">x-cafezinho-event</code>. O corpo é{" "}
          <code className="rounded bg-black/5 px-1 py-0.5 font-semibold">{"{ event, createdAt, data }"}</code>.
        </p>
        <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://seu-servidor.com.br/hook"
            inputMode="url"
            className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
          />
          <div className="flex flex-wrap gap-2">
            {CREATOR_WEBHOOK_EVENTS.map((event) => (
              <label key={event} className="flex cursor-pointer items-center gap-2 rounded-full bg-black/[0.03] px-3 py-2 text-sm ring-1 ring-black/5">
                <input type="checkbox" checked={events.includes(event)} onChange={() => toggleEvent(event)} className="size-4 accent-brand-500" />
                {CREATOR_WEBHOOK_EVENT_LABELS[event]}
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={!url.trim() || events.length === 0}
            onClick={create}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
          >
            Criar webhook
          </button>
          {secret && (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-100">
              <p className="font-bold">Guarde este segredo agora — ele não aparece de novo:</p>
              <p className="mt-1 break-all font-mono text-xs">{secret}</p>
              <p className="mt-1 text-xs">Valide o cabeçalho com HMAC-SHA256 do corpo usando este segredo.</p>
            </div>
          )}
        </div>
        {webhooks.length === 0 ? (
          <p className="text-sm text-mocha">Nenhum webhook cadastrado.</p>
        ) : (
          <ul className="space-y-2">
            {webhooks.map((webhook) => (
              <li key={webhook.id} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-all text-sm font-bold">{webhook.url}</p>
                    <p className="mt-0.5 text-xs text-mocha">
                      {webhook.events.map((e) => CREATOR_WEBHOOK_EVENT_LABELS[e]).join(" · ")}
                      {webhook.lastStatus !== null && (
                        <span className="ml-2">
                          última entrega: {webhook.lastStatus === 0 ? "falhou (sem resposta)" : `HTTP ${webhook.lastStatus}`}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => onToggle(webhook.id, !webhook.active)}
                      aria-label={webhook.active ? "Desativar webhook" : "Ativar webhook"}
                      className="rounded-full p-2 text-mocha transition hover:bg-black/5"
                    >
                      {webhook.active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                    </button>
                    <button type="button" onClick={() => onDelete(webhook.id)} aria-label="Apagar webhook" className="rounded-full p-2 text-mocha transition hover:bg-red-50 hover:text-red-700">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
                {!webhook.active && <p className="mt-1 text-xs font-semibold text-amber-700">Pausado — nenhuma entrega enquanto estiver desligado.</p>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4 border-t border-black/5 pt-5">
        <h3 className="font-bold">Alerta para OBS / Streamlabs</h3>
        <p className="text-sm text-mocha">
          Mostre os últimos cafés confirmados na sua live. No OBS: adicione uma fonte <strong>Navegador</strong> com a URL abaixo (largura 800, altura 600). A página atualiza sozinha a cada 30 segundos. Só aparecem apoios confirmados e com consentimento.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => copy(overlayUrl(origin, slug), "overlay")}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5"
          >
            {copied === "overlay" ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
            {copied === "overlay" ? "URL copiada" : "Copiar URL do overlay"}
          </button>
          <button
            type="button"
            onClick={() => copy(overlayJsonUrl(origin, slug), "json")}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5"
          >
            {copied === "json" ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
            {copied === "json" ? "URL copiada" : "Copiar versão JSON"}
          </button>
        </div>
        <p className="break-all rounded-xl bg-black/[0.03] px-3 py-2 font-mono text-xs text-mocha">{overlayUrl(origin, slug)}</p>
      </div>
    </div>
  );
}
