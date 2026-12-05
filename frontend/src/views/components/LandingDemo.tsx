"use client";

import { useState } from "react";
import { Check, Coffee, MousePointerClick } from "lucide-react";
import { MESSAGE_MAX_LENGTH } from "@/models/entities";
import { formatBRL } from "@/models/payment";
import { PIX_AMOUNTS_CENTS } from "@/models/pix";
import { GoalBar } from "../components/GoalProgress";
import { Button } from "../components/Button";
import { TextAreaField, TextField } from "../components/Field";
import { Reveal } from "../components/motion";

interface DemoSupport {
  id: number;
  name: string;
  amountCents: number;
  message: string;
}

/**
 * Demonstração interativa da landing (Fase 2 — P0-5/landing): monte um
 * café sem criar conta. Tudo acontece só no navegador — nenhum pagamento
 * real, nenhum dado inventado apresentado como real: a meta e o mural
 * começam vazios e só andam com o que o visitante simular aqui.
 */
export function LandingDemo() {
  const [amountCents, setAmountCents] = useState<number | null>(500);
  const [customValue, setCustomValue] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [supports, setSupports] = useState<DemoSupport[]>([]);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();

  const targetCents = 30000;
  const raisedCents = supports.reduce((sum, s) => sum + s.amountCents, 0);
  const percent = Math.min(100, Math.floor((raisedCents / targetCents) * 100));
  const completed = raisedCents >= targetCents;

  function pickAmount(cents: number | null) {
    setAmountCents(cents);
    if (cents !== null) setCustomValue("");
  }

  function sendDemoCoffee() {
    const value = amountCents ?? Math.round(Number(customValue.replace(",", ".")) * 100);
    if (!value || value < 100) {
      setError("Escolha um valor a partir de R$ 1,00.");
      return;
    }
    if (message.trim().length > MESSAGE_MAX_LENGTH) {
      setError(`A mensagem tem no máximo ${MESSAGE_MAX_LENGTH} caracteres.`);
      return;
    }
    setSupports((list) => [
      { id: Date.now(), name: name.trim() || "Anônimo", amountCents: value, message: message.trim() },
      ...list,
    ]);
    setSent(true);
    setError(undefined);
    setTimeout(() => setSent(false), 2500);
  }

  return (
    <section className="mx-auto max-w-6xl px-5 pb-24">
      <Reveal className="text-center">
        <span className="text-sm font-bold uppercase tracking-widest text-brand-600">Demonstração interativa</span>
        <h2 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">Monte um café sem criar conta</h2>
        <p className="mx-auto mt-4 max-w-xl text-mocha">
          É assim que um apoio aparece na página do criador. Escolha um valor, deixe uma mensagem e veja a meta andar — tudo aqui é só uma
          simulação no seu navegador, nenhum pagamento acontece de verdade.
        </p>
      </Reveal>

      <div className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-2">
        <div className="rounded-[32px] bg-white p-7 shadow-soft ring-1 ring-black/5">
          <h3 className="flex items-center gap-2 text-lg font-bold">
            <Coffee className="size-5 text-brand-600" />
            Pague um café com Pix
          </h3>
          <p className="mt-1 text-sm text-mocha">Exemplo: página da Marina, ilustradora.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {PIX_AMOUNTS_CENTS.map((cents) => (
              <button
                key={cents}
                type="button"
                onClick={() => pickAmount(cents)}
                className={`rounded-full px-4 py-2 text-sm font-bold ring-1 transition ${
                  amountCents === cents ? "bg-brand-gradient text-white shadow-glow ring-transparent" : "bg-brand-50 text-espresso ring-black/5 hover:bg-brand-100"
                }`}
              >
                {formatBRL(cents)}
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
            <div className="mt-3">
              <input
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                inputMode="decimal"
                placeholder="Ex: 12,50"
                aria-label="Outro valor em reais"
                className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none placeholder:text-mocha/40 focus:ring-2 focus:ring-brand-400"
              />
            </div>
          )}
          <div className="mt-5 space-y-4">
            <TextField id="demoName" label="Seu nome" optional placeholder="Como você quer aparecer" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            <TextAreaField id="demoMessage" label="Mensagem" optional placeholder="Deixe um recado junto com o café" value={message} maxLength={MESSAGE_MAX_LENGTH} onChange={(e) => setMessage(e.target.value)} />
          </div>
          {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
          <Button className="mt-5 w-full" onClick={sendDemoCoffee} icon={sent ? <Check className="size-4" /> : <MousePointerClick className="size-4" />}>
            {sent ? "Café enviado (demonstração)" : "Enviar café — demonstração"}
          </Button>
          <p className="mt-2 text-center text-xs text-mocha/70">Demonstração: nenhum Pix é pago e nada é salvo.</p>
        </div>

        <div className="rounded-[32px] bg-white p-7 shadow-soft ring-1 ring-black/5">
          <h3 className="text-lg font-bold">Meta de exemplo: microfone novo</h3>
          <p className="mt-1 text-sm text-mocha">A meta da Marina, como aparece na página dela.</p>
          <div className="mt-4">
            <GoalBar raisedCents={raisedCents} targetCents={targetCents} percent={percent} />
          </div>
          {completed && (
            <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">Meta batida na demonstração! Na página de verdade, o criador recebe um e-mail na hora.</p>
          )}
          <h4 className="mt-6 text-sm font-bold">Últimos cafés (demonstração)</h4>
          {supports.length === 0 ? (
            <p className="mt-2 text-sm text-mocha/70">Nenhum café ainda — seja o primeiro (é só uma simulação).</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {supports.slice(0, 4).map((s) => (
                <li key={s.id} className="border-t border-black/5 pt-3 first:border-0 first:pt-0">
                  <p className="text-sm">
                    <strong>{s.name}</strong> pagou <strong className="text-brand-600">{formatBRL(s.amountCents)}</strong>
                  </p>
                  {s.message && <p className="mt-1 text-sm leading-relaxed text-mocha">“{s.message}”</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
