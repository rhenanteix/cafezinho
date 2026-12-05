/**
 * Validação de chave Pix (modo direto — sem PSP, sem gateway).
 * Tipos aceitos pelo arranjo Pix (BCB): CPF, CNPJ, e-mail, telefone e
 * chave aleatória (UUID). A chave é um endereço de pagamento público por
 * natureza: ela vai no QR Code da página do criador.
 *
 * A geração do BR Code (payload EMV + CRC16) vive no frontend
 * (`frontend/src/models/pix.ts`) — é lá que o QR Code é montado, a partir
 * destes mesmos campos validados aqui.
 */

export type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "random";

export const PIX_KEY_TYPES: PixKeyType[] = ["cpf", "cnpj", "email", "phone", "random"];

/** Valores sugeridos no widget e na página pública (em centavos) — os
 * mesmos do frontend (`frontend/src/models/pix.ts`). */
export const PIX_AMOUNTS_CENTS = [300, 500, 700, 1000, 1500] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_HEX_RE = /^[0-9a-f]{32}$/i;

function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

function allSameDigit(digits: string): boolean {
  return /^(\d)\1+$/.test(digits);
}

/** Dígitos verificadores de CPF (11 dígitos) e CNPJ (14 dígitos). */
function checkDigitsValid(digits: string, weightsFirst: number[], weightsSecond: number[]): boolean {
  const calc = (base: string, weights: number[]) => {
    const sum = base.split("").reduce((acc, d, i) => acc + Number(d) * weights[i], 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  const first = calc(digits.slice(0, -2), weightsFirst);
  if (first !== Number(digits[digits.length - 2])) return false;
  const second = calc(digits.slice(0, -1), weightsSecond);
  return second === Number(digits[digits.length - 1]);
}

export function isValidCpf(value: string): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 11 || allSameDigit(digits)) return false;
  return checkDigitsValid(digits, [10, 9, 8, 7, 6, 5, 4, 3, 2], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
}

export function isValidCnpj(value: string): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 14 || allSameDigit(digits)) return false;
  return checkDigitsValid(digits, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
}

export function isValidPixEmail(value: string): boolean {
  return value.length <= 77 && EMAIL_RE.test(value.trim());
}

/**
 * Telefone Pix: DDD + número (10 ou 11 dígitos), com ou sem +55 na frente.
 * Aceita a formatação que o criador digitar; a normalização para o BR Code
 * (só dígitos, com 55) é feita em `normalizePixKey`.
 */
export function isValidPixPhone(value: string): boolean {
  const digits = onlyDigits(value);
  const national = digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
  return (national.length === 10 || national.length === 11) && /^[1-9]\d{9,10}$/.test(national);
}

export function isValidPixRandom(value: string): boolean {
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) || UUID_HEX_RE.test(trimmed);
}

/** Detecta o tipo da chave pelo formato (usado quando o tipo não é informado). */
export function detectPixKeyType(value: string): PixKeyType | null {
  const trimmed = value.trim();
  if (isValidPixEmail(trimmed)) return "email";
  if (isValidPixRandom(trimmed)) return "random";
  const digits = onlyDigits(trimmed);
  if (digits.length === 11 && isValidCpf(trimmed)) return "cpf";
  if (digits.length === 14 && isValidCnpj(trimmed)) return "cnpj";
  if (isValidPixPhone(trimmed)) return "phone";
  return null;
}

export function isValidPixKey(value: string, type: PixKeyType): boolean {
  switch (type) {
    case "cpf":
      return isValidCpf(value);
    case "cnpj":
      return isValidCnpj(value);
    case "email":
      return isValidPixEmail(value);
    case "phone":
      return isValidPixPhone(value);
    case "random":
      return isValidPixRandom(value);
  }
}

/**
 * Normaliza a chave para o formato que vai no BR Code:
 * CPF/CNPJ/telefone → só dígitos (telefone com +55); e-mail → minúsculo;
 * aleatória → UUID minúsculo com hífens.
 */
export function normalizePixKey(value: string, type: PixKeyType): string {
  const trimmed = value.trim();
  switch (type) {
    case "cpf":
    case "cnpj":
      return onlyDigits(trimmed);
    case "phone": {
      const digits = onlyDigits(trimmed);
      return digits.startsWith("55") ? `+${digits}` : `+55${digits}`;
    }
    case "email":
      return trimmed.toLowerCase();
    case "random": {
      const clean = trimmed.replace(/-/g, "").toLowerCase();
      if (!/^[0-9a-f]{32}$/.test(clean)) return trimmed.toLowerCase();
      return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20)}`;
    }
  }
}

export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  phone: "Telefone",
  random: "Chave aleatória",
};
