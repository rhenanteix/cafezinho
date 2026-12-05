import { z } from "zod";
import { RESERVED_SLUGS, SLUG_REGEX, normalizeSlug } from "../utils/slug";
import { PIX_KEY_TYPES, PIX_KEY_TYPE_LABELS, detectPixKeyType, isValidPixKey, normalizePixKey, type PixKeyType } from "../utils/pix";
import { AppError } from "../utils/AppError";

function withProtocol(value: string) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

const httpUrl = z
  .string()
  .trim()
  .min(1, "Informe o link")
  .transform(withProtocol)
  .refine((value) => {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".");
    } catch {
      return false;
    }
  }, "Link inválido");

const optionalUrl = z
  .union([z.literal(""), z.null(), z.undefined(), httpUrl])
  .transform((value) => (value ? value : null));

export const slugSchema = z
  .string()
  .transform(normalizeSlug)
  .refine((value) => SLUG_REGEX.test(value), "Use de 3 a 30 caracteres: letras, números e hífen")
  .refine((value) => !RESERVED_SLUGS.has(value), "Este endereço é reservado");

// Personalização da página (Fase 3 — P1-6): 6 temas com nome e cores
// (a paleta vive no frontend, em src/models/themes.ts); o backend só
// valida o identificador. "uva" é o visual atual e o padrão.
export const THEME_IDS = ["uva", "cafe", "menta", "oceano", "rosa", "grafite"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const LAYOUT_IDS = ["card", "list"] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];

// Categorias do /explorar (Fase 4 — P1-5): o criador escolhe uma no
// painel; "outro" cobre o que não está na lista. O rótulo em pt-BR vive
// no frontend (src/models/categories.ts).
export const CATEGORY_IDS = [
  "ilustracao",
  "musica",
  "video",
  "escrita",
  "educacao",
  "podcast",
  "games",
  "fotografia",
  "outro",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

// Widget insistente (Fase 4 — P1-1): frases com escalonamento (até 8,
// até 140 caracteres cada), frequência com teto e aparência. Os limites
// conservadores padrão são 12s / 45s / 2x por visita / 3 dias / 10x total.
export const WIDGET_FORMATS = ["corner", "banner", "center"] as const;

const urlPatternSchema = z.string().trim().min(1, "Informe um trecho da URL").max(200, "Trecho de URL muito longo");

export const widgetConfigSchema = z
  .object({
    enabled: z.boolean(),
    phrases: z.array(z.string().trim().min(1, "A frase não pode ser vazia").max(140, "A frase tem no máximo 140 caracteres")).min(1, "Escreva pelo menos 1 frase").max(8, "No máximo 8 frases"),
    firstDelaySeconds: z.number().int().min(0, "A primeira aparição não pode ser negativa").max(120, "No máximo 120 segundos"),
    intervalSeconds: z.number().int().min(10, "O intervalo mínimo é 10 segundos").max(300, "No máximo 300 segundos"),
    maxPerVisit: z.number().int().min(1, "Pelo menos 1 vez por visita").max(5, "No máximo 5 vezes por visita"),
    remindAfterDays: z.number().int().min(1, "Pelo menos 1 dia").max(30, "No máximo 30 dias"),
    maxTotal: z.number().int().min(1, "Pelo menos 1 vez no total").max(50, "No máximo 50 vezes no total"),
    format: z.enum(WIDGET_FORMATS),
    showBadge: z.boolean(),
    showUrls: z.array(urlPatternSchema).max(20, "No máximo 20 URLs"),
    hideUrls: z.array(urlPatternSchema).max(20, "No máximo 20 URLs"),
  })
  .partial();

export type WidgetConfigInput = z.infer<typeof widgetConfigSchema>;

// Explorar (Fase 4 — P1-5): busca, categoria, ordenação e página.
export const exploreQuerySchema = z.object({
  q: z.string().trim().max(60, "A busca tem no máximo 60 caracteres").optional(),
  category: z.enum(CATEGORY_IDS).optional(),
  sort: z.enum(["new", "supported", "near-goal"]).optional().default("new"),
  page: z.coerce.number().int().min(1, "Página inválida").max(100, "Página inválida").optional().default(1),
});

export type ExploreQueryInput = z.infer<typeof exploreQuerySchema>;

const imageUrlField = z
  .string()
  .trim()
  .refine((value) => value.startsWith("/uploads/") || /^https?:\/\//.test(value), "Imagem inválida")
  .nullable()
  .optional();

export const paymentLinkSchema = z.object({
  url: httpUrl,
  label: z.string().trim().min(1, "Informe o texto do botão").max(42),
  amountCents: z.number().int().positive().max(10_000_000).nullable().optional().transform((v) => v ?? null),
});

export const socialsSchema = z
  .object({
    instagram: optionalUrl,
    youtube: optionalUrl,
    tiktok: optionalUrl,
    linkedin: optionalUrl,
    x: optionalUrl,
    facebook: optionalUrl,
    discord: optionalUrl,
    spotify: optionalUrl,
    website: optionalUrl,
  })
  .partial();

const profileFields = {
  name: z.string().trim().min(2, "Informe seu nome").max(60),
  area: z.string().trim().min(2, "Conte o que você faz").max(42),
  bio: z.string().trim().min(10, "Escreva pelo menos 10 caracteres").max(200),
  avatarUrl: z
    .string()
    .trim()
    .refine((v) => v.startsWith("/uploads/") || /^https?:\/\//.test(v), "Imagem inválida")
    .nullable()
    .optional(),
  slug: slugSchema,
  socials: socialsSchema.optional().default({}),
  paymentLinks: z.array(paymentLinkSchema).min(1, "Adicione pelo menos um link de pagamento").max(3),
  // Pix direto (Fase 1): chave opcional; quando informada, tipo/nome/cidade
  // são obrigatórios e validados em normalizePixFields (ver abaixo).
  pixKey: z.string().trim().max(77).nullable().optional().transform((v) => v || null),
  pixKeyType: z.enum(PIX_KEY_TYPES).nullable().optional(),
  pixName: z.string().trim().max(25).nullable().optional().transform((v) => v || null),
  pixCity: z.string().trim().max(15).nullable().optional().transform((v) => v || null),
  showSupports: z.boolean().optional(),
  // Personalização (Fase 3 — P1-6): tema, capa, layout e café do dia.
  theme: z.enum(THEME_IDS).optional(),
  coverUrl: imageUrlField,
  layout: z.enum(LAYOUT_IDS).optional(),
  coffeeOfDayCents: z.number().int().min(100, "O café do dia precisa ser de pelo menos R$ 1,00").max(100_000, "Valor muito alto").nullable().optional(),
  // Descoberta (Fase 4 — P1-5): categoria do criador no /explorar e se
  // ele quer aparecer na vitrine.
  category: z.enum(CATEGORY_IDS).nullable().optional(),
  discoverable: z.boolean().optional(),
  // Selo "verificado": o criador marca quando já testou o Pix (a regra
  // "só com Pix configurado" é aplicada no ProfileController, que vê o
  // perfil atual; aqui só validamos o tipo).
  pixVerified: z.boolean().optional(),
};

/**
 * Validação cruzada dos campos Pix (chamada nos controllers, depois do
 * Zod): chave vazia = sem Pix (limpa os 4 campos); chave presente exige
 * tipo válido, nome e cidade, e normaliza a chave para o formato do BR Code.
 */
export interface PixInput {
  pixKey?: string | null;
  pixKeyType?: PixKeyType | null;
  pixName?: string | null;
  pixCity?: string | null;
}

export function normalizePixFields(input: PixInput): {
  pixKey?: string | null;
  pixKeyType?: PixKeyType | null;
  pixName?: string | null;
  pixCity?: string | null;
} {
  // Atualização parcial sem nenhum campo Pix = não mexe no Pix atual.
  if (input.pixKey === undefined && input.pixKeyType === undefined && input.pixName === undefined && input.pixCity === undefined) {
    return {};
  }
  const key = input.pixKey?.trim() || null;
  if (!key) return { pixKey: null, pixKeyType: null, pixName: null, pixCity: null };
  const type = input.pixKeyType ?? detectPixKeyType(key);
  const fields: Record<string, string> = {};
  if (!type) fields.pixKey = "Não reconhecemos essa chave Pix. Confira o valor digitado.";
  else if (!isValidPixKey(key, type)) fields.pixKey = `Chave Pix inválida para o tipo ${PIX_KEY_TYPE_LABELS[type]}.`;
  const name = input.pixName?.trim() || "";
  const city = input.pixCity?.trim() || "";
  if (name.length < 2) fields.pixName = "Informe o nome de quem recebe o Pix";
  if (city.length < 2) fields.pixCity = "Informe a cidade de quem recebe o Pix";
  if (Object.keys(fields).length) throw new AppError("Verifique os dados do Pix", 422, fields);
  return { pixKey: normalizePixKey(key, type!), pixKeyType: type!, pixName: name, pixCity: city };
}

export const registerSchema = z.object({
  ...profileFields,
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres").max(100),
  heardFrom: z.string().trim().max(200).optional().nullable(),
  acceptedTerms: z.literal(true, { message: "Você precisa aceitar os termos" }),
});

export const updateProfileSchema = z
  .object(profileFields)
  .partial()
  .extend({ weeklySummary: z.boolean().optional() });

// Plano da plataforma (Fase 5 — §5.3): upgrade/downgrade MOCK, sem cobrança real.
export const planChangeSchema = z.object({
  plan: z.enum(["free", "pro"]),
});

// PSP (Fase 5 — P1-3, MOCK): cobrança simulada para um apoio avulso pendente.
export const createPspChargeSchema = z.object({
  supportId: z.string().trim().min(1, "Informe o apoio"),
});

// Modo de recebimento (Fase 5 — P1-3): "direct" (Pix direto, padrão) ou
// "mock" (PSP simulado, opt-in). Nunca há PSP real sem chaves.
export const pspModeSchema = z.object({
  pspMode: z.enum(["direct", "mock"]),
});

export type PlanChangeInput = z.infer<typeof planChangeSchema>;
export type PspModeInput = z.infer<typeof pspModeSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  password: z.string().min(1, "Informe sua senha"),
});

const tokenSchema = z.object({
  token: z.string().trim().min(16, "Token inválido"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
});

export const resetPasswordSchema = tokenSchema.extend({
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres").max(100),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Informe sua senha atual"),
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres").max(100),
});

export const verifyEmailSchema = tokenSchema;

export const createSupportSchema = z.object({
  amountCents: z.number().int().min(100, "O valor mínimo é R$ 1,00").max(10_000_000, "Valor muito alto"),
  supporterName: z.string().trim().max(60, "O nome tem no máximo 60 caracteres").nullable().optional(),
  supporterEmail: z.string().trim().toLowerCase().email("E-mail inválido").nullable().optional(),
  message: z.string().trim().max(140, "A mensagem tem no máximo 140 caracteres").nullable().optional(),
  showPublic: z.boolean().optional().default(true),
  paymentLinkId: z.string().trim().nullable().optional(),
  goalId: z.string().trim().nullable().optional(),
  campaignId: z.string().trim().nullable().optional(),
  idempotencyKey: z.string().trim().max(64).nullable().optional(),
});

export const decideSupportSchema = z.object({
  status: z.enum(["confirmed", "failed"]),
  showPublic: z.boolean().optional(),
});

// Conteúdo exclusivo para apoiadores (Fase 6 — P2-3, recurso Pro):
// título, descrição e link liberados após apoio confirmado, com token
// de acesso (expiração em dias e limite de usos).
export const createExclusiveContentSchema = z.object({
  title: z.string().trim().min(2, "Dê um título para o conteúdo").max(80, "O título tem no máximo 80 caracteres"),
  description: z.string().trim().max(200, "A descrição tem no máximo 200 caracteres").nullable().optional(),
  linkUrl: httpUrl,
  expiresInDays: z.number().int().min(1, "O link precisa durar pelo menos 1 dia").max(90, "No máximo 90 dias").optional(),
  maxUses: z.number().int().min(1, "Pelo menos 1 uso").max(100, "No máximo 100 usos").optional(),
});

export const updateExclusiveContentSchema = z
  .object({
    title: z.string().trim().min(2, "Dê um título para o conteúdo").max(80, "O título tem no máximo 80 caracteres"),
    description: z.string().trim().max(200, "A descrição tem no máximo 200 caracteres").nullable().optional(),
    linkUrl: httpUrl,
  })
  .partial();

export const attachContentSchema = z.object({
  supportId: z.string().trim().min(1, "Escolha um apoio confirmado"),
});

export type CreateExclusiveContentInput = z.infer<typeof createExclusiveContentSchema>;
export type UpdateExclusiveContentInput = z.infer<typeof updateExclusiveContentSchema>;
export type AttachContentInput = z.infer<typeof attachContentSchema>;

// Agradecimento em 1 clique (Fase 2 — P0-4): texto pronto ou próprio,
// no máximo 140 caracteres como a mensagem do apoiador.
export const thankSupportSchema = z.object({
  message: z.string().trim().max(140, "O agradecimento tem no máximo 140 caracteres").nullable().optional(),
});

// Agradecimento automático (Fase 6 — P2-2): mensagem configurável do
// criador, com placeholders {nome} e {valor}; até 280 caracteres.
export const thankSettingsSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().max(280, "A mensagem automática tem no máximo 280 caracteres").nullable().optional(),
});

export type ThankSettingsInput = z.infer<typeof thankSettingsSchema>;

// Ocultar/exibir mensagem no mural público (Fase 2 — P0-4).
export const setSupportVisibilitySchema = z.object({
  showPublic: z.boolean(),
});

export type ThankSupportInput = z.infer<typeof thankSupportSchema>;
export type SetSupportVisibilityInput = z.infer<typeof setSupportVisibilitySchema>;

// Metas (Fase 2 — P0-3): título, alvo em centavos, prazo e imagem opcionais.
// O prazo chega como data ("AAAA-MM-DD", do <input type="date">) e vira
// Date à meia-noite UTC; precisa ser hoje ou no futuro.
const todayUtc = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

const deadlineSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .nullable()
  .optional()
  .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null))
  .refine((date) => !date || date.getTime() >= todayUtc.getTime(), "O prazo precisa ser hoje ou no futuro");

const imageUrlSchema = z
  .string()
  .trim()
  .refine((value) => value.startsWith("/uploads/") || /^https?:\/\//.test(value), "Imagem inválida")
  .nullable()
  .optional();

export const createGoalSchema = z.object({
  title: z.string().trim().min(2, "Dê um nome para a meta").max(80, "O nome da meta tem no máximo 80 caracteres"),
  targetCents: z.number().int().min(100, "A meta precisa ser de pelo menos R$ 1,00").max(100_000_000, "Valor muito alto"),
  deadline: deadlineSchema,
  imageUrl: imageUrlSchema,
});

export const updateGoalSchema = z.object({
  title: z.string().trim().min(2, "Dê um nome para a meta").max(80, "O nome da meta tem no máximo 80 caracteres").optional(),
  targetCents: z.number().int().min(100, "A meta precisa ser de pelo menos R$ 1,00").max(100_000_000, "Valor muito alto").optional(),
  deadline: deadlineSchema,
  imageUrl: imageUrlSchema,
  // Só "active" (reativar) e "archived" (arquivar) — "completed" é automático.
  status: z.enum(["active", "archived"]).optional(),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;

// Equipes / coletivos (Fase 6 — P2-7): grupo com nome, slug próprio e
// descrição; membros são criadores existentes convidados por slug.
export const createGroupSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome para o grupo").max(60, "O nome tem no máximo 60 caracteres"),
  slug: slugSchema,
  description: z.string().trim().max(200, "A descrição tem no máximo 200 caracteres").nullable().optional(),
});

export const inviteGroupSchema = z.object({
  slug: slugSchema,
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type InviteGroupInput = z.infer<typeof inviteGroupSchema>;

// Webhook do criador (Fase 6 — P2-5): URL + eventos com POST JSON
// assinado HMAC. Eventos: apoio confirmado, meta batida, nova assinatura.
export const createWebhookSchema = z.object({
  url: httpUrl,
  events: z
    .array(z.enum(["support_confirmed", "goal_reached", "subscription_created"]))
    .min(1, "Escolha pelo menos um evento")
    .max(3, "No máximo 3 eventos"),
});

export const updateWebhookSchema = z.object({
  active: z.boolean(),
});

export type UpdateWebhookInput = z.infer<typeof updateWebhookSchema>;

// Campanhas e eventos (Fase 6 — P2-4): vaquinha com prazo e meta
// coletiva. O fim chega como data ("AAAA-MM-DD") e precisa ser no
// futuro; o resultado (atingida/não atingida) é derivado do prazo.
const campaignEndsAtSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .transform((value) => new Date(`${value}T00:00:00.000Z`))
  .refine((date) => date.getTime() > todayUtc.getTime(), "A data de fim precisa ser no futuro");

export const createCampaignSchema = z.object({
  title: z.string().trim().min(2, "Dê um nome para a campanha").max(80, "O nome da campanha tem no máximo 80 caracteres"),
  description: z.string().trim().max(200, "A descrição tem no máximo 200 caracteres").nullable().optional(),
  targetCents: z.number().int().min(100, "A campanha precisa ser de pelo menos R$ 1,00").max(100_000_000, "Valor muito alto"),
  endsAt: campaignEndsAtSchema,
  imageUrl: imageUrlSchema,
});

export const updateCampaignSchema = z
  .object({
    title: z.string().trim().min(2, "Dê um nome para a campanha").max(80, "O nome da campanha tem no máximo 80 caracteres"),
    description: z.string().trim().max(200, "A descrição tem no máximo 200 caracteres").nullable().optional(),
    targetCents: z.number().int().min(100, "A campanha precisa ser de pelo menos R$ 1,00").max(100_000_000, "Valor muito alto"),
    endsAt: campaignEndsAtSchema,
    imageUrl: imageUrlSchema,
  })
  .partial();

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;


// Recorrência — "café todo mês" (Fase 5 — P1-2): tiers de assinatura do
// criador (até 3 ativos; recurso Pro) e assinatura pública do apoiador.
// O e-mail do apoiador é obrigatório: é para onde vai o lembrete mensal
// (modo direto) — nunca usado para marketing.
export const createTierSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome para o tier").max(40, "O nome do tier tem no máximo 40 caracteres"),
  amountCents: z.number().int().min(100, "O valor mínimo é R$ 1,00 por mês").max(100_000, "Valor muito alto"),
  benefits: z.array(z.string().trim().min(1, "O benefício não pode ser vazio").max(80, "Cada benefício tem no máximo 80 caracteres")).max(5, "No máximo 5 benefícios").optional().default([]),
});

export const updateTierSchema = z
  .object({
    name: z.string().trim().min(2, "Dê um nome para o tier").max(40, "O nome do tier tem no máximo 40 caracteres"),
    amountCents: z.number().int().min(100, "O valor mínimo é R$ 1,00 por mês").max(100_000, "Valor muito alto"),
    benefits: z.array(z.string().trim().min(1, "O benefício não pode ser vazio").max(80, "Cada benefício tem no máximo 80 caracteres")).max(5, "No máximo 5 benefícios"),
    active: z.boolean(),
  })
  .partial();

export const subscribeSchema = z.object({
  tierId: z.string().trim().min(1, "Escolha um plano mensal"),
  supporterName: z.string().trim().max(60, "O nome tem no máximo 60 caracteres").nullable().optional(),
  supporterEmail: z.string().trim().toLowerCase().email("Informe um e-mail válido — é para onde vai o lembrete mensal"),
});

export type CreateTierInput = z.infer<typeof createTierSchema>;
export type UpdateTierInput = z.infer<typeof updateTierSchema>;
export type SubscribeInput = z.infer<typeof subscribeSchema>;

export type CreateSupportInput = z.infer<typeof createSupportSchema>;
export type DecideSupportInput = z.infer<typeof decideSupportSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
