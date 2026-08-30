import { useAuthStore } from "@/store/auth.store";
import { toast } from "@/store/toast.store";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

/**
 * Wrapper sobre `fetch` para llamar al API de Buuh.
 *
 * - Arma la URL a partir de `NEXT_PUBLIC_API_URL` + `path` (ej. "/orders/123").
 * - Si el backend responde 401 mientras había una sesión activa, el token
 *   quedó inválido o expiró (el JWT dura 1h): cierra la sesión localmente,
 *   avisa con un toast y redirige a /login en vez de dejar que la pantalla
 *   se quede colgada con un error genérico a mitad de una acción.
 * - Si el 401 ocurre sin sesión previa (ej. credenciales incorrectas en
 *   /auth/login), no toca nada: el caller sigue manejando ese error como
 *   siempre, leyendo el body de la respuesta.
 */
export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${API_URL}${path}`, options);

  if (res.status === 401) {
    const wasAuthenticated = useAuthStore.getState().isAuth;

    if (wasAuthenticated) {
      useAuthStore.getState().logout();

      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        toast.info("Tu sesión expiró. Inicia sesión de nuevo.");
        window.location.href = "/login";
      }
    }
  }

  return res;
}
