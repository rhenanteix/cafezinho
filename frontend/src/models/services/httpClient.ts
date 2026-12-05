import type { FieldErrors } from "../entities";
import { sessionStore } from "./sessionStore";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly fields: FieldErrors = {},
  ) {
    super(message);
  }
}

type Options = Omit<RequestInit, "body"> & { body?: unknown; auth?: boolean };

// O refresh token vive num cookie HttpOnly (mesma origem via proxy do Next):
// `credentials: "include"` faz o navegador enviá-lo em toda chamada.
// Quando o access token (15 min) expira, uma única tentativa de refresh
// renova a sessão em segundo plano; só se o refresh falhar a sessão cai.
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${BASE_URL}/auth/refresh`, { method: "POST", credentials: "include" });
        if (!res.ok) return null;
        const data = (await res.json().catch(() => ({}))) as { token?: string };
        if (!data.token) return null;
        const session = sessionStore.get();
        if (session) sessionStore.set({ ...session, token: data.token });
        return data.token;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export async function http<T>(path: string, { body, auth, headers, ...init }: Options = {}): Promise<T> {
  const response = await requestRaw(path, { body, auth, headers, ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && auth) sessionStore.clear();
    throw new ApiError(data.message ?? "Algo deu errado", response.status, data.fields ?? {});
  }
  return data as T;
}

/** Como `http`, mas devolve o corpo como texto (ex.: exportação CSV). */
export async function httpText(path: string, { body, auth, headers, ...init }: Options = {}): Promise<string> {
  const response = await requestRaw(path, { body, auth, headers, ...init });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && auth) sessionStore.clear();
    throw new ApiError(data.message ?? "Algo deu errado", response.status, data.fields ?? {});
  }
  return response.text();
}

async function requestRaw(path: string, { body, auth, headers, ...init }: Options): Promise<Response> {
  const isForm = body instanceof FormData;

  async function call(token?: string): Promise<Response> {
    try {
      return await fetch(`${BASE_URL}${path}`, {
        ...init,
        credentials: "include",
        headers: {
          ...(isForm || body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      });
    } catch {
      throw new ApiError("Não foi possível conectar ao servidor", 0);
    }
  }

  let response = await call(auth ? sessionStore.get()?.token : undefined);

  if (response.status === 401 && auth) {
    const renewed = await refreshAccessToken();
    if (renewed) {
      response = await call(renewed);
    } else {
      sessionStore.clear();
    }
  }
  return response;
}
