import { describe, expect, it } from "vitest";
// O BR Code é gerado no cliente: estes testes cobrem o código exato que
// roda no navegador (frontend/src/models/pix.ts), mais a validação do
// backend (mesmas regras, espelhadas em backend/src/utils/pix.ts).
import {
  buildBrCode,
  crc16Ccitt,
  detectPixKeyType,
  isValidPixKey,
  normalizeBrCodeText,
  normalizePixKey,
} from "../../frontend/src/models/pix";
import { detectPixKeyType as backendDetect, isValidPixKey as backendIsValid } from "../src/utils/pix";

describe("BR Code (payload Pix — EMV)", () => {
  it("reproduz o exemplo oficial do BCB (Manual de Padrões, §1.5.4) byte a byte", () => {
    // Chave aleatória, "Fulano de Tal", BRASILIA, sem valor, txid "***".
    const payload = buildBrCode({
      key: "123e4567-e12b-12d1-a456-426655440000",
      keyType: "random",
      name: "Fulano de Tal",
      city: "BRASILIA",
    });
    expect(payload).toBe(
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D",
    );
  });

  it("reproduz o exemplo com valor R$ 25,90 e cidade com acento", () => {
    const payload = buildBrCode({
      key: "123e4567-e12b-12d1-a456-426655440000",
      keyType: "random",
      name: "Fulano de Tal",
      city: "São Paulo",
      amountCents: 2590,
    });
    expect(payload).toBe(
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000520400005303986540525.905802BR5913Fulano de Tal6009Sao Paulo62070503***63049AF0",
    );
  });

  it("gera payload com valor e sem valor, com CRC válido nos dois casos", () => {
    for (const amountCents of [300, 500, undefined]) {
      const payload = buildBrCode({ key: "11987654321", keyType: "phone", name: "Marina Lopes", city: "São Paulo", amountCents });
      // O CRC cobre o payload até "6304": recalcular tem que bater com o final.
      const body = payload.slice(0, -4);
      expect(body.endsWith("6304")).toBe(true);
      expect(crc16Ccitt(body).toString(16).toUpperCase().padStart(4, "0")).toBe(payload.slice(-4));
      expect(payload).toContain("0114+5511987654321");
      if (amountCents) expect(payload).toContain(`54${String((amountCents / 100).toFixed(2).length).padStart(2, "0")}${(amountCents / 100).toFixed(2)}`);
      else expect(payload).not.toContain("540");
    }
  });

  it("normaliza nome/cidade: tira acento, preserva case, corta no limite do EMV", () => {
    expect(normalizeBrCodeText("João D'Ávila-Santos Júnior", 25)).toBe("Joao D'Avila-Santos Junio");
    expect(normalizeBrCodeText("São Paulo", 15)).toBe("Sao Paulo");
    expect(normalizeBrCodeText("A".repeat(40), 25)).toHaveLength(25);
  });

  it("rejeita chave, nome ou cidade inválidos e valor inválido", () => {
    expect(() => buildBrCode({ key: "invalida", keyType: "email", name: "Ana", city: "São Paulo" })).toThrow("Chave Pix inválida");
    expect(() => buildBrCode({ key: "ana@example.com", keyType: "email", name: "", city: "São Paulo" })).toThrow("nome do recebedor");
    expect(() => buildBrCode({ key: "ana@example.com", keyType: "email", name: "Ana", city: "" })).toThrow("cidade do recebedor");
    expect(() => buildBrCode({ key: "ana@example.com", keyType: "email", name: "Ana", city: "São Paulo", amountCents: 0 })).toThrow("Valor inválido");
    expect(() => buildBrCode({ key: "ana@example.com", keyType: "email", name: "Ana", city: "São Paulo", amountCents: -5 })).toThrow("Valor inválido");
  });

  it("valida o CRC16-CCITT contra o valor de referência", () => {
    expect(crc16Ccitt("123456789")).toBe(0x29b1);
  });
});

describe("Validação de chave Pix (cliente e backend concordam)", () => {
  const cases: Array<{ key: string; type: "cpf" | "cnpj" | "email" | "phone" | "random"; valid: boolean }> = [
    { key: "529.982.247-25", type: "cpf", valid: true },
    { key: "52998224725", type: "cpf", valid: true },
    { key: "111.111.111-11", type: "cpf", valid: false },
    { key: "529.982.247-26", type: "cpf", valid: false },
    { key: "52998224725", type: "cnpj", valid: false },
    { key: "11.222.333/0001-81", type: "cnpj", valid: true },
    { key: "11222333000181", type: "cnpj", valid: true },
    { key: "11.222.333/0001-82", type: "cnpj", valid: false },
    { key: "ana@example.com", type: "email", valid: true },
    { key: "ana@", type: "email", valid: false },
    { key: "ana@example.com", type: "cpf", valid: false },
    { key: "+55 11 98765-4321", type: "phone", valid: true },
    { key: "11987654321", type: "phone", valid: true },
    { key: "1198765432", type: "phone", valid: true },
    { key: "12345", type: "phone", valid: false },
    { key: "123e4567-e12b-12d1-a456-426655440000", type: "random", valid: true },
    { key: "123e4567e12b12d1a456426655440000", type: "random", valid: true },
    { key: "123e4567-e12b-12d1-a456", type: "random", valid: false },
  ];

  it.each(cases)("cliente: $key como $type → válido=$valid", ({ key, type, valid }) => {
    expect(isValidPixKey(key, type)).toBe(valid);
  });

  it.each(cases)("backend: $key como $type → válido=$valid", ({ key, type, valid }) => {
    expect(backendIsValid(key, type)).toBe(valid);
  });

  it("detecta o tipo pela forma da chave (cliente e backend)", () => {
    expect(detectPixKeyType("52998224725")).toBe("cpf");
    expect(detectPixKeyType("11222333000181")).toBe("cnpj");
    expect(detectPixKeyType("ana@example.com")).toBe("email");
    expect(detectPixKeyType("11987654321")).toBe("phone");
    expect(detectPixKeyType("123e4567-e12b-12d1-a456-426655440000")).toBe("random");
    expect(detectPixKeyType("não é chave")).toBeNull();
    expect(backendDetect("52998224725")).toBe("cpf");
    expect(backendDetect("ana@example.com")).toBe("email");
  });

  it("normaliza a chave para o formato do BR Code", () => {
    expect(normalizePixKey("529.982.247-25", "cpf")).toBe("52998224725");
    expect(normalizePixKey("11987654321", "phone")).toBe("+5511987654321");
    expect(normalizePixKey("+55 11 98765-4321", "phone")).toBe("+5511987654321");
    expect(normalizePixKey("Ana@Example.COM", "email")).toBe("ana@example.com");
    expect(normalizePixKey("123E4567E12B12D1A456426655440000", "random")).toBe("123e4567-e12b-12d1-a456-426655440000");
  });
});
