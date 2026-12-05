import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";
import { verifyToken } from "../utils/token";
import { UserModel } from "../models/UserModel";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export async function ensureAuth(req: Request, _res: Response, next: NextFunction) {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || !token) throw new AppError("Faça login para continuar", 401);
  let payload: { sub: string; iat: number };
  try {
    payload = verifyToken(token);
  } catch {
    throw new AppError("Sessão expirada, faça login novamente", 401);
  }
  // A conta pode ter sido excluída (ou a senha trocada) depois da emissão
  // do token (o access token vive 15 min): confirma que ela continua ativa
  // e que o token é posterior à última troca de senha.
  const user = await UserModel.findById(payload.sub);
  if (!user) throw new AppError("Conta não encontrada", 401);
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) {
    throw new AppError("Senha alterada. Faça login novamente", 401);
  }
  req.userId = payload.sub;
  next();
}
