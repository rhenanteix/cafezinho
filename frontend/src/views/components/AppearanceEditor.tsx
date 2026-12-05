"use client";

import { useRef } from "react";
import { Check, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import type { ProfileForm } from "@/models/entities";
import { formatBRL } from "@/models/payment";
import { LAYOUTS, THEMES } from "@/models/themes";
import { useAvatarUpload } from "@/viewmodels/useAvatarUpload";

interface Props {
  form: ProfileForm;
  errors: Record<string, string>;
  setField: <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => void;
}

const COFFEE_OF_DAY_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "Nenhum (valores normais)" },
  { value: 300, label: formatBRL(300) },
  { value: 500, label: formatBRL(500) },
  { value: 700, label: formatBRL(700) },
  { value: 1000, label: formatBRL(1000) },
  { value: 1500, label: formatBRL(1500) },
];

/**
 * Aparência da página (Fase 3 — P1-6): tema de cor, capa, layout, café
 * do dia e selo "Pix verificado". A prévia ao lado (CreatorCard) mostra
 * tudo ao vivo — o mesmo padrão do cadastro.
 */
export function AppearanceEditor({ form, errors, setField }: Props) {
  const coverInput = useRef<HTMLInputElement>(null);
  const coverUpload = useAvatarUpload((url) => setField("coverUrl", url));
  const hasPix = form.pixKey.trim().length > 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold">Tema de cor</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {THEMES.map((theme) => {
            const selected = form.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setField("theme", theme.id)}
                aria-pressed={selected}
                className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-left text-sm font-semibold ring-1 transition ${
                  selected ? "bg-white ring-2 ring-espresso" : "bg-white ring-black/10 hover:bg-black/[0.03]"
                }`}
              >
                <span className="flex shrink-0 -space-x-1.5">
                  <span className="size-5 rounded-full ring-2 ring-white" style={{ background: theme.primary }} />
                  <span className="size-5 rounded-full ring-2 ring-white" style={{ background: theme.primaryDark }} />
                </span>
                {theme.name}
                {selected && <Check className="ml-auto size-4 shrink-0 text-emerald-600" />}
              </button>
            );
          })}
        </div>
        {errors.theme && <p className="mt-1 text-xs font-medium text-red-600">{errors.theme}</p>}
      </div>

      <div>
        <p className="text-sm font-semibold">Layout dos botões</p>
        <div className="mt-2 space-y-2">
          {LAYOUTS.map((layout) => (
            <label key={layout.id} className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-black/10 has-checked:ring-2 has-checked:ring-espresso">
              <input
                type="radio"
                name="page-layout"
                checked={form.layout === layout.id}
                onChange={() => setField("layout", layout.id)}
                className="mt-0.5 size-4 accent-brand-500"
              />
              <span>
                <span className="font-semibold">{layout.name}</span>
                <span className="block text-xs text-mocha/70">{layout.description}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.layout && <p className="mt-1 text-xs font-medium text-red-600">{errors.layout}</p>}
      </div>

      <div>
        <p className="text-sm font-semibold">
          Capa da página <span className="font-normal text-mocha/70">(opcional)</span>
        </p>
        <div className="mt-2 rounded-2xl bg-white p-4 ring-1 ring-black/10">
          {form.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.coverUrl} alt="Capa da página" className="h-24 w-full rounded-xl object-cover" />
          ) : (
            <div className="flex h-24 items-center justify-center rounded-xl bg-latte/60 text-sm text-mocha/70">
              Sem capa — sua página usa o topo colorido do tema
            </div>
          )}
          <div className="mt-3 flex items-center gap-3 text-sm">
            <button type="button" onClick={() => coverInput.current?.click()} className="inline-flex items-center gap-2 font-semibold text-brand-600 hover:text-brand-700">
              {coverUpload.uploading ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
              {form.coverUrl ? "Trocar capa" : "Enviar uma capa"}
            </button>
            {form.coverUrl && (
              <button type="button" onClick={() => setField("coverUrl", null)} className="inline-flex items-center gap-1.5 text-mocha/70 hover:text-red-600" aria-label="Remover capa">
                <Trash2 className="size-4" /> Remover
              </button>
            )}
            <span className="text-xs text-mocha/70">JPG, PNG ou WEBP até 2 MB</span>
          </div>
          {coverUpload.error && <p className="mt-1 text-xs font-medium text-red-600">{coverUpload.error}</p>}
          {errors.coverUrl && <p className="mt-1 text-xs font-medium text-red-600">{errors.coverUrl}</p>}
        </div>
        <input
          ref={coverInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) coverUpload.upload(file);
            e.target.value = "";
          }}
        />
      </div>

      <div>
        <label htmlFor="coffeeOfDay" className="text-sm font-semibold">
          Café do dia <span className="font-normal text-mocha/70">(opcional)</span>
        </label>
        <select
          id="coffeeOfDay"
          value={form.coffeeOfDayCents === null ? "" : String(form.coffeeOfDayCents)}
          onChange={(e) => setField("coffeeOfDayCents", e.target.value === "" ? null : Number(e.target.value))}
          className="mt-2 w-full rounded-xl bg-white px-4 py-3 text-[15px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-brand-400"
        >
          {COFFEE_OF_DAY_OPTIONS.map((option) => (
            <option key={option.label} value={option.value === null ? "" : String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-mocha/70">O valor escolhido já vem selecionado na página pública, com o selo “Café do dia”.</p>
        {errors.coffeeOfDayCents && <p className="mt-1 text-xs font-medium text-red-600">{errors.coffeeOfDayCents}</p>}
      </div>

      <label className={`flex items-start gap-3 text-sm ${hasPix ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}>
        <input
          type="checkbox"
          checked={form.pixVerified}
          disabled={!hasPix}
          onChange={(e) => setField("pixVerified", e.target.checked)}
          className="mt-0.5 size-4 accent-brand-500"
        />
        <span>
          Mostrar o selo “Pix verificado” na minha página
          <span className="block text-xs text-mocha/70">
            Marque só se você já testou seu Pix e recebeu um pagamento com essa chave. O selo também aparece sozinho quando o primeiro apoio é confirmado.
          </span>
          {!hasPix && <span className="block text-xs font-medium text-amber-700">Configure sua chave Pix na seção “Pix direto” para usar o selo.</span>}
        </span>
      </label>
      {errors.pixVerified && <p className="-mt-3 text-xs font-medium text-red-600">{errors.pixVerified}</p>}
    </div>
  );
}
