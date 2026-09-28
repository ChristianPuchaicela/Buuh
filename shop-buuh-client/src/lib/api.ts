import { useAuthStore } from "@/store/auth.store";
import { loginUrl } from "@/lib/safe-return-url";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

/** Error de una respuesta no-2xx del API, con el mensaje que devolvió el backend. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Cuerpo completo del error, p. ej. `code` y `orderId` del 409 OPEN_ORDER_EXISTS (spec 014). */
    public readonly body: Record<string, unknown> | null = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Evita varios toasts/redirecciones cuando fallan varias requests a la vez
// con la sesión expirada.
let redirectingToLogin = false;

/**
 * Wrapper sobre `fetch` para llamar al API de Buuh.
 *
 * - Arma la URL a partir de `NEXT_PUBLIC_API_URL` + `path` (ej. "/orders/123").
 * - Agrega `Authorization: Bearer <token>` si hay sesión y el caller no lo puso.
 * - Si el backend responde 401 mientras había una sesión activa, el token
 *   quedó inválido o expiró (el JWT dura 1h): cierra la sesión como "expired"
 *   (el carrito se conserva, spec 010) y redirige a
 *   /login?returnUrl=<ruta actual>&expired=1; el login muestra el aviso.
 * - Si el 401 ocurre sin sesión previa (ej. credenciales incorrectas en
 *   /auth/login), no toca nada: el caller maneja ese error.
 */
export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  const { token } = useAuthStore.getState();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (res.status === 401 && useAuthStore.getState().isAuth) {
    useAuthStore.getState().logout("expired");

    if (
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login") &&
      !redirectingToLogin
    ) {
      redirectingToLogin = true;
      window.location.href = loginUrl(window.location.pathname + window.location.search, { expired: true });
    }
  }

  return res;
}

/**
 * Como `apiFetch`, pero devuelve el JSON ya parseado y lanza `ApiError` si la
 * respuesta no es 2xx, así el caller nunca guarda un objeto de error como si
 * fueran datos.
 */
export async function apiJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await apiFetch(path, options);
  const body = await res.json().catch(() => null);

  if (!res.ok) {
    const raw = body?.message;
    const message = Array.isArray(raw) ? raw.join(", ") : raw || `Error ${res.status}`;
    throw new ApiError(res.status, message, body && typeof body === "object" ? body : null);
  }

  return body as T;
}

/** Mensaje presentable para cualquier error capturado en un catch. */
export function errorMessage(error: unknown, fallback = "Ocurrió un error inesperado"): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return "No pudimos conectar con el servidor. Revisa tu conexión.";
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
