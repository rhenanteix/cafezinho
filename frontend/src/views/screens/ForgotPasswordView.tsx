"use client";

import Link from "next/link";
import { MailCheck } from "lucide-react";
import { useForgotPasswordViewModel } from "@/viewmodels/useForgotPasswordViewModel";
import { Button } from "../components/Button";
import { TextField } from "../components/Field";
import { Logo } from "../components/Logo";

export function ForgotPasswordView() {
  const vm = useForgotPasswordViewModel();
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mt-8 rounded-3xl bg-white p-8 shadow-lift ring-1 ring-black/5">
          <h1 className="text-2xl font-extrabold tracking-tight">Esqueci minha senha</h1>
          <p className="mt-1 text-sm text-mocha">Te enviamos um link para criar uma nova senha.</p>
          {vm.sent ? (
            <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-100">
              <p className="flex items-center gap-2 font-bold">
                <MailCheck className="size-5 text-emerald-600" /> E-mail enviado!
              </p>
              <p className="mt-1">Se o e-mail estiver cadastrado, você receberá o link de recuperação. Ele vale por 1 hora.</p>
              <Link href="/entrar" className="mt-3 inline-block font-semibold text-brand-600 hover:underline">
                Voltar para o login
              </Link>
            </div>
          ) : (
            <form onSubmit={vm.submit} className="mt-6 space-y-4">
              <TextField id="email" label="E-mail" type="email" autoComplete="email" value={vm.email} onChange={(e) => vm.setEmail(e.target.value)} />
              {vm.error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{vm.error}</p>}
              <Button type="submit" loading={vm.loading} className="w-full">
                Enviar link de recuperação
              </Button>
            </form>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-mocha">
          Lembrou a senha?{" "}
          <Link href="/entrar" className="font-semibold text-brand-600 hover:underline">
            Voltar para o login
          </Link>
        </p>
      </div>
    </main>
  );
}
