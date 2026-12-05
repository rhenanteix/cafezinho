import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicProfileView } from "@/views/screens/PublicProfileView";
import { formatBRL } from "@/models/payment";

// SEO/OG por criador (Fase 3 — P1-6): o link da página no WhatsApp /
// Instagram mostra foto, nome e meta ativa. A busca ao backend usa
// ?preview=1 para não contar a visita do crawler como visita real.
const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:3333";
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

interface PublicCreatorSeo {
  slug: string;
  name: string;
  area: string;
  bio: string;
  avatarUrl: string | null;
}

interface PublicGoalSeo {
  title: string;
  targetCents: number;
  raisedCents: number;
  status: string;
}

async function fetchCreator(slug: string): Promise<PublicCreatorSeo | null> {
  try {
    const res = await fetch(`${API_ORIGIN}/api/creators/${encodeURIComponent(slug)}?preview=1`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as PublicCreatorSeo;
  } catch {
    return null;
  }
}

async function fetchActiveGoal(slug: string): Promise<PublicGoalSeo | null> {
  try {
    const res = await fetch(`${API_ORIGIN}/api/creators/${encodeURIComponent(slug)}/goals`, { cache: "no-store" });
    if (!res.ok) return null;
    const goals = (await res.json()) as PublicGoalSeo[];
    return goals.find((goal) => goal.status === "active") ?? null;
  } catch {
    return null;
  }
}

function absoluteImage(url: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//.test(url)) return url;
  return `${SITE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const creator = await fetchCreator(slug);
  if (!creator) {
    return {
      metadataBase: new URL(SITE_URL),
      title: "Página não encontrada · Pague meu Cafezinho",
      description: "Ninguém usa este endereço ainda. Crie sua página de apoio em minutos.",
    };
  }
  const goal = await fetchActiveGoal(slug);
  const description = goal
    ? `${creator.bio} Meta ativa: ${goal.title} — ${formatBRL(goal.raisedCents)} de ${formatBRL(goal.targetCents)}.`
    : creator.bio;
  const title = `${creator.name} — Pague meu Cafezinho`;
  const url = `${SITE_URL}/${creator.slug}`;
  const image = absoluteImage(creator.avatarUrl);
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      siteName: "Pague meu Cafezinho",
      type: "website",
      ...(image ? { images: [{ url: image, alt: `Foto de ${creator.name}` }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default function Page() {
  return (
    <Suspense>
      <PublicProfileView />
    </Suspense>
  );
}
