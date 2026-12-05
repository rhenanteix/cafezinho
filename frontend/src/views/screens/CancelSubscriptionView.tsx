"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Check, Coffee, LoaderCircle, X } from "lucide-react";
import { creatorService } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { Button } from "../components/Button";
import { Logo } from "../components/Logo";

/**
 * Cancelamento em 1 clique pelo apoiador (Fase 5 — P1-2): o link do
 * e-mail traz o token; um clique no botão cancela a assinatura mensal.
 * Sem login, sem conta — o token é a credencial.
 */
export function CancelSubscriptionView() {
  const { token } = useParams<{ token: string }>();
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [tierName, setTierName] = useState("");
  const [message, setMessage] = useState("");

  async function cancel() {
    setStatus("loading");
    try {
      const res = await creatorService.cancelSubscriptionByToken(token);
      setTierName(res.tierName);
      setStatus("done");
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Não foi possível cancelar agora.");
      setStatus("error");
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <span className="grid size-16 place-items-center rounded-3xl bg-latte text-brand-600">
        <Coffee className="size-8" />
      </span>
      {status === "done" ? (
        <>
          <h1 className="mt-6 text-3xl font-extrabold">Assinatura cancelada</h1>
          <p className="mt-2 max-w-sm text-mocha">
            {tierName ? `O plano "${tierName}" foi cancelado. ` : ""}Você não recebe mais o lembrete mensal. Obrigado por ter apoiado!
          </p>
        </>
      ) : status === "error" ? (
        <>
          <h1 className="mt-6 text-3xl font-extrabold">Não deu para cancelar</h1>
          <p className="mt-2 max-w-sm text-mocha">{message}</p>
        </>
      ) : (
        <>
          <h1 className="mt-6 text-3xl font-extrabold">Cancelar o café todo mês?</h1>
          <p className="mt-2 max-w-sm text-mocha">
            Você para de receber o lembrete mensal e não apoia mais todo mês. Os apoios avulsos que você já fez continuam valendo.
          </p>
          <div className="mt-6">
            <Button onClick={cancel} loading={status === "loading"} icon={<X className="size-4" />}>
              Sim, cancelar minha assinatura
            </Button>
          </div>
        </>
      )}
      <div className="mt-10 flex flex-col items-center gap-2">
        <Logo className="scale-90 opacity-80" />
        <Link href="/" className="text-sm font-semibold text-brand-600 hover:underline">
          Voltar para o início
        </Link>
      </div>
      {status === "done" && <Check className="sr-only" />}
      {status === "loading" && <LoaderCircle className="sr-only animate-spin" />}
    </main>
  );
}
