import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ServiceWorkerRegister } from "@/views/components/ServiceWorkerRegister";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Pague meu Cafezinho — receba apoio do seu público", template: "%s · Pague meu Cafezinho" },
  description:
    "Crie sua página em minutos e receba apoio via PIX ou link de pagamento. O dinheiro vai direto para a sua conta.",
  // PWA (Fase 6 — P2-6): manifest + ícones para "adicionar à tela inicial".
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Cafezinho", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#7c3aed",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
