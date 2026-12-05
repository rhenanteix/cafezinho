"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authService } from "@/models/services/authService";
import { ApiError } from "@/models/services/httpClient";

export function useResetPasswordViewModel() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    if (!token) return setError("Link inválido — peça um novo link de recuperação.");
    if (password.length < 8) return setError("A senha precisa de pelo menos 8 caracteres");
    if (password !== confirm) return setError("As senhas não coincidem");
    setLoading(true);
    try {
      await authService.resetPassword(token, password);
      router.push("/entrar?senha=trocada");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível trocar a senha");
    } finally {
      setLoading(false);
    }
  }

  return { token, password, setPassword, confirm, setConfirm, loading, error, submit };
}
