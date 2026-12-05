/**
 * Temas de cor da página pública (Fase 3 — P1-6). Seis temas com nome e
 * cores próprias; o identificador é o que o backend guarda (`User.theme`).
 * "uva" é o visual original do produto e o padrão para quem nunca escolheu.
 */
export const THEME_IDS = ["uva", "cafe", "menta", "oceano", "rosa", "grafite"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface Theme {
  id: ThemeId;
  name: string;
  /** Cor primária (botões, destaques, selo). */
  primary: string;
  /** Variação escura da primária (gradiente do topo do cartão). */
  primaryDark: string;
  /** Fundo da página pública. */
  background: string;
  /** Tom claro da primária (fundo de botões secundários). */
  soft: string;
}

export const THEMES: Theme[] = [
  { id: "uva", name: "Uva", primary: "#7c5cff", primaryDark: "#5b2ee0", background: "#fbfaff", soft: "#f5f3ff" },
  { id: "cafe", name: "Café", primary: "#b45309", primaryDark: "#78350f", background: "#fffbeb", soft: "#fef3c7" },
  { id: "menta", name: "Menta", primary: "#059669", primaryDark: "#065f46", background: "#ecfdf5", soft: "#d1fae5" },
  { id: "oceano", name: "Oceano", primary: "#0284c7", primaryDark: "#075985", background: "#f0f9ff", soft: "#e0f2fe" },
  { id: "rosa", name: "Rosa", primary: "#db2777", primaryDark: "#9d174d", background: "#fdf2f8", soft: "#fce7f3" },
  { id: "grafite", name: "Grafite", primary: "#334155", primaryDark: "#0f172a", background: "#f8fafc", soft: "#f1f5f9" },
];

export const DEFAULT_THEME_ID: ThemeId = "uva";

/** Tema pelo id; id desconhecido (ou ausente) cai no padrão — nunca quebra a página. */
export function resolveTheme(id: string | null | undefined): Theme {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

export function isThemeId(value: string): value is ThemeId {
  return (THEME_IDS as readonly string[]).includes(value);
}

export const LAYOUT_IDS = ["card", "list"] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];

export const LAYOUTS: { id: LayoutId; name: string; description: string }[] = [
  { id: "card", name: "Cartão central", description: "Botões grandes, um embaixo do outro" },
  { id: "list", name: "Lista de links", description: "Botões compactos, em lista" },
];

export function isLayoutId(value: string): value is LayoutId {
  return (LAYOUT_IDS as readonly string[]).includes(value);
}
