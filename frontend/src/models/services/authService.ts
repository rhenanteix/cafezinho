import type { Session } from "../entities";
import { http } from "./httpClient";
import { sessionStore } from "./sessionStore";

export const authService = {
  async register(payload: unknown) {
    const session = await http<Session>("/auth/register", { method: "POST", body: payload });
    sessionStore.set(session);
    return session;
  },
  async login(email: string, password: string) {
    const session = await http<Session>("/auth/login", { method: "POST", body: { email, password } });
    sessionStore.set(session);
    return session;
  },
  /** Encerra a sessão no servidor (revoga o refresh token) e localmente. */
  async logout() {
    try {
      await http("/auth/logout", { method: "POST" });
    } catch {
      // Mesmo se a chamada falhar, a sessão local é descartada.
    }
    sessionStore.clear();
  },
  async verifyEmail(token: string) {
    return http<{ ok: boolean }>("/auth/verify-email", { method: "POST", body: { token } });
  },
  async resendVerification() {
    return http<{ ok: boolean; alreadyVerified?: boolean }>("/auth/resend-verification", { method: "POST", auth: true });
  },
  async forgotPassword(email: string) {
    return http<{ message: string }>("/auth/forgot-password", { method: "POST", body: { email } });
  },
  async resetPassword(token: string, password: string) {
    return http<{ ok: boolean }>("/auth/reset-password", { method: "POST", body: { token, password } });
  },
  async changePassword(currentPassword: string, password: string) {
    return http<{ ok: boolean }>("/auth/change-password", { method: "POST", body: { currentPassword, password }, auth: true });
  },
  async exportData() {
    return http<unknown>("/me/export", { auth: true });
  },
  async deleteAccount(password: string) {
    return http<{ ok: boolean }>("/me", { method: "DELETE", body: { password }, auth: true });
  },
};
