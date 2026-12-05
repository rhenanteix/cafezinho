/**
 * Pix direto — BR Code (payload EMV, padrão do Banco Central) + validação
 * de chave. Tudo no cliente: a página pública monta o payload a partir da
 * chave, do valor, do nome e da cidade do criador e renderiza o QR Code.
 * O dinheiro vai direto para a conta do criador; a plataforma nunca
 * processa pagamento e nunca promete confirmação automática.
 *
 * Referência: Manual de Padrões para Iniciação do Arranjo de Pagamentos
 * Instantâneos (BCB) — payload estático com GUI "br.gov.bcb.pix",
 * MCC "0000", moeda "986" (BRL), país "BR" e CRC16-CCITT (poly 0x1021,
 * init 0xFFFF) no campo 63. Vetor conhecido testado em
 * `backend/tests/pix.test.ts`.
 */

export type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "random";

export const PIX_KEY_TYPES: PixKeyType[] = ["cpf", "cnpj", "email", "phone", "random"];

export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  phone: "Telefone",
  random: "Chave aleatória",
};

/** Valores sugeridos na página pública (em centavos). */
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

function checkDigitsValid(digits: string, weightsFirst: number[], weightsSecond: number[]): boolean {
  const calc = (base: string, weights: number[]) => {
    const sum = base.split("").reduce((acc, d, i) => acc + Number(d) * weights[i], 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  if (calc(digits.slice(0, -2), weightsFirst) !== Number(digits[digits.length - 2])) return false;
  return calc(digits.slice(0, -1), weightsSecond) === Number(digits[digits.length - 1]);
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
  return value.trim().length <= 77 && EMAIL_RE.test(value.trim());
}

export function isValidPixPhone(value: string): boolean {
  const digits = onlyDigits(value);
  const national = digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
  return (national.length === 10 || national.length === 11) && /^[1-9]\d{9,10}$/.test(national);
}

export function isValidPixRandom(value: string): boolean {
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) || UUID_HEX_RE.test(trimmed);
}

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

/** Normaliza a chave para o formato que vai no BR Code. */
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

/** CRC16-CCITT (poly 0x1021, init 0xFFFF) — o CRC do campo 63 do BR Code. */
export function crc16Ccitt(input: string): number {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function emvField(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** Nome/cidade do BR Code: sem acento, tamanho máximo do EMV, case preservado
 * (o exemplo oficial do BCB usa "Fulano de Tal" com case original). */
export function normalizeBrCodeText(value: string, maxLength: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export interface BrCodeInput {
  key: string;
  keyType: PixKeyType;
  name: string;
  city: string;
  /** Em centavos. Ausente = QR sem valor fixo (apoiador digita no banco). */
  amountCents?: number | null;
  /** Identificador da transação (máx. 25 caracteres). Padrão "***" (QR estático). */
  txid?: string;
}

/**
 * Monta o payload Pix (BR Code) — string "copia e cola".
 * Lança Error se a chave, o nome ou a cidade forem inválidos.
 */
export function buildBrCode(input: BrCodeInput): string {
  const key = normalizePixKey(input.key, input.keyType);
  if (!isValidPixKey(input.key, input.keyType)) throw new Error("Chave Pix inválida");
  const name = normalizeBrCodeText(input.name, 25);
  const city = normalizeBrCodeText(input.city, 15);
  if (!name) throw new Error("Informe o nome do recebedor");
  if (!city) throw new Error("Informe a cidade do recebedor");
  const txid = (input.txid ?? "***").slice(0, 25) || "***";

  const gui = emvField("00", "br.gov.bcb.pix") + emvField("01", key);
  let payload = "";
  payload += emvField("00", "01");
  payload += emvField("26", gui);
  payload += emvField("52", "0000");
  payload += emvField("53", "986");
  if (input.amountCents != null) {
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new Error("Valor inválido");
    }
    payload += emvField("54", (input.amountCents / 100).toFixed(2));
  }
  payload += emvField("58", "BR");
  payload += emvField("59", name);
  payload += emvField("60", city);
  payload += emvField("62", emvField("05", txid));
  payload += "6304";
  const crc = crc16Ccitt(payload).toString(16).toUpperCase().padStart(4, "0");
  return payload + crc;
}
