"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authService } from "@/models/services/authService";
import { ApiError } from "@/models/services/httpClient";
import { sessionStore } from "@/models/services/sessionStore";

export function useAccountViewModel() {
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changing, setChanging] = useState(false);
  const [changeFeedback, setChangeFeedback] = useState<{ type: "success" | "error"; message: string }>();

  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string>();

  const [exporting, setExporting] = useState(false);

  const [deletePassword, setDeletePassword] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();

  async function changePassword() {
    setChangeFeedback(undefined);
    if (!currentPassword || !newPassword) return setChangeFeedback({ type: "error", message: "Preencha a senha atual e a nova senha" });
    if (newPassword.length < 8) return setChangeFeedback({ type: "error", message: "A nova senha precisa de pelo menos 8 caracteres" });
    if (newPassword !== confirmPassword) return setChangeFeedback({ type: "error", message: "A confirmação não coincide com a nova senha" });
    setChanging(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setChangeFeedback({ type: "success", message: "Senha trocada! Entre novamente com a nova senha." });
    } catch (e) {
      setChangeFeedback({ type: "error", message: e instanceof ApiError ? e.message : "Não foi possível trocar a senha" });
    } finally {
      setChanging(false);
    }
  }

  async function resendVerification() {
    setResendFeedback(undefined);
    setResending(true);
    try {
      const res = await authService.resendVerification();
      setResendFeedback(res.alreadyVerified ? "Seu e-mail já está confirmado." : "E-mail de confirmação enviado!");
    } catch (e) {
      setResendFeedback(e instanceof ApiError ? e.message : "Não foi possível reenviar");
    } finally {
      setResending(false);
    }
  }

  async function exportData() {
    setExporting(true);
    try {
      const data = await authService.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cafezinho-meus-dados.json";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  async function deleteAccount() {
    setDeleteError(undefined);
    if (!deletePassword) return setDeleteError("Informe sua senha para excluir a conta");
    setDeleting(true);
    try {
      await authService.deleteAccount(deletePassword);
      sessionStore.clear();
      router.push("/?conta=excluida");
    } catch (e) {
      setDeleteError(e instanceof ApiError ? e.message : "Não foi possível excluir a conta");
    } finally {
      setDeleting(false);
    }
  }

  return {
    currentPassword, setCurrentPassword,
    newPassword, setNewPassword,
    confirmPassword, setConfirmPassword,
    changing, changeFeedback, changePassword,
    resending, resendFeedback, resendVerification,
    exporting, exportData,
    deletePassword, setDeletePassword,
    confirmingDelete, setConfirmingDelete,
    deleting, deleteError, deleteAccount,
  };
}

export type AccountViewModel = ReturnType<typeof useAccountViewModel>;
