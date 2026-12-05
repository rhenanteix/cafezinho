"use client";

import Link from "next/link";
import { CheckCircle2, LoaderCircle, XCircle } from "lucide-react";
import { useVerifyEmailViewModel } from "@/viewmodels/useVerifyEmailViewModel";
import { Button } from "../components/Button";
import { Logo } from "../components/Logo";

export function VerifyEmailView() {
  const vm = useVerifyEmailViewModel();
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm animate-fade-up text-center">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mt-8 rounded-3xl bg-white p-8 shadow-lift ring-1 ring-black/5">
          {vm.status === "loading" && (
            <>
              <LoaderCircle className="mx-auto size-10 animate-spin text-brand-500" />
              <h1 className="mt-4 text-xl font-extrabold">Confirmando seu e-mail…</h1>
            </>
          )}
          {vm.status === "ok" && (
            <>
              <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
              <h1 className="mt-4 text-xl font-extrabold">E-mail confirmado!</h1>
              <p className="mt-1 text-sm text-mocha">Sua conta está verificada. Agora é só compartilhar sua página.</p>
              <Button href="/painel" className="mt-6 w-full">
                Ir para o painel
              </Button>
            </>
          )}
          {vm.status === "error" && (
            <>
              <XCircle className="mx-auto size-10 text-red-500" />
              <h1 className="mt-4 text-xl font-extrabold">Não foi possível confirmar</h1>
              <p className="mt-1 text-sm text-mocha">{vm.error}</p>
              <Button href="/entrar" className="mt-6 w-full">
                Voltar para o login
              </Button>
            </>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-mocha">
          <Link href="/" className="font-semibold text-brand-600 hover:underline">
            Voltar para o início
          </Link>
        </p>
      </div>
    </main>
  );
}
