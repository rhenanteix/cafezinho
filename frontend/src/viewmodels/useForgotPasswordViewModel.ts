"use client";

import { useState, type FormEvent } from "react";
import { authService } from "@/models/services/authService";
import { ApiError } from "@/models/services/httpClient";

export function useForgotPasswordViewModel() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    if (!email) return setError("Informe seu e-mail");
    setLoading(true);
    try {
      await authService.forgotPassword(email);
      setSent(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível enviar o e-mail");
    } finally {
      setLoading(false);
    }
  }

  return { email, setEmail, loading, error, sent, submit };
}
