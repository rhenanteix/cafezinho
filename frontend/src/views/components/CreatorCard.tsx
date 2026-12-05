"use client";

import { ArrowUpRight, BadgeCheck, Coffee } from "lucide-react";
import type { PaymentLink, PublicCreator } from "@/models/entities";
import { resolveTheme } from "@/models/themes";
import { Avatar } from "./Avatar";
import { motion } from "./motion";
import { SocialIcons } from "./SocialIcons";

interface Props {
  creator: PublicCreator;
  onLinkClick?: (link: PaymentLink) => void;
  preview?: boolean;
}

export function CreatorCard({ creator, onLinkClick, preview }: Props) {
  const links = creator.paymentLinks.filter((l) => preview || l.url);
  const theme = resolveTheme(creator.theme);
  const listLayout = creator.layout === "list";
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-white shadow-lift ring-1 ring-black/5">
      {creator.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={creator.coverUrl} alt={`Capa de ${creator.name}`} className="h-24 w-full object-cover" />
      ) : (
        <div className="h-24" style={{ background: `linear-gradient(120deg, ${theme.primaryDark}, ${theme.primary} 55%, ${theme.primaryDark})` }}>
          <div className="h-full w-full bg-[radial-gradient(circle_at_20%_30%,rgba(255,255,255,0.35),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(255,255,255,0.25),transparent_40%)]" />
        </div>
      )}
      <div className="-mt-12 flex flex-col items-center px-6 pb-7 text-center">
        <Avatar src={creator.avatarUrl} name={creator.name || "Seu nome"} />
        <h1 className="mt-3 flex items-center gap-1.5 text-xl font-extrabold tracking-tight">
          {creator.name || "Seu nome"}
          {creator.pixVerified && (
            <span title="Pix verificado — este criador já recebeu apoio por Pix" className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-100">
              <BadgeCheck className="size-3.5" />
              Pix verificado
            </span>
          )}
        </h1>
        <p className="mt-0.5 text-sm font-semibold" style={{ color: theme.primary }}>{creator.area || "O que você faz"}</p>
        <p className="mt-3 max-w-xs whitespace-pre-line text-sm leading-relaxed text-mocha">
          {creator.bio || "Uma frase curta contando quem você é e por que apoiar seu trabalho."}
        </p>
        <div className="mt-4">
          <SocialIcons socials={creator.socials} interactive={!preview} />
        </div>

        <div className={`mt-6 w-full ${listLayout ? "space-y-2" : "space-y-2.5"}`}>
          {links.length === 0 && (
            <div className="rounded-2xl border-2 border-dashed border-black/10 px-4 py-4 text-sm text-mocha/70">
              Seus botões de pagamento aparecem aqui
            </div>
          )}
          {links.map((link, i) => (
            <motion.button
              key={link.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.08, duration: 0.4 }}
              whileHover={preview ? undefined : { scale: 1.02 }}
              whileTap={preview ? undefined : { scale: 0.97 }}
              type="button"
              disabled={preview}
              onClick={() => onLinkClick?.(link)}
              style={
                i === 0 && !listLayout
                  ? { background: `linear-gradient(120deg, ${theme.primaryDark}, ${theme.primary} 45%, ${theme.primaryDark})`, color: "#fff" }
                  : listLayout
                    ? { background: "#fff" }
                    : { background: theme.soft }
              }
              className={`group flex w-full items-center justify-between gap-3 text-left font-semibold transition-all ${
                listLayout ? "rounded-xl px-4 py-2.5 text-sm ring-1 ring-black/10" : "rounded-2xl px-5 py-3.5 text-[15px]"
              } ${i === 0 && !listLayout ? "shadow-glow" : "text-espresso"} ${preview ? "cursor-default" : "hover:shadow-soft"}`}
            >
              <span className="flex items-center gap-3">
                <Coffee className="size-5 shrink-0" />
                <span className="line-clamp-2 leading-snug">{link.label || "Pagar um café"}</span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 opacity-70 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
