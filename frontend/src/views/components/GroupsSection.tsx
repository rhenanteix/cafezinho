"use client";

import { useState } from "react";
import { Check, Trash2, UserPlus, Users } from "lucide-react";
import type { MyGroup } from "@/models/entities";

interface Props {
  groups: MyGroup[];
  onCreate: (payload: { name: string; slug: string; description: string | null }) => Promise<boolean>;
  onInvite: (groupId: string, slug: string) => Promise<boolean>;
  onAccept: (groupId: string) => Promise<boolean>;
  onLeave: (groupId: string) => void;
  onDelete: (groupId: string) => void;
}

const STATUS_LABEL: Record<MyGroup["myStatus"], string> = {
  owner: "Você é o dono",
  invited: "Convite pendente",
  active: "Você é membro",
};

/**
 * Equipes / coletivos (Fase 6 — P2-7): criar grupo, convidar criadores
 * por slug, aceitar convites e sair. A página pública do grupo mostra
 * os membros e as metas agregadas.
 */
export function GroupsSection({ groups, onCreate, onInvite, onAccept, onLeave, onDelete }: Props) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [inviteSlug, setInviteSlug] = useState<Record<string, string>>({});
  const [acceptedId, setAcceptedId] = useState<string | null>(null);

  async function create() {
    if (!name.trim() || !slug.trim()) return;
    const ok = await onCreate({ name: name.trim(), slug: slug.trim(), description: description.trim() || null });
    if (ok) {
      setName("");
      setSlug("");
      setDescription("");
    }
  }

  async function accept(groupId: string) {
    const ok = await onAccept(groupId);
    if (ok) {
      setAcceptedId(groupId);
      setTimeout(() => setAcceptedId(null), 2500);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-mocha">
        Podcasts, bandas e coletivos dividem uma página só: crie o grupo, convide outros criadores pelo endereço da página deles e as metas de todo mundo somam na página do grupo.
      </p>
      <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <input
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome do grupo (ex.: Coletivo Café com Pauta)"
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-1 items-center gap-2 text-sm">
            <span className="shrink-0 text-mocha">cafezinho.dev/grupo/</span>
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              placeholder="cafe-com-pauta"
              className="w-full rounded-xl px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
            />
          </label>
        </div>
        <input
          value={description}
          maxLength={200}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição curta (opcional)"
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <button
          type="button"
          disabled={!name.trim() || !slug.trim()}
          onClick={create}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
        >
          <Users className="size-4" />
          Criar grupo
        </button>
      </div>

      {groups.length === 0 ? (
        <p className="text-sm text-mocha">Você ainda não faz parte de nenhum grupo.</p>
      ) : (
        <ul className="space-y-3">
          {groups.map((group) => (
            <li key={group.id} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold">{group.name}</p>
                  <p className="mt-0.5 text-sm text-mocha">
                    /grupo/{group.slug} · {group.memberCount} {group.memberCount === 1 ? "membro" : "membros"} · {STATUS_LABEL[group.myStatus]}
                  </p>
                  {group.description && <p className="mt-1 text-sm text-mocha">{group.description}</p>}
                  <a href={`/grupo/${group.slug}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm font-semibold text-brand-600 hover:underline">
                    Ver página pública do grupo
                  </a>
                </div>
                <div className="flex shrink-0 gap-1">
                  {group.myStatus === "invited" && (
                    <button
                      type="button"
                      onClick={() => accept(group.id)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
                    >
                      {acceptedId === group.id ? <Check className="size-4" /> : null}
                      {acceptedId === group.id ? "Você entrou!" : "Aceitar convite"}
                    </button>
                  )}
                  {group.myStatus === "active" && (
                    <button type="button" onClick={() => onLeave(group.id)} className="rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5">
                      Sair do grupo
                    </button>
                  )}
                  {group.myStatus === "owner" && (
                    <button type="button" onClick={() => onDelete(group.id)} aria-label="Apagar grupo" className="rounded-full p-2 text-mocha transition hover:bg-red-50 hover:text-red-700">
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </div>
              {group.myStatus === "owner" && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-black/5 pt-3">
                  <input
                    value={inviteSlug[group.id] ?? ""}
                    onChange={(e) => setInviteSlug((prev) => ({ ...prev, [group.id]: e.target.value }))}
                    placeholder="Endereço do criador (ex.: marina)"
                    className="flex-1 rounded-xl px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
                  />
                  <button
                    type="button"
                    disabled={!(inviteSlug[group.id] ?? "").trim()}
                    onClick={() => onInvite(group.id, (inviteSlug[group.id] ?? "").trim())}
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-3.5 py-2 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    <UserPlus className="size-4" />
                    Convidar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
