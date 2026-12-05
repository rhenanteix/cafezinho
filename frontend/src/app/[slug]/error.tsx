"use client";

import { useEffect } from "react";
import Link from "next/link";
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
      <h1 className="mt-6 text-3xl font-extrabold">Não foi possível abrir esta página</h1>
      <p className="mt-2 max-w-sm text-mocha">Algo deu errado ao carregar o perfil. Tente de novo — ou volte para o início.</p>
      <div className="mt-6 flex gap-3">
        <Button onClick={retry}>Tentar de novo</Button>
        <Button href="/" variant="secondary">
          Início
        </Button>
      </div>
      <Link href="/cadastro" className="mt-4 text-sm font-semibold text-brand-600 hover:underline">
        Criar minha página
      </Link>
    </main>
  );
}
