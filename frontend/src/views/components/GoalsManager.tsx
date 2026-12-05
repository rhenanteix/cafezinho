"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, PartyPopper, Plus, Trash2 } from "lucide-react";
import type { Goal } from "@/models/entities";
import { formatBRL, parseBRL } from "@/models/payment";
import { creatorService, type GoalPayload } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";
import { Button } from "./Button";
import { TextField } from "./Field";
import { GoalBar } from "./GoalProgress";

interface Props {
  goals: Goal[];
  plan: "free" | "pro";
  busyId: string | null;
  onCreate: (payload: GoalPayload) => Promise<boolean>;
  onUpdate: (id: string, payload: { title?: string; targetCents?: number; deadline?: string | null; imageUrl?: string | null; status?: "active" | "archived" }) => Promise<boolean>;
  onDelete: (id: string) => void;
}

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  active: { label: "Ativa", className: "bg-emerald-100 text-emerald-800" },
  completed: { label: "Batida", className: "bg-brand-100 text-brand-700" },
  archived: { label: "Arquivada", className: "bg-black/8 text-mocha" },
};

function GoalForm({
  initial,
  onSubmit,
  onCancel,
  submitting,
}: {
  initial?: Goal;
  onSubmit: (payload: GoalPayload) => Promise<boolean>;
  onCancel: () => void;
  submitting: boolean;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [target, setTarget] = useState(initial ? formatBRL(initial.targetCents).replace("R$ ", "") : "");
  const [deadline, setDeadline] = useState(initial?.deadline ? initial.deadline.slice(0, 10) : "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function uploadImage(file: File) {
    setUploading(true);
    setError(undefined);
    try {
      const url = await creatorService.uploadAvatar(file);
      setImageUrl(url);
    } catch {
      setError("Não foi possível enviar a imagem. Tente outra.");
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    const targetCents = Math.round(parseBRL(target) * 100);
    if (title.trim().length < 2) return setError("Dê um nome para a meta.");
    if (targetCents < 100) return setError("A meta precisa ser de pelo menos R$ 1,00.");
    const ok = await onSubmit({
      title: title.trim(),
      targetCents,
      deadline: deadline || null,
      imageUrl: imageUrl.trim() || null,
    });
    if (ok) onCancel();
    else setError("Não foi possível salvar a meta. Tente de novo.");
  }

  return (
    <div className="space-y-4 rounded-2xl bg-latte/50 p-4 ring-1 ring-black/5">
      <TextField id="goalTitle" label="Nome da meta" placeholder="Ex: Microfone novo para o podcast" value={title} maxLength={80} showCount onChange={(e) => setTitle(e.target.value)} />
      <TextField id="goalTarget" label="Valor-alvo" placeholder="Ex: 300,00" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} hint="Os apoios confirmados somam aqui. Só conta o que já caiu na sua conta." />
      <TextField id="goalDeadline" label="Prazo" optional type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      <div className="space-y-1.5">
        <label htmlFor="goalImage" className="text-sm font-semibold text-espresso">
          Imagem da meta <span className="ml-1.5 font-normal text-mocha/70">(opcional)</span>
        </label>
        <div className="flex items-center gap-3">
          <input
            id="goalImage"
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void uploadImage(file);
            }}
            className="text-sm text-mocha file:mr-3 file:rounded-full file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-bold file:text-brand-700 hover:file:bg-brand-100"
          />
          {imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="Imagem da meta" className="size-12 rounded-xl object-cover ring-1 ring-black/5" />
          )}
        </div>
        {uploading && <p className="text-xs text-mocha/70">Enviando imagem…</p>}
      </div>
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button onClick={submit} loading={submitting || uploading}>
          {initial ? "Salvar meta" : "Criar meta"}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

/**
 * Metas no painel: cria, edita, arquiva/reativa e apaga. A barra mostra
 * só apoios confirmados; a meta é concluída sozinha quando bate o alvo.
 * Plano Free: 1 meta ativa por vez.
 */
export function GoalsManager({ goals, plan, busyId, onCreate, onUpdate, onDelete }: Props) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const activeCount = goals.filter((g) => g.status === "active").length;
  const freeBlocked = plan === "free" && activeCount >= 1;

  async function create(payload: GoalPayload) {
    setSaving(true);
    setError(undefined);
    try {
      const ok = await onCreate(payload);
      if (!ok) setError("Não foi possível criar a meta.");
      return ok;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível criar a meta.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-mocha">
        {plan === "free"
          ? "Plano Free: 1 meta ativa por vez. Arquive a meta atual para criar outra — o Pro terá metas ilimitadas."
          : "Plano Pro: metas ilimitadas."}
      </p>

      {goals.length === 0 && !creating && (
        <div className="rounded-2xl border-2 border-dashed border-black/10 px-4 py-6 text-center text-sm text-mocha/70">
          Nenhuma meta ainda. Crie a primeira — “faltam R$ 40 para o microfone” é o melhor motivo para alguém apoiar agora.
        </div>
      )}

      <ul className="space-y-3">
        {goals.map((goal) => {
          const status = STATUS_LABEL[goal.status] ?? STATUS_LABEL.active;
          const busy = busyId === goal.id;
          return (
            <li key={goal.id} className="rounded-2xl bg-white p-4 ring-1 ring-black/5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                    {goal.title}
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${status.className}`}>{status.label}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-mocha/60">
                    {goal.confirmedCount} {goal.confirmedCount === 1 ? "café confirmado" : "cafés confirmados"}
                    {goal.deadline && ` • prazo ${new Date(goal.deadline).toLocaleDateString("pt-BR")}`}
                  </p>
                </div>
                {goal.status === "completed" && <PartyPopper className="size-5 shrink-0 text-brand-600" />}
              </div>
              <div className="mt-3">
                <GoalBar raisedCents={goal.raisedCents} targetCents={goal.targetCents} percent={goal.percent} />
              </div>
              {editingId === goal.id ? (
                <div className="mt-4">
                  <GoalForm
                    initial={goal}
                    submitting={saving}
                    onCancel={() => setEditingId(null)}
                    onSubmit={async (payload) => {
                      const ok = await onUpdate(goal.id, payload);
                      if (ok) setEditingId(null);
                      return ok;
                    }}
                  />
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {goal.status !== "completed" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditingId(goal.id)}
                      className="rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5 disabled:opacity-50"
                    >
                      Editar
                    </button>
                  )}
                  {goal.status === "active" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onUpdate(goal.id, { status: "archived" })}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5 disabled:opacity-50"
                    >
                      <Archive className="size-4" />
                      Arquivar
                    </button>
                  )}
                  {goal.status === "archived" && (
                    <button
                      type="button"
                      disabled={busy || freeBlocked}
                      title={freeBlocked ? "O plano Free permite 1 meta ativa por vez" : undefined}
                      onClick={() => void onUpdate(goal.id, { status: "active" })}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-espresso ring-1 ring-black/10 transition hover:bg-black/5 disabled:opacity-50"
                    >
                      <ArchiveRestore className="size-4" />
                      Reativar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onDelete(goal.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-bold text-red-700 ring-1 ring-black/10 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="size-4" />
                    Apagar
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      {creating ? (
        <GoalForm submitting={saving} onCancel={() => setCreating(false)} onSubmit={create} />
      ) : (
        <Button
          variant="secondary"
          disabled={freeBlocked}
          title={freeBlocked ? "O plano Free permite 1 meta ativa por vez — arquive a atual para criar outra" : undefined}
          onClick={() => setCreating(true)}
          icon={<Plus className="size-4" />}
        >
          Nova meta
        </Button>
      )}
      {freeBlocked && !creating && (
        <p className="text-xs text-mocha/70">Você já tem 1 meta ativa (limite do plano Free). Arquive-a para criar outra.</p>
      )}
    </div>
  );
}
