"use client";

import type { PixConfig } from "@/models/entities";
import { detectPixKeyType, isValidPixKey, PIX_KEY_TYPE_LABELS, type PixKeyType } from "@/models/pix";
import { FieldWrapper, TextField, inputClass } from "./Field";
import { PixTestQr } from "./PixSupport";

export interface PixFormValues {
  pixKey: string;
  pixKeyType: PixKeyType | "";
  pixName: string;
  pixCity: string;
}

interface Props {
  values: PixFormValues;
  errors: Record<string, string>;
  onChange: (field: keyof PixFormValues, value: string) => void;
}

/**
 * Campos do Pix direto (cadastro e painel): chave, tipo, nome do recebedor
 * e cidade. O tipo é detectado sozinho quando a chave é reconhecível.
 * Mostra a prévia do QR Code enquanto o criador digita.
 */
export function PixFields({ values, errors, onChange }: Props) {
  const detected = values.pixKey.trim() ? detectPixKeyType(values.pixKey.trim()) : null;
  const type = (values.pixKeyType || detected) as PixKeyType | null;
  const keyValid = Boolean(type && isValidPixKey(values.pixKey.trim(), type));
  const previewPix: PixConfig | null =
    keyValid && values.pixName.trim().length >= 2 && values.pixCity.trim().length >= 2
      ? { key: values.pixKey.trim(), keyType: type as PixKeyType, name: values.pixName.trim(), city: values.pixCity.trim() }
      : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-[1fr_180px]">
        <TextField
          id="pixKey"
          label="Sua chave Pix"
          optional
          placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
          value={values.pixKey}
          maxLength={77}
          onChange={(e) => onChange("pixKey", e.target.value)}
          error={errors.pixKey}
          hint="É com ela que o QR Code da sua página é gerado. O Pix cai direto na sua conta — a plataforma não fica com nada."
        />
        <FieldWrapper label="Tipo da chave" optional htmlFor="pixKeyType" error={errors.pixKeyType}>
          <select
            id="pixKeyType"
            value={values.pixKeyType}
            onChange={(e) => onChange("pixKeyType", e.target.value)}
            className={`${inputClass(errors.pixKeyType)} appearance-none`}
          >
            <option value="">Detectar sozinho</option>
            {(Object.keys(PIX_KEY_TYPE_LABELS) as PixKeyType[]).map((t) => (
              <option key={t} value={t}>
                {PIX_KEY_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          {detected && !values.pixKeyType && (
            <p className="mt-1 text-xs text-emerald-700">Detectamos: {PIX_KEY_TYPE_LABELS[detected]}</p>
          )}
        </FieldWrapper>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="pixName"
          label="Nome do recebedor"
          optional
          placeholder="Como aparece no Pix"
          value={values.pixName}
          maxLength={25}
          onChange={(e) => onChange("pixName", e.target.value)}
          error={errors.pixName}
          hint="É o nome que o apoiador vê ao pagar."
        />
        <TextField
          id="pixCity"
          label="Cidade"
          optional
          placeholder="Ex: São Paulo"
          value={values.pixCity}
          maxLength={15}
          onChange={(e) => onChange("pixCity", e.target.value)}
          error={errors.pixCity}
          hint="A cidade vai no QR Code, como pede o padrão Pix."
        />
      </div>
      {previewPix && <PixTestQr pix={previewPix} />}
    </div>
  );
}
