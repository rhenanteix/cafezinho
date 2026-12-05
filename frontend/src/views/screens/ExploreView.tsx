"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Coffee, LoaderCircle, Search } from "lucide-react";
import type { ExploreResult, ExploreSort } from "@/models/entities";
import { CATEGORIES, categoryLabel } from "@/models/categories";
import { formatBRL } from "@/models/payment";
import { creatorService } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/Button";
import { GoalBar } from "../components/GoalProgress";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";

const SORTS: { id: ExploreSort; label: string }[] = [
  { id: "new", label: "Mais novos" },
  { id: "supported", label: "Mais apoiados" },
  { id: "near-goal", label: "Perto da meta" },
];

/**
 * Explorar (Fase 4 — P1-5): a vitrine pública de criadores. Busca por
 * nome/slug/área, filtro por categoria e ordenação. Só aparecem criadores
 * com perfil completo + Pix configurado que optaram por aparecer — a
 * moderação mínima acontece no backend.
 */
export function ExploreView() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<ExploreSort>("new");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ExploreResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();

  // Carrega a vitrine quando busca, categoria, ordenação ou página mudam.
  // O `loading` é ligado nos manipuladores (clique/mudança), não aqui:
  // o lint não aceita setState síncrono no corpo do efeito.
  useEffect(() => {
    let cancelled = false;
    creatorService
      .exploreCreators({ q: query || undefined, category: category || undefined, sort, page })
      .then((result) => {
        if (!cancelled) setResult(result);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError ? e.message : "Não foi possível carregar os criadores.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, category, sort, page]);

  function submitSearch() {
    setLoading(true);
    setError(undefined);
    setPage(1);
    setQuery(q.trim());
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        <p className="text-sm font-medium text-mocha">Descubra quem está criando</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Explorar criadores</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mocha">
          Ilustradores, músicos, escritores, podcasters e mais gente fazendo trabalho bom no Brasil — e aceitando um café via Pix, direto na conta deles.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-mocha/60" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitSearch();
                  }
                }}
                placeholder="Buscar por nome ou pelo que a pessoa faz"
                aria-label="Buscar criadores"
                className="w-full rounded-full bg-white py-3 pl-11 pr-4 text-[15px] ring-1 ring-black/10 outline-none placeholder:text-mocha/40 focus:ring-2 focus:ring-brand-400"
              />
            </div>
            <Button variant="secondary" onClick={submitSearch}>
              Buscar
            </Button>
          </div>
          <select
            value={sort}
            onChange={(e) => {
              setLoading(true);
              setError(undefined);
              setSort(e.target.value as ExploreSort);
              setPage(1);
            }}
            aria-label="Ordenar criadores"
            className="rounded-full bg-white px-4 py-3 text-sm font-semibold ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError(undefined);
              setCategory("");
              setPage(1);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${category === "" ? "bg-brand-gradient text-white ring-transparent" : "bg-white text-espresso ring-black/10"}`}
          >
            Todas
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setLoading(true);
                setError(undefined);
                setCategory(c.id);
                setPage(1);
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${category === c.id ? "bg-brand-gradient text-white ring-transparent" : "bg-white text-espresso ring-black/10"}`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <LoaderCircle className="size-8 animate-spin text-brand-500" />
          </div>
        ) : error ? (
          <p className="mt-8 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
        ) : result && result.creators.length === 0 ? (
          <div className="mt-8 rounded-3xl bg-white/70 p-8 text-center ring-1 ring-black/5">
            <Coffee className="mx-auto size-8 text-brand-500" />
            <p className="mt-3 font-bold">Ninguém por aqui (ainda)</p>
            <p className="mt-1 text-sm text-mocha">Tente outra busca ou categoria — ou seja a primeira pessoa a aparecer aqui criando sua página.</p>
            <Button href="/cadastro" className="mt-4">
              Criar minha página
            </Button>
          </div>
        ) : (
          <>
            <p className="mt-6 text-sm text-mocha">
              {result?.total} {result?.total === 1 ? "criador" : "criadores"}
              {category && ` em ${categoryLabel(category)}`}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result?.creators.map((creator) => (
                <Link key={creator.slug} href={`/${creator.slug}`} className="group flex flex-col rounded-3xl bg-white p-5 shadow-soft ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lift">
                  <div className="flex items-start gap-3">
                    <Avatar src={creator.avatarUrl} name={creator.name} size={56} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-extrabold leading-tight">
                        <span className="truncate">{creator.name}</span>
                        {creator.pixVerified && <BadgeCheck className="size-4 shrink-0 text-brand-600" aria-label="Pix verificado" />}
                      </p>
                      <p className="truncate text-sm text-mocha">{creator.area}</p>
                      {creator.category && (
                        <span className="mt-1.5 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
                          {categoryLabel(creator.category)}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-mocha">{creator.bio}</p>
                  {creator.goal && (
                    <div className="mt-4">
                      <p className="truncate text-xs font-bold text-espresso">{creator.goal.title}</p>
                      <div className="mt-1.5">
                        <GoalBar raisedCents={creator.goal.raisedCents} targetCents={creator.goal.targetCents} percent={creator.goal.percent} />
                      </div>
                    </div>
                  )}
                  <p className="mt-4 text-sm text-mocha">
                    <strong className="text-espresso">{creator.supportsCount}</strong> {creator.supportsCount === 1 ? "café recebido" : "cafés recebidos"}
                    {creator.confirmedAmountCents > 0 && (
                      <span className="text-mocha/70"> • {formatBRL(creator.confirmedAmountCents)}</span>
                    )}
                  </p>
                  <span className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white transition group-hover:opacity-90">
                    <Coffee className="size-4" />
                    Pagar um café
                  </span>
                </Link>
              ))}
            </div>
            {result && result.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => { setLoading(true); setError(undefined); setPage((p) => Math.max(1, p - 1)); }}>
                  Anterior
                </Button>
                <span className="text-sm font-medium text-mocha">
                  Página {result.page} de {result.totalPages}
                </span>
                <Button variant="secondary" size="sm" disabled={page >= result.totalPages} onClick={() => { setLoading(true); setError(undefined); setPage((p) => Math.min(result.totalPages, p + 1)); }}>
                  Próxima
                </Button>
              </div>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
