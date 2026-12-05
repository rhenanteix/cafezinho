"use client";

import { useCallback, useEffect, useState } from "react";
import type { WidgetConfig } from "@/models/widget";
import { DEFAULT_WIDGET_CONFIG, WIDGET_PHRASE_MAX, WIDGET_PHRASE_MAX_LENGTH } from "@/models/widget";
import { creatorService } from "@/models/services/creatorService";
import { ApiError } from "@/models/services/httpClient";

/**
 * Configurador do widget (Fase 4 — P1-1): carrega e salva a config do
 * criador. O widget tem salvamento próprio, separado do botão "Salvar
 * alterações" do perfil — a config vive em outro recurso (`/me/widget`).
 */
export function useWidgetViewModel() {
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string }>();

  useEffect(() => {
    creatorService
      .getWidgetConfig()
      .then(setConfig)
      .catch(() => setConfig(DEFAULT_WIDGET_CONFIG))
      .finally(() => setLoading(false));
  }, []);

  const set = useCallback((patch: Partial<WidgetConfig>) => {
    setConfig((current) => (current ? { ...current, ...patch } : current));
    setFeedback(undefined);
  }, []);

  const setPhrase = useCallback(
    (index: number, value: string) => {
      setConfig((current) => {
        if (!current) return current;
        const phrases = current.phrases.map((p, i) => (i === index ? value.slice(0, WIDGET_PHRASE_MAX_LENGTH) : p));
        return { ...current, phrases };
      });
      setFeedback(undefined);
    },
    [],
  );

  const addPhrase = useCallback(() => {
    setConfig((current) => {
      if (!current || current.phrases.length >= WIDGET_PHRASE_MAX) return current;
      return { ...current, phrases: [...current.phrases, "Que tal um café para {nome}?"] };
    });
    setFeedback(undefined);
  }, []);

  const removePhrase = useCallback((index: number) => {
    setConfig((current) => {
      if (!current || current.phrases.length <= 1) return current;
      return { ...current, phrases: current.phrases.filter((_, i) => i !== index) };
    });
    setFeedback(undefined);
  }, []);

  const addUrl = useCallback((list: "showUrls" | "hideUrls", value: string) => {
    const pattern = value.trim();
    if (!pattern) return;
    setConfig((current) => {
      if (!current || current[list].includes(pattern)) return current;
      return { ...current, [list]: [...current[list], pattern] };
    });
    setFeedback(undefined);
  }, []);

  const removeUrl = useCallback((list: "showUrls" | "hideUrls", index: number) => {
    setConfig((current) => {
      if (!current) return current;
      return { ...current, [list]: current[list].filter((_, i) => i !== index) };
    });
    setFeedback(undefined);
  }, []);

  async function save() {
    if (!config) return;
    if (config.phrases.some((p) => !p.trim())) {
      setFeedback({ type: "error", message: "Preencha todas as frases ou remova as vazias." });
      return;
    }
    setSaving(true);
    setFeedback(undefined);
    try {
      const saved = await creatorService.updateWidgetConfig({ ...config, phrases: config.phrases.map((p) => p.trim()) });
      setConfig(saved);
      setFeedback({ type: "success", message: "Widget salvo!" });
    } catch (e) {
      setFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível salvar o widget." });
    } finally {
      setSaving(false);
    }
  }

  return { config, loading, saving, feedback, set, setPhrase, addPhrase, removePhrase, addUrl, removeUrl, save };
}
