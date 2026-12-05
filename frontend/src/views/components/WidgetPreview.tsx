"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { PixConfig } from "@/models/entities";
import type { WidgetConfig } from "@/models/widget";
import { phraseFor } from "@/models/widget";
import { PIX_AMOUNTS_CENTS } from "@/models/pix";
import { formatBRL } from "@/models/payment";
import { brCodeFor, PixQr } from "./PixSupport";

/** A xícara do Cafezinho — o mascote do widget (mesmo desenho do script
 * embutido, `backend/src/widget/widgetScript.ts`). */
export function CupMascot({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M24 16c0-3 3-3 3-6M34 16c0-3 3-3 3-6" stroke="#a78bfa" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M14 24h32v12a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12V24z" fill="#7c3aed" />
      <path d="M46 26h3a6 6 0 0 1 0 12h-4" stroke="#7c3aed" strokeWidth="4" fill="none" />
      <circle cx="26" cy="33" r="2.6" fill="#fff" />
      <circle cx="38" cy="33" r="2.6" fill="#fff" />
      <path d="M27 39c2.4 2.4 7.6 2.4 10 0" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

interface WidgetPreviewProps {
  config: WidgetConfig;
  creatorName: string;
  pix: PixConfig | null;
}

/**
 * Prévia ao vivo do widget (Fase 4 — P1-1): uma janela de navegador de
 * mentirinha mostrando o pedido no formato configurado, com a frase da
 * vez e o QR Code real do criador. Clicar na bolinha/barra abre o painel
 * — igual ao widget de verdade. Nenhum pagamento acontece na prévia.
 */
export function WidgetPreview({ config, creatorName, pix }: WidgetPreviewProps) {
  const [open, setOpen] = useState(config.format === "center");
  const [amountCents, setAmountCents] = useState(500);
  const [copied, setCopied] = useState(false);
  const phrase = phraseFor(config, 0, creatorName);
  const firstName = creatorName.split(" ")[0] || "o criador";
  const brCode = pix ? brCodeFor(pix, amountCents) : null;

  async function copyCode() {
    if (!brCode) return;
    try {
      await navigator.clipboard.writeText(brCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      return;
    }
  }

  const panel = open && (
    <div className="absolute right-3 bottom-20 z-10 w-[300px] rounded-2xl bg-white p-4 shadow-xl ring-1 ring-black/10 sm:right-4">
      <div className="flex items-start gap-2">
        <CupMascot size={36} />
        <div className="min-w-0">
          <p className="text-sm font-extrabold leading-tight">Pague um café para {firstName}</p>
          <p className="text-xs text-mocha">O Pix vai direto para {pix?.name ?? firstName}</p>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Fechar prévia" className="ml-auto text-lg leading-none text-mocha hover:text-espresso">
          ×
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed">{phrase}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {PIX_AMOUNTS_CENTS.map((cents) => (
          <button
            key={cents}
            type="button"
            onClick={() => setAmountCents(cents)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${amountCents === cents ? "bg-brand-gradient text-white ring-transparent" : "bg-brand-50 text-espresso ring-black/5"}`}
          >
            {formatBRL(cents)}
          </button>
        ))}
      </div>
      {brCode ? (
        <div className="mt-3 flex flex-col items-center">
          <PixQr brCode={brCode} size={132} label="Prévia do QR Code Pix" />
          <p className="mt-2 text-sm font-bold">{formatBRL(amountCents)}</p>
          <button type="button" onClick={copyCode} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-espresso px-3 py-1.5 text-xs font-bold text-white">
            {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
            {copied ? "Código copiado" : "Copiar código Pix"}
          </button>
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Configure sua chave Pix para ver o QR Code aqui.
        </p>
      )}
      <p className="mt-3 text-center text-[11px] text-mocha/60">Prévia — nenhum pagamento acontece aqui.</p>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-2xl ring-1 ring-black/10">
      <div className="flex items-center gap-2 bg-white px-3 py-2 ring-1 ring-black/5">
        <span className="size-2.5 rounded-full bg-red-300" />
        <span className="size-2.5 rounded-full bg-amber-300" />
        <span className="size-2.5 rounded-full bg-emerald-300" />
        <span className="ml-2 truncate rounded-md bg-latte/70 px-2 py-0.5 text-xs text-mocha">seusite.com.br</span>
      </div>
      <div className="relative h-[380px] bg-gradient-to-br from-latte/50 via-cream to-brand-50 p-4">
        <p className="text-lg font-extrabold text-espresso/80">Meu blog</p>
        <div className="mt-3 space-y-2">
          <div className="h-2.5 w-11/12 rounded bg-espresso/10" />
          <div className="h-2.5 w-9/12 rounded bg-espresso/10" />
          <div className="h-2.5 w-10/12 rounded bg-espresso/10" />
          <div className="h-2.5 w-7/12 rounded bg-espresso/10" />
        </div>

        {config.format === "banner" && (
          <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-white px-3 py-2 shadow-md">
            <CupMascot size={30} />
            <p className="min-w-0 flex-1 truncate text-xs font-medium">{phrase}</p>
            <button type="button" onClick={() => setOpen((v) => !v)} className="shrink-0 rounded-full bg-brand-gradient px-3 py-1.5 text-xs font-bold text-white">
              Pagar um café
            </button>
          </div>
        )}

        {config.format === "center" && (
          <div className="absolute inset-0 grid place-items-center p-4">
            <div className="w-full max-w-[300px] rounded-2xl bg-white p-4 shadow-xl ring-1 ring-black/10">
              <div className="flex items-start gap-2">
                <CupMascot size={36} />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold leading-tight">Pague um café para {firstName}</p>
                  <p className="text-xs text-mocha">O Pix vai direto para {pix?.name ?? firstName}</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed">{phrase}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {PIX_AMOUNTS_CENTS.map((cents) => (
                  <button
                    key={cents}
                    type="button"
                    onClick={() => setAmountCents(cents)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${amountCents === cents ? "bg-brand-gradient text-white ring-transparent" : "bg-brand-50 text-espresso ring-black/5"}`}
                  >
                    {formatBRL(cents)}
                  </button>
                ))}
              </div>
              {brCode ? (
                <div className="mt-3 flex flex-col items-center">
                  <PixQr brCode={brCode} size={132} label="Prévia do QR Code Pix" />
                  <p className="mt-2 text-sm font-bold">{formatBRL(amountCents)}</p>
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  Configure sua chave Pix para ver o QR Code aqui.
                </p>
              )}
              <p className="mt-3 text-center text-[11px] text-mocha/60">Prévia — nenhum pagamento acontece aqui.</p>
            </div>
          </div>
        )}

        {config.format === "corner" && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Abrir a prévia do widget"
            className="absolute right-4 bottom-4 grid size-16 place-items-center rounded-full bg-white shadow-xl ring-1 ring-black/10 transition hover:scale-105"
          >
            <CupMascot size={40} />
            {config.showBadge && (
              <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-red-600 text-[11px] font-bold text-white">1</span>
            )}
          </button>
        )}

        {config.format !== "center" && panel}
      </div>
    </div>
  );
}
