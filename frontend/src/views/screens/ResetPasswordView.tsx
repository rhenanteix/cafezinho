"use client";

import Link from "next/link";
import { useResetPasswordViewModel } from "@/viewmodels/useResetPasswordViewModel";
import { Button } from "../components/Button";
import { TextField } from "../components/Field";
import { Logo } from "../components/Logo";

export function ResetPasswordView() {
  const vm = useResetPasswordViewModel();
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm animate-fade-up">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mt-8 rounded-3xl bg-white p-8 shadow-lift ring-1 ring-black/5">
          <h1 className="text-2xl font-extrabold tracking-tight">Criar nova senha</h1>
          <p className="mt-1 text-sm text-mocha">Escolha uma senha com pelo menos 8 caracteres.</p>
          {!vm.token ? (
            <div className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
              Link inválido ou expirado.{" "}
              <Link href="/esqueci-senha" className="font-semibold hover:underline">
                Peça um novo link
              </Link>
              .
            </div>
          ) : (
            <form onSubmit={vm.submit} className="mt-6 space-y-4">
              <TextField id="password" label="Nova senha" type="password" autoComplete="new-password" value={vm.password} onChange={(e) => vm.setPassword(e.target.value)} />
              <TextField id="confirm" label="Confirmar nova senha" type="password" autoComplete="new-password" value={vm.confirm} onChange={(e) => vm.setConfirm(e.target.value)} />
              {vm.error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{vm.error}</p>}
              <Button type="submit" loading={vm.loading} className="w-full">
                Trocar senha
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
