import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // A conta demo tem senha pública ("cafezinho") — nunca semear em produção.
  if (process.env.NODE_ENV === "production") {
    console.error("Seed recusado: NODE_ENV=production. O perfil demo nunca vai para produção.");
    process.exit(1);
  }
  const email = "demo@cafezinho.dev";
  if (await prisma.user.findUnique({ where: { email } })) return;
  await prisma.user.create({
    data: {
      name: "Marina Lopes",
      email,
      passwordHash: await bcrypt.hash("cafezinho", 10),
      slug: "marina",
      area: "Ilustradora e quadrinista",
      category: "ilustracao",
      bio: "Desenho tirinhas sobre o dia a dia de quem trabalha de casa. Se meu trabalho te fez sorrir, me paga um café!",
      instagram: "https://instagram.com/marina",
      youtube: "https://youtube.com/@marina",
      website: "https://marina.art.br",
      // Pix de demonstração (chave aleatória fictícia — não recebe de verdade).
      pixKey: "123e4567-e12b-12d1-a456-426655440000",
      pixKeyType: "random",
      pixName: "Marina Lopes",
      pixCity: "São Paulo",
      // Demo no Pro (Fase 5): mostra tiers, widget e temas no painel demo.
      // O upgrade é mock — nenhuma cobrança real existe.
      plan: "pro",
      proSince: new Date(),
      termsVersion: process.env.TERMS_VERSION ?? "1.0",
      subscriptionTiers: {
        create: [
          { name: "Café simples", amountCents: 500, benefits: JSON.stringify(["Nome no mural de apoiadores"]), position: 0 },
          { name: "Café com pão de queijo", amountCents: 1000, benefits: JSON.stringify(["Nome no mural", "Acesso aos bastidores"]), position: 1 },
        ],
      },
      paymentLinks: {
        create: [
          { label: "Um cafezinho (R$ 5,00)", url: "https://nubank.com.br/cobrar/demo5", amountCents: 500, position: 0 },
          { label: "Café com pão de queijo (R$ 10,00)", url: "https://mpago.la/demo10", amountCents: 1000, position: 1 },
          { label: "Valor livre", url: "https://pag.ae/demo", position: 2 },
        ],
      },
    },
  });
  console.log("Seed: perfil demo criado → /marina (demo@cafezinho.dev / cafezinho)");
}

main().finally(() => prisma.$disconnect());
