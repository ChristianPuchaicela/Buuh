/**
 * Devuelve `value` solo si es una ruta interna de la app (empieza con una
 * única "/"), o `fallback` en cualquier otro caso. Evita open redirects del
 * tipo /login?returnUrl=//evil.com o returnUrl=https://evil.com (spec 010).
 */
export function safeReturnUrl(value: string | null | undefined, fallback = '/'): string {
  if (!value) return fallback;
  // "//host" y "/\host" los navegadores los tratan como URL a otro dominio.
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return fallback;
  }
  return value;
}

/**
 * Arma /login?returnUrl=<ruta> para volver a `path` después de iniciar sesión.
 * Con `expired`, el login muestra "Tu sesión expiró" (un toast no sobrevive a
 * la recarga completa que hace apiFetch al redirigir).
 */
export function loginUrl(path: string, options: { expired?: boolean } = {}): string {
  const url = `/login?returnUrl=${encodeURIComponent(safeReturnUrl(path))}`;
  return options.expired ? `${url}&expired=1` : url;
}
