import type { MetadataRoute } from "next";

// Sitemap (Fase 3 — P1-6): rotas públicas + páginas de criadores.
// A lista de criadores vem da API pública (só slugs); se a API estiver
// fora do ar no build, o sitemap sai só com as rotas estáticas.
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:3333";

const STATIC_ROUTES: { path: string; priority: number }[] = [
  { path: "", priority: 1 },
  { path: "/cadastro", priority: 0.8 },
  { path: "/explorar", priority: 0.8 },
  { path: "/entrar", priority: 0.5 },
  { path: "/como-criar-link", priority: 0.6 },
  { path: "/termos", priority: 0.3 },
  { path: "/privacidade", priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let creators: { slug: string; updatedAt: string }[] = [];
  try {
    const res = await fetch(`${API_ORIGIN}/api/creators`, { next: { revalidate: 3600 } });
    if (res.ok) creators = (await res.json()) as typeof creators;
  } catch {
    creators = [];
  }

  return [
    ...STATIC_ROUTES.map((route) => ({
      url: `${SITE_URL}${route.path}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: route.priority,
    })),
    ...creators.map((creator) => ({
      url: `${SITE_URL}/${creator.slug}`,
      lastModified: new Date(creator.updatedAt),
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
  ];
}
