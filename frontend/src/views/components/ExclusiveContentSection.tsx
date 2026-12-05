"use client";

import { useState } from "react";
import { Check, Copy, Link2, Trash2 } from "lucide-react";
import type { ExclusiveContent, Support } from "@/models/entities";
import { tokenStatusLabel } from "@/models/exclusiveContent";

interface Props {
  plan: "free" | "pro";
  contents: ExclusiveContent[];
  confirmedSupports: Support[];
  onCreate: (payload: { title: string; description: string | null; linkUrl: string; expiresInDays: number; maxUses: number }) => Promise<boolean>;
  onDelete: (id: string) => void;
  onAttach: (contentId: string, supportId: string) => Promise<boolean>;
}

/**
 * Conteúdo exclusivo (Fase 6 — P2-3, Pro): o criador cadastra um link
 * (bastidor, capítulo, wallpaper) que só abre com o token — sem login
 * do apoiador, com expiração e limite de usos. O link pode ser
 * vinculado a um apoio confirmado: é o presente daquele café.
 */
export function ExclusiveContentSection({ plan, contents, confirmedSupports, onCreate, onDelete, onAttach }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [maxUses, setMaxUses] = useState(10);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [attachFor, setAttachFor] = useState<Record<string, string>>({});

  async function create() {
    if (!title.trim() || !linkUrl.trim()) return;
    const ok = await onCreate({ title: title.trim(), description: description.trim() || null, linkUrl: linkUrl.trim(), expiresInDays, maxUses });
    if (ok) {
      setTitle("");
      setDescription("");
      setLinkUrl("");
    }
  }

  async function copyLink(content: ExclusiveContent) {
    await navigator.clipboard.writeText(content.tokenUrl);
    setCopiedId(content.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-mocha">
        Cadastre um conteúdo que só quem apoiou pode abrir: o apoiador recebe um link com token (sem criar conta), que expira e tem limite de usos.
      </p>
      <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-black/5">
        <input
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título do conteúdo (ex.: Bastidores do episódio)"
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <input
          value={description}
          maxLength={200}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descrição curta (opcional)"
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <input
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
          placeholder="Link do conteúdo (https://...)"
          inputMode="url"
          className="w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        />
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-2 text-sm">
            Link válido por
            <input
              type="number"
              min={1}
              max={90}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(Number(e.target.value) || 30)}
              className="w-20 rounded-xl px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
            />
            dias
          </label>
          <label className="flex items-center gap-2 text-sm">
            Máximo de
            <input
              type="number"
              min={1}
              max={100}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value) || 10)}
              className="w-20 rounded-xl px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
            />
            usos
          </label>
        </div>
        <button
          type="button"
          disabled={!title.trim() || !linkUrl.trim()}
          onClick={create}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-glow transition hover:opacity-90 disabled:opacity-50"
        >
          <Link2 className="size-4" />
          Criar conteúdo exclusivo
        </button>
      </div>

      {contents.length === 0 ? (
        <p className="text-sm text-mocha">Nenhum conteúdo exclusivo ainda. {plan !== "pro" ? "O recurso é Pro — faça upgrade na seção Plano para liberar." : ""}</p>
      ) : (
        <ul className="space-y-3">
          {contents.map((content) => (
            <li key={content.id} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold">{content.title}</p>
                  {content.description && <p className="mt-0.5 text-sm text-mocha">{content.description}</p>}
                  <p className="mt-1 text-xs text-mocha/70">
                    {tokenStatusLabel(content)} · {content.usesCount} {content.usesCount === 1 ? "uso" : "usos"}
                    {content.tokenExpiresAt ? ` · expira em ${new Date(content.tokenExpiresAt).toLocaleDateString("pt-BR")}` : ""}
                    {content.supportId ? " · vinculado a um apoio confirmado" : ""}
                  </p>
                </div>
                <button type="button" onClick={() => onDelete(content.id)} aria-label="Apagar conteúdo" className="rounded-full p-2 text-mocha transition hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyLink(content)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5"
                >
                  {copiedId === content.id ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
                  {copiedId === content.id ? "Link copiado" : "Copiar link com token"}
                </button>
                {confirmedSupports.length > 0 && !content.supportId && (
                  <>
                    <select
                      value={attachFor[content.id] ?? ""}
                      onChange={(e) => setAttachFor((prev) => ({ ...prev, [content.id]: e.target.value }))}
                      className="rounded-full bg-white px-3 py-2 text-sm ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
                      aria-label="Apoio confirmado para vincular"
                    >
                      <option value="">Vincular a um apoio...</option>
                      {confirmedSupports.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.supporterName ?? "Anônimo"} — R$ {(s.amountCents / 100).toFixed(2).replace(".", ",")}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!attachFor[content.id]}
                      onClick={() => onAttach(content.id, attachFor[content.id])}
                      className="rounded-full bg-emerald-600 px-3.5 py-2 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Vincular
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
