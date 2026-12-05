"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, Heart, Share2, X } from "lucide-react";
import { DEFAULT_THANK_MESSAGE, MESSAGE_MAX_LENGTH, type Support } from "@/models/entities";
import { formatBRL } from "@/models/payment";
import { buildThankShareText, thankCardUrl } from "@/models/thankCard";

interface Props {
  supports: Support[];
  decidingId: string | null;
  creatorName: string;
  slug: string;
  onDecide: (id: string, status: "confirmed" | "failed") => void;
  onThank: (id: string, message: string) => void;
  onToggleVisibility: (id: string, showPublic: boolean) => void;
}

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  pending: { label: "Aguardando confirmação", className: "bg-amber-100 text-amber-800" },
  confirmed: { label: "Recebido", className: "bg-emerald-100 text-emerald-800" },
  failed: { label: "Não recebido", className: "bg-red-100 text-red-700" },
};

function ThankBox({ support, busy, onThank }: { support: Support; busy: boolean; onThank: (id: string, message: string) => void }) {
  const [message, setMessage] = useState(support.thankMessage ?? DEFAULT_THANK_MESSAGE);
  const [editing, setEditing] = useState(!support.thankedAt);
  if (!editing) {
    return (
      <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        <p>
          <strong>Você agradeceu:</strong> “{support.thankMessage}”
        </p>
        <button type="button" onClick={() => setEditing(true)} className="mt-1 text-xs font-bold underline">
          Editar agradecimento
        </button>
      </div>
    );
  }
  return (
    <div className="mt-3 space-y-2 rounded-xl bg-latte/60 p-3 ring-1 ring-black/5">
      <label htmlFor={`thank-${support.id}`} className="text-xs font-bold text-espresso">
        Agradecer {support.supporterName ?? "o apoiador"} (1 clique — texto pronto ou escreva o seu)
      </label>
      <textarea
        id={`thank-${support.id}`}
        value={message}
        maxLength={MESSAGE_MAX_LENGTH}
        rows={2}
        onChange={(e) => setMessage(e.target.value)}
        className="w-full resize-none rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs tabular-nums text-mocha/60">
          {message.length}/{MESSAGE_MAX_LENGTH}
        </span>
        <button
          type="button"
          disabled={busy || message.trim().length === 0}
          onClick={() => {
            onThank(support.id, message.trim());
            setEditing(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-3.5 py-2 text-sm font-bold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
        >
          <Heart className="size-4" />
          {support.thankedAt ? "Atualizar agradecimento" : "Agradecer"}
        </button>
      </div>
    </div>
  );
}

/**
 * Cartão de agradecimento compartilhável (Fase 6 — P2-2): para apoios
 * confirmados e públicos, o criador copia o texto pronto e abre o
 * cartão (imagem SVG) para compartilhar no WhatsApp/Instagram.
 */
function ShareThankCard({ support, creatorName, slug }: { support: Support; creatorName: string; slug: string }) {
  const [copied, setCopied] = useState(false);
  if (support.status !== "confirmed" || !support.showPublic) return null;
  const cardUrl = typeof window !== "undefined" ? thankCardUrl(window.location.origin, slug, support.id) : "";
  async function copyText() {
    await navigator.clipboard.writeText(buildThankShareText(creatorName, support.supporterName, support.amountCents));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={copyText}
        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5"
      >
        {copied ? <Check className="size-4 text-emerald-600" /> : <Share2 className="size-4" />}
        {copied ? "Texto copiado" : "Copiar texto para compartilhar"}
      </button>
      <a
        href={cardUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5"
      >
        Ver cartão de agradecimento
      </a>
    </div>
  );
}

/**
 * Feed de apoios do painel: o criador vê quem disse que pagou e confirma
 * (o Pix caiu na conta dele) ou marca como não recebido. Só apoios
 * confirmados contam como "recebido" nas estatísticas. Depois de
 * confirmado, o criador agradece em 1 clique e pode ocultar/exibir a
 * mensagem no mural público.
 */
export function SupportsFeed({ supports, decidingId, creatorName, slug, onDecide, onThank, onToggleVisibility }: Props) {
  if (supports.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-black/10 px-4 py-6 text-center text-sm text-mocha/70">
        Nenhum apoio registrado ainda. Quando alguém pagar um café e avisar aqui, ele aparece nesta lista para você confirmar.
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {supports.map((support) => {
        const status = STATUS_LABEL[support.status] ?? STATUS_LABEL.pending;
        const deciding = decidingId === support.id;
        return (
          <li key={support.id} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[15px]">
                  <strong>{support.supporterName ?? "Anônimo"}</strong> •{" "}
                  <strong className="text-brand-600">{formatBRL(support.amountCents)}</strong>
                </p>
                {support.supporterEmail && <p className="mt-0.5 truncate text-xs text-mocha/70">{support.supporterEmail}</p>}
                <p className="mt-0.5 text-xs text-mocha/60">
                  {new Date(support.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  {support.showPublic ? " • aparece no mural" : " • oculto do mural"}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${status.className}`}>{status.label}</span>
            </div>
            {support.message && <p className="mt-2 text-sm leading-relaxed text-mocha">“{support.message}”</p>}
            {support.status === "pending" && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => onDecide(support.id, "confirmed")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-2 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Check className="size-4" />
                  Confirmar recebimento
                </button>
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => onDecide(support.id, "failed")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-red-700 ring-1 ring-black/10 transition hover:bg-red-50 disabled:opacity-50"
                >
                  <X className="size-4" />
                  Não recebi
                </button>
              </div>
            )}
            {support.status === "confirmed" && (
              <>
                <ThankBox support={support} busy={deciding} onThank={onThank} />
                <ShareThankCard support={support} creatorName={creatorName} slug={slug} />
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => onToggleVisibility(support.id, !support.showPublic)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5 disabled:opacity-50"
                >
                  {support.showPublic ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  {support.showPublic ? "Ocultar do mural" : "Mostrar no mural"}
                </button>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
