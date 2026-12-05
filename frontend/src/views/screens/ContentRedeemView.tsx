"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Coffee, ExternalLink, LoaderCircle, Lock } from "lucide-react";
import type { RedeemedContent } from "@/models/entities";
import { creatorService } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { Logo } from "@/views/components/Logo";

export function ContentRedeemView() {
  const { token } = useParams<{ token: string }>();
  const [status, setStatus] = useState<"loading" | "ready" | "gone" | "error">("loading");
  const [content, setContent] = useState<RedeemedContent | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    creatorService
      .redeemContent(token)
      .then((data) => {
        setContent(data);
        setStatus("ready");
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 410) {
          setMessage(e.message);
          setStatus("gone");
        } else {
          setStatus("error");
        }
      });
  }, [token]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle className="size-8 animate-spin text-brand-500" />
      </div>
    );
  }

  if (status !== "ready" || !content) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
        <span className="grid size-16 place-items-center rounded-3xl bg-latte text-brand-600">
          <Lock className="size-8" />
        </span>
        <h1 className="mt-6 text-3xl font-extrabold">{status === "gone" ? "Este link não vale mais" : "Conteúdo não encontrado"}</h1>
        <p className="mt-2 max-w-sm text-mocha">
          {status === "gone"
            ? message || "O link expirou ou já foi usado o máximo de vezes. Peça um novo link ao criador."
            : "Confira o link — ele pode ter sido digitado errado."}
        </p>
        <Link href="/" className="mt-6 text-sm font-semibold text-brand-600 hover:underline">
          Voltar para o início
        </Link>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-10 text-center">
      <span className="grid size-16 place-items-center rounded-3xl bg-latte text-brand-600">
        <Coffee className="size-8" />
      </span>
      <p className="mt-6 text-sm font-semibold text-mocha">Conteúdo exclusivo de {content.creatorName}</p>
      <h1 className="mt-2 max-w-md text-3xl font-extrabold tracking-tight">{content.title}</h1>
      {content.description && <p className="mt-3 max-w-md text-mocha">{content.description}</p>}
      {content.usesRemaining !== null && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
          <Check className="size-4" />
          {content.usesRemaining === 0 ? "Último uso deste link" : `${content.usesRemaining} ${content.usesRemaining === 1 ? "uso restante" : "usos restantes"} neste link`}
        </p>
      )}
      <a
        href={content.linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-gradient px-6 py-3 font-bold text-white shadow-glow transition hover:opacity-90"
      >
        Acessar o conteúdo
        <ExternalLink className="size-4" />
      </a>
      <p className="mt-4 text-sm text-mocha">
        Obrigado por apoiar! Quer apoiar de novo?{" "}
        <Link href={`/${content.creatorSlug}`} className="font-semibold text-brand-600 hover:underline">
          Página de {content.creatorName.split(" ")[0]}
        </Link>
      </p>
      <div className="mt-10">
        <Logo className="scale-90 opacity-80" />
      </div>
    </main>
  );
}
