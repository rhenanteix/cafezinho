import type { PaymentLink, PaymentLinkDraft, PixConfig, ProfileForm, PublicCreator, SocialKey } from "./entities";
import { SOCIAL_KEYS } from "./entities";
import { detectPixKeyType, isValidPixKey, type PixKeyType } from "./pix";

export const AMOUNT_PRESETS: (number | null)[] = [500, 1000, 1500, null];

export function formatBRL(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
    .format(cents / 100)
    .replace(/\u00a0/g, " ");
}

export function defaultLabel(amountCents: number | null) {
  return amountCents ? `Pagar um café (${formatBRL(amountCents)})` : "Pagar um café";
}

let keySeq = 0;
export function newLinkDraft(amountCents: number | null = 500, base?: Partial<PaymentLinkDraft>): PaymentLinkDraft {
  keySeq += 1;
  return {
    key: `link-${Date.now()}-${keySeq}`,
    url: "",
    amountCents,
    label: defaultLabel(amountCents),
    labelEdited: false,
    ...base,
  };
}

export function nextPreset(links: PaymentLinkDraft[]) {
  const used = new Set(links.map((l) => l.amountCents));
  return AMOUNT_PRESETS.find((p) => !used.has(p)) ?? null;
}

export function draftsFromLinks(links: PaymentLink[]): PaymentLinkDraft[] {
  return links.map((link) =>
    newLinkDraft(link.amountCents, {
      url: link.url,
      label: link.label,
      labelEdited: link.label !== defaultLabel(link.amountCents),
    }),
  );
}

export function toPayload(form: ProfileForm) {
  return {
    name: form.name,
    area: form.area,
    bio: form.bio,
    avatarUrl: form.avatarUrl,
    slug: form.slug,
    socials: Object.fromEntries(SOCIAL_KEYS.map((k) => [k, form.socials[k]?.trim() || null])),
    paymentLinks: form.paymentLinks
      .filter((l) => l.url.trim())
      .map(({ url, label, amountCents }) => ({ url: url.trim(), label: label.trim(), amountCents })),
    pixKey: form.pixKey.trim() || null,
    pixKeyType: (form.pixKeyType || null) as PixKeyType | null,
    pixName: form.pixName.trim() || null,
    pixCity: form.pixCity.trim() || null,
    showSupports: form.showSupports,
    weeklySummary: form.weeklySummary,
    theme: form.theme,
    coverUrl: form.coverUrl,
    layout: form.layout,
    coffeeOfDayCents: form.coffeeOfDayCents,
    pixVerified: form.pixVerified,
    category: form.category,
    discoverable: form.discoverable,
  };
}

/** Validação do Pix no formulário (espelha a do backend). */
export function validatePix(form: ProfileForm): Record<string, string> {
  const errors: Record<string, string> = {};
  const key = form.pixKey.trim();
  if (!key) return errors;
  const type = (form.pixKeyType || detectPixKeyType(key)) as PixKeyType | null;
  if (!type) errors.pixKey = "Não reconhecemos essa chave Pix. Confira o valor digitado.";
  else if (!isValidPixKey(key, type)) errors.pixKey = "Chave Pix inválida para esse tipo.";
  if (form.pixName.trim().length < 2) errors.pixName = "Informe o nome de quem recebe o Pix";
  if (form.pixCity.trim().length < 2) errors.pixCity = "Informe a cidade de quem recebe o Pix";
  return errors;
}

export function pixFromForm(form: ProfileForm): PixConfig | null {
  if (!form.pixKey.trim() || !form.pixName.trim() || !form.pixCity.trim()) return null;
  const type = (form.pixKeyType || detectPixKeyType(form.pixKey.trim())) as PixKeyType | null;
  if (!type) return null;
  return { key: form.pixKey.trim(), keyType: type, name: form.pixName.trim(), city: form.pixCity.trim() };
}

export function formToPreview(form: ProfileForm): PublicCreator {
  const socials = Object.fromEntries(
    SOCIAL_KEYS.map((k) => [k, form.socials[k]?.trim() || null]),
  ) as Record<SocialKey, string | null>;
  return {
    slug: form.slug,
    name: form.name,
    area: form.area,
    bio: form.bio,
    avatarUrl: form.avatarUrl,
    socials,
    paymentLinks: form.paymentLinks.map((l) => ({ id: l.key, label: l.label, url: l.url, amountCents: l.amountCents })),
    pix: pixFromForm(form),
    showSupports: form.showSupports,
    theme: form.theme,
    coverUrl: form.coverUrl,
    layout: form.layout,
    coffeeOfDayCents: form.coffeeOfDayCents,
    pixVerified: form.pixVerified,
    category: form.category,
  };
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
}

export function parseBRL(input: string) {
  const clean = input.replace(/[^\d.,]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : 0;
}
