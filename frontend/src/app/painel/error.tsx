"use client";

import { useEffect } from "react";
import { Coffee } from "lucide-react";
import { Button } from "@/views/components/Button";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <span className="grid size-16 place-items-center rounded-3xl bg-latte text-brand-600">
        <Coffee className="size-8" />
      </span>
      <h1 className="mt-6 text-3xl font-extrabold">Não foi possível abrir o painel</h1>
      <p className="mt-2 max-w-sm text-mocha">Algo deu errado ao carregar seus dados. Tente de novo em instantes.</p>
      <div className="mt-6">
        <Button onClick={retry}>Tentar de novo</Button>
      </div>
    </main>
  );
}
