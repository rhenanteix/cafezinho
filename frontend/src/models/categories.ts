/**
 * Categorias do /explorar (Fase 4 — P1-5). Os ids são os mesmos do
 * backend (`CATEGORY_IDS` em creatorValidators.ts); o rótulo em pt-BR
 * vive aqui. "outro" cobre o que não está na lista.
 */
export const CATEGORIES = [
  { id: "ilustracao", label: "Ilustração" },
  { id: "musica", label: "Música" },
  { id: "video", label: "Vídeo" },
  { id: "escrita", label: "Escrita" },
  { id: "educacao", label: "Educação" },
  { id: "podcast", label: "Podcast" },
  { id: "games", label: "Games" },
  { id: "fotografia", label: "Fotografia" },
  { id: "outro", label: "Outro" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function categoryLabel(id: string | null | undefined): string | null {
  if (!id) return null;
  return CATEGORIES.find((c) => c.id === id)?.label ?? null;
}
