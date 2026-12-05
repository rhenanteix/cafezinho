"use client";

import { useState } from "react";
import { Check, HeartHandshake } from "lucide-react";
import type { ThankSettings } from "@/models/entities";
import { renderThankMessage, THANK_MESSAGE_MAX_LENGTH } from "@/models/thankCard";

interface Props {
  settings: ThankSettings;
  busy: boolean;
  onSave: (settings: { enabled: boolean; message: string | null }) => Promise<boolean>;
}

/**
 * Agradecimento automático (Fase 6 — P2-2): o criador liga, escreve a
 * mensagem com {nome} e {valor} e vê a prévia com um exemplo. Quando
 * ligado, todo apoio confirmado já nasce agradecido — o agradecimento
 * manual continua podendo editar o texto depois.
 */
export function ThankYouSection({ settings, busy, onSave }: Props) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [message, setMessage] = useState(settings.message ?? "");
  const [saved, setSaved] = useState(false);
  const preview = renderThankMessage(message || null, "Bia", 500);

  async function save() {
    const ok = await onSave({ enabled, message: message.trim() ? message.trim() : null });
    if (ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  }

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="mt-0.5 size-4 accent-brand-500" />
        <span>
          Agradecer automaticamente cada apoio confirmado
          <span className="block text-xs text-mocha/70">
            Quando ligado, o agradecimento aparece no mural junto com o apoio — sem você precisar clicar. Desligado, nada muda.
          </span>
        </span>
      </label>
      <div>
        <label htmlFor="auto-thank-message" className="text-sm font-semibold text-espresso">
          Sua mensagem de agradecimento
        </label>
        <textarea
          id="auto-thank-message"
          value={message}
          maxLength={THANK_MESSAGE_MAX_LENGTH}
          rows={2}
          placeholder="Valeu, {nome}! Seu café de {valor} chegou quentinho."
          onChange={(e) => setMessage(e.target.value)}
          className="mt-1.5 w-full resize-none rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <p className="mt-1 flex justify-between text-xs text-mocha/70">
          <span>
            Use <code className="rounded bg-black/5 px-1 py-0.5 font-semibold">{"{nome}"}</code> para o nome do apoiador e{" "}
            <code className="rounded bg-black/5 px-1 py-0.5 font-semibold">{"{valor}"}</code> para o valor do café.
          </span>
          <span className="tabular-nums">
            {message.length}/{THANK_MESSAGE_MAX_LENGTH}
          </span>
        </p>
      </div>
      <div className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <p className="flex items-start gap-2">
          <HeartHandshake className="mt-0.5 size-4 shrink-0" />
          <span>
            Prévia: “{preview}”
          </span>
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
        >
          {saved ? <Check className="size-4" /> : null}
          {saved ? "Salvo!" : "Salvar agradecimento automático"}
        </button>
      </div>
    </div>
  );
}
