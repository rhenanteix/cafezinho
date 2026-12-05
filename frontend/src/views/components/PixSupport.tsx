"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Coffee, Copy, QrCode } from "lucide-react";
import type { Campaign, Goal, PixConfig, PublicSupport } from "@/models/entities";
import { MESSAGE_MAX_LENGTH } from "@/models/entities";
import { buildBrCode, PIX_AMOUNTS_CENTS } from "@/models/pix";
import { formatBRL, parseBRL } from "@/models/payment";
import { creatorService, type CreateSupportPayload } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { Button } from "./Button";
import { TextAreaField, TextField } from "./Field";
import { BadgeChips } from "./GamificationSection";

/** Renderiza um BR Code como QR Code (imagem gerada no cliente). */
export function PixQr({ brCode, size = 216, label }: { brCode: string; size?: number; label?: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(brCode, { width: size, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => active && setDataUrl(url))
      .catch(() => active && setDataUrl(null));
    return () => {
      active = false;
    };
  }, [brCode, size]);

  if (!dataUrl) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={dataUrl} alt={label ?? "QR Code Pix"} width={size} height={size} className="rounded-2xl bg-white" />;
}

/** Monta o BR Code a partir da config Pix; null quando a config é inválida. */
export function brCodeFor(pix: PixConfig, amountCents: number | null): string | null {
  try {
    return buildBrCode({ key: pix.key, keyType: pix.keyType, name: pix.name, city: pix.city, amountCents });
  } catch {
    return null;
  }
}

/** Prévia do QR (cadastro/painel): mostra como o QR do criador vai ficar. */
export function PixTestQr({ pix, amountCents = 500 }: { pix: PixConfig; amountCents?: number }) {
  const brCode = brCodeFor(pix, amountCents);
  if (!brCode) return null;
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-latte/60 p-4 ring-1 ring-black/5">
      <PixQr brCode={brCode} size={120} label="Prévia do QR Code Pix" />
      <div className="text-sm">
        <p className="font-bold">Prévia do QR Code</p>
        <p className="mt-1 leading-relaxed text-mocha">
          É assim que seu QR vai aparecer na página, no valor de {formatBRL(amountCents)}. O Pix cai direto na sua conta.
        </p>
      </div>
    </div>
  );
}

function newIdempotencyKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `apoio-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

interface PixSupportProps {
  creator: { slug: string; name: string; pix: PixConfig };
  /** Metas ativas do criador: o apoiador escolhe para qual meta vai o café. */
  goals?: Goal[];
  /** Campanhas ativas: o apoiador escolhe para qual campanha vai o café. */
  campaigns?: Campaign[];
  /** Campanha pré-selecionada (página da campanha). */
  preselectedCampaignId?: string | null;
  /** "Café do dia" (Fase 3 — P1-6): valor sugerido em destaque na página. */
  featuredAmountCents?: number | null;
  onSupported?: () => void;
}

/**
 * Fluxo Pix da página pública: escolhe o valor, mostra o QR Code + o
 * código copia-e-cola, e deixa o apoiador avisar que pagou ("já paguei").
 * O pagamento acontece no banco do apoiador, fora da plataforma — por
 * isso o apoio nasce como pendente e só vira confirmado quando o criador
 * confirma o recebimento no painel.
 */
export function PixSupport({ creator, goals = [], campaigns = [], preselectedCampaignId = null, featuredAmountCents = null, onSupported }: PixSupportProps) {
  const [amountCents, setAmountCents] = useState<number | null>(featuredAmountCents ?? 500);
  const [customValue, setCustomValue] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [supporterName, setSupporterName] = useState("");
  const [message, setMessage] = useState("");
  const [showPublic, setShowPublic] = useState(true);
  const [goalId, setGoalId] = useState<string | null>(null);
  const [campaignId, setCampaignId] = useState<string | null>(preselectedCampaignId);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const idempotencyKeyRef = useRef<string | null>(null);

  const activeGoals = goals.filter((g) => g.status === "active");
  const activeCampaigns = campaigns.filter((c) => c.status === "active");

  const brCode = useMemo(() => brCodeFor(creator.pix, amountCents), [creator.pix, amountCents]);
  const firstName = creator.name.split(" ")[0];

  async function copyCode() {
    if (!brCode) return;
    try {
      await navigator.clipboard.writeText(brCode);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function pickAmount(cents: number | null) {
    setAmountCents(cents);
    if (cents !== null) setCustomValue("");
  }

  function applyCustom() {
    const value = Math.round(parseBRL(customValue) * 100);
    if (value >= 100) setAmountCents(value);
  }

  async function submitSupport() {
    if (!amountCents || amountCents < 100) {
      setError("Escolha um valor a partir de R$ 1,00.");
      return;
    }
    if (message.trim().length > MESSAGE_MAX_LENGTH) {
      setError(`A mensagem tem no máximo ${MESSAGE_MAX_LENGTH} caracteres.`);
      return;
    }
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = newIdempotencyKey();
    const payload: CreateSupportPayload = {
      amountCents,
      supporterName: supporterName.trim() || null,
      message: message.trim() || null,
      showPublic,
      goalId: goalId || null,
      campaignId: campaignId || null,
      idempotencyKey: idempotencyKeyRef.current,
    };
    setSubmitting(true);
    setError(undefined);
    try {
      await creatorService.createSupport(creator.slug, payload);
      setDone(true);
      onSupported?.();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível registrar o apoio. Tente de novo.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-[28px] bg-white p-6 text-center shadow-lift ring-1 ring-black/5">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
          <Check className="size-7" />
        </span>
        <h2 className="mt-4 text-xl font-extrabold">Apoio registrado, valeu!</h2>
        <p className="mt-2 text-sm leading-relaxed text-mocha">
          {firstName} vai confirmar o recebimento no painel — assim que confirmar, seu café aparece no mural abaixo.
        </p>
        <p className="mt-3 text-sm font-semibold">{formatBRL(amountCents ?? 0)} para {creator.name}</p>
      </div>
    );
  }

  return (
    <div className="rounded-[28px] bg-white p-6 shadow-lift ring-1 ring-black/5">
      <div className="flex items-center gap-2">
        <Coffee className="size-5 text-brand-600" />
        <h2 className="text-lg font-extrabold">Pague um café com Pix</h2>
      </div>
      <p className="mt-1 text-sm text-mocha">
        Escolha o valor e pague com o app do seu banco. O Pix vai direto para {creator.pix.name}.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {PIX_AMOUNTS_CENTS.map((cents) => (
          <button
            key={cents}
            type="button"
            onClick={() => pickAmount(cents)}
            className={`relative rounded-full px-4 py-2 text-sm font-bold ring-1 transition ${
              amountCents === cents ? "bg-brand-gradient text-white shadow-glow ring-transparent" : "bg-brand-50 text-espresso ring-black/5 hover:bg-brand-100"
            }`}
          >
            {formatBRL(cents)}
            {featuredAmountCents === cents && (
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-950">
                Café do dia
              </span>
            )}
          </button>
        ))}
        <button
          type="button"
          onClick={() => pickAmount(null)}
          className={`rounded-full px-4 py-2 text-sm font-bold ring-1 transition ${
            amountCents === null ? "bg-brand-gradient text-white shadow-glow ring-transparent" : "bg-brand-50 text-espresso ring-black/5 hover:bg-brand-100"
          }`}
        >
          Outro valor
        </button>
      </div>

      {amountCents === null && (
        <div className="mt-3 flex gap-2">
          <input
            value={customValue}
            onChange={(e) => setCustomValue(e.target.value)}
            onBlur={applyCustom}
            inputMode="decimal"
            placeholder="Ex: 12,50"
            aria-label="Outro valor em reais"
            className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none placeholder:text-mocha/40 focus:ring-2 focus:ring-brand-400"
          />
          <Button variant="secondary" onClick={applyCustom}>
            Aplicar
          </Button>
        </div>
      )}

      {brCode ? (
        <div className="mt-5 flex flex-col items-center">
          <PixQr brCode={brCode} size={216} label={`QR Code Pix de ${formatBRL(amountCents ?? 0)} para ${creator.pix.name}`} />
          <p className="mt-3 text-center text-sm font-bold">{formatBRL(amountCents ?? 0)}</p>
          <p className="text-xs text-mocha/70">
            para {creator.pix.name} • {creator.pix.city}
          </p>
          <button
            type="button"
            onClick={copyCode}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-espresso px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
          >
            {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
            {copied ? "Código copiado" : "Copiar código Pix"}
          </button>
          <p className="mt-2 flex items-center gap-1.5 text-center text-xs text-mocha/70">
            <QrCode className="size-3.5 shrink-0" />
            Pix copia e cola — funciona em qualquer banco.
          </p>
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          {amountCents === null ? "Digite um valor a partir de R$ 1,00 para gerar o QR Code." : "Não foi possível gerar o QR Code agora."}
        </p>
      )}

      {!showForm ? (
        <Button className="mt-5 w-full" onClick={() => setShowForm(true)} disabled={!brCode}>
          Já paguei — avisar {firstName}
        </Button>
      ) : (
        <div className="mt-5 space-y-4 border-t border-black/5 pt-5">
          <p className="text-sm font-bold">Avisar que o Pix foi enviado</p>
          <TextField
            id="supporterName"
            label="Seu nome"
            optional
            placeholder="Como você quer aparecer"
            value={supporterName}
            maxLength={60}
            onChange={(e) => setSupporterName(e.target.value)}
          />
          <TextAreaField
            id="supportMessage"
            label="Mensagem para o criador"
            optional
            placeholder="Deixe um recado junto com o café"
            value={message}
            maxLength={MESSAGE_MAX_LENGTH}
            onChange={(e) => setMessage(e.target.value)}
          />
          {activeGoals.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="supportGoal" className="text-sm font-semibold text-espresso">
                Este café é para <span className="ml-1.5 font-normal text-mocha/70">(opcional)</span>
              </label>
              <select
                id="supportGoal"
                value={goalId ?? ""}
                onChange={(e) => setGoalId(e.target.value || null)}
                className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
              >
                <option value="">Apoio geral (sem meta específica)</option>
                {activeGoals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.title} — {formatBRL(goal.raisedCents)} de {formatBRL(goal.targetCents)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {activeCampaigns.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="supportCampaign" className="text-sm font-semibold text-espresso">
                Este café é para a campanha <span className="ml-1.5 font-normal text-mocha/70">(opcional)</span>
              </label>
              <select
                id="supportCampaign"
                value={campaignId ?? ""}
                onChange={(e) => setCampaignId(e.target.value || null)}
                className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
              >
                <option value="">Apoio geral (sem campanha)</option>
                {activeCampaigns.map((campaign) => (
                  <option key={campaign.id} value={campaign.id}>
                    {campaign.title} — {formatBRL(campaign.raisedCents)} de {formatBRL(campaign.targetCents)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={showPublic} onChange={(e) => setShowPublic(e.target.checked)} className="mt-0.5 size-4 accent-brand-500" />
            <span>
              Mostrar meu nome e mensagem no mural de cafés desta página
              <span className="block text-xs text-mocha/70">Só aparece depois que o criador confirmar o recebimento.</span>
            </span>
          </label>
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
          <Button className="w-full" onClick={submitSupport} loading={submitting}>
            Confirmar que paguei {formatBRL(amountCents ?? 0)}
          </Button>
          <button type="button" onClick={() => setShowForm(false)} className="w-full text-center text-sm font-semibold text-mocha hover:underline">
            Ainda não paguei
          </button>
        </div>
      )}
    </div>
  );
}

/** Mural público ("últimos cafés"): só apoios confirmados e com consentimento. */
export function PublicSupportsFeed({ supports, creatorFirstName }: { supports: PublicSupport[]; creatorFirstName: string }) {
  if (supports.length === 0) return null;
  return (
    <section className="mt-6 rounded-[28px] bg-white/80 p-6 shadow-lift ring-1 ring-black/5">
      <h2 className="flex items-center gap-2 text-lg font-extrabold">
        <Coffee className="size-5 text-brand-600" />
        Últimos cafés
      </h2>
      <ul className="mt-4 space-y-4">
        {supports.map((support) => (
          <li key={support.id} className="border-t border-black/5 pt-4 first:border-0 first:pt-0">
            <p className="text-sm">
              <strong>{support.supporterName ?? "Anônimo"}</strong> pagou{" "}
              <strong className="text-brand-600">{formatBRL(support.amountCents)}</strong>
            </p>
            <BadgeChips badges={support.badges} />
            {support.message && <p className="mt-1 text-sm leading-relaxed text-mocha">“{support.message}”</p>}
            {support.thankMessage && (
              <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm leading-relaxed text-emerald-800">
                <strong>{creatorFirstName} agradeceu:</strong> “{support.thankMessage}”
              </p>
            )}
            <p className="mt-1 text-xs text-mocha/60">
              {new Date(support.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
