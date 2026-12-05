import type { Response } from "express";
import { env } from "../config/env";
import { REFRESH_COOKIE, type IssuedRefreshToken } from "../models/RefreshTokenModel";

/**
 * Cookie do refresh token: HttpOnly (JS não lê), SameSite=Lax (o front e a
 * API rodam na mesma origem via proxy do Next), Secure em produção.
 * Path restrito às rotas de auth para o cookie não viajar em toda requisição.
 */
const cookieOptions = (expires: Date) => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: "lax" as const,
  path: "/api/auth",
  expires,
});

export function setRefreshCookie(res: Response, issued: IssuedRefreshToken) {
  res.cookie(REFRESH_COOKIE, issued.raw, cookieOptions(issued.expiresAt));
}

export function clearRefreshCookie(res: Response) {
  res.cookie(REFRESH_COOKIE, "", { ...cookieOptions(new Date(0)), expires: new Date(0) });
}
