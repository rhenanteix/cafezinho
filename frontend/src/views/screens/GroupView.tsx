"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Coffee, LoaderCircle, Users } from "lucide-react";
import type { GroupPublicPage } from "@/models/entities";
import { creatorService } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { formatBRL } from "@/models/payment";
import { groupProgressPercent } from "@/models/groups";
import { Avatar } from "@/views/components/Avatar";
import { Logo } from "@/views/components/Logo";

export function GroupView() {
  const { slug } = useParams<{ slug: string }>();
  const [page, setPage] = useState<GroupPublicPage | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "not-found" | "error">("loading");

  useEffect(() => {
    let active = true;
    creatorService
      .getPublicGroup(slug)
      .then((data) => active && (setPage(data), setStatus("ready")))
      .catch((e) => active && setStatus(e instanceof ApiError && e.status === 404 ? "not-found" : "error"));
    return () => {
      active = false;
    };
  }, [slug]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle className="size-8 animate-spin text-brand-500" />
      </div>
    );
  }

  if (status !== "ready" || !page) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
        <span className="grid size-16 place-items-center rounded-3xl bg-latte text-brand-600">
          <Users className="size-8" />
        </span>
        <h1 className="mt-6 text-3xl font-extrabold">{status === "not-found" ? "Grupo não encontrado" : "Algo deu errado"}</h1>
        <p className="mt-2 max-w-sm text-mocha">Confira o link — o grupo pode ter sido apagado.</p>
        <Link href="/" className="mt-6 text-sm font-semibold text-brand-600 hover:underline">
          Voltar para o início
        </Link>
      </main>
    );
  }

  const { group, members, totals } = page;
  const percent = groupProgressPercent(totals);

  return (
    <main className="min-h-screen px-4 py-10">
      <div className="relative mx-auto max-w-md animate-fade-up">
        <div className="rounded-[28px] bg-white/80 p-6 shadow-lift ring-1 ring-black/5">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <Users className="size-6 shrink-0 text-brand-600" />
            {group.name}
          </h1>
          {group.description && <p className="mt-2 text-mocha">{group.description}</p>}
          <p className="mt-2 text-sm text-mocha">
            {members.length} {members.length === 1 ? "membro" : "membros"} · {totals.confirmedCount} {totals.confirmedCount === 1 ? "café confirmado" : "cafés confirmados"} ·{" "}
            <strong className="text-espresso">{formatBRL(totals.totalConfirmedCents)}</strong> recebidos juntos
          </p>
          {totals.targetCents > 0 && (
            <div className="mt-4">
              <div className="h-3 overflow-hidden rounded-full bg-black/10">
                <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-2 text-sm text-mocha">
                Metas do grupo: <strong className="text-espresso">{formatBRL(totals.raisedCents)}</strong> de {formatBRL(totals.targetCents)} · {percent}%
              </p>
            </div>
          )}
        </div>

        <ul className="mt-5 space-y-4">
          {members.map((member) => (
            <li key={member.userId} className="rounded-[28px] bg-white/80 p-5 shadow-lift ring-1 ring-black/5">
              <Link href={`/${member.slug}`} className="flex items-center gap-3">
                <Avatar name={member.name} src={member.avatarUrl} size={48} />
                <span className="min-w-0">
                  <span className="block truncate font-extrabold hover:underline">{member.name}</span>
                  <span className="block truncate text-sm text-mocha">{member.area}</span>
                  <span className="block text-xs text-mocha/70">
                    {member.status === "owner" ? "Dono do grupo" : "Membro"} · {member.confirmedCount} {member.confirmedCount === 1 ? "café" : "cafés"} · {formatBRL(member.totalConfirmedCents)}
                  </span>
                </span>
              </Link>
              {member.goals.length > 0 && (
                <div className="mt-3 space-y-2">
                  {member.goals.map((goal) => (
                    <div key={goal.id}>
                      <p className="flex justify-between text-sm">
                        <span className="font-semibold">{goal.title}</span>
                        <span className="text-mocha">
                          {formatBRL(goal.raisedCents)} de {formatBRL(goal.targetCents)}
                        </span>
                      </p>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10">
                        <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${goal.percent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <Link href={`/${member.slug}`} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-glow transition hover:opacity-90">
                <Coffee className="size-4" />
                Pagar um café para {member.name.split(" ")[0]}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col items-center gap-2">
          <Logo className="scale-90 opacity-80" />
          <Link href="/cadastro" className="text-sm font-semibold text-brand-600 hover:underline">
            Crie sua página grátis
          </Link>
        </div>
      </div>
    </main>
  );
}
