"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { authService } from "@/models/services/authService";
import { ApiError } from "@/models/services/httpClient";

export function useVerifyEmailViewModel() {
  const token = useSearchParams().get("token") ?? "";
  const [status, setStatus] = useState<"loading" | "ok" | "error">(token ? "loading" : "error");
  const [error, setError] = useState<string | undefined>(
    token ? undefined : "Link inválido — peça um novo link de verificação no painel.",
  );

  useEffect(() => {
    if (!token) return;
    authService
      .verifyEmail(token)
      .then(() => setStatus("ok"))
      .catch((e) => {
        setStatus("error");
        setError(e instanceof ApiError ? e.message : "Não foi possível verificar o e-mail");
      });
  }, [token]);

  return { status, error };
}
