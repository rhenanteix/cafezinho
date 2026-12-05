export const RESERVED_SLUGS = new Set([
  "api", "uploads", "cadastro", "entrar", "painel", "como-criar-link", "sobre", "termos",
  "privacidade", "admin", "login", "logout", "_next", "static", "public", "ajuda", "contato",
  // Fase 4 — P1-5: o /explorar é uma rota do site, não uma página de criador.
  "explorar",
  // Fase 6 — P2-4/P2-7/P2-3: rotas públicas de campanha, grupo e conteúdo.
  "campanha", "grupo", "conteudo", "assinatura",
]);

export const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;

export function normalizeSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
