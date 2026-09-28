// Configuración HTTP del arranque (spec 016). Funciones puras para poder testearlas.

/**
 * Valor de `trust proxy` de Express a partir de TRUST_PROXY (H1).
 * Detrás de un proxy (Railway, Vercel) sin esta opción, req.ip es la IP del
 * proxy y TODOS los clientes comparten los límites por minuto.
 * - Sin variable: 1 salto en producción, desactivado en desarrollo.
 * - "true"/"false", un número de saltos, o una lista de IPs/subredes.
 * Nunca poner más saltos de los reales: el cliente podría falsificar su IP
 * con X-Forwarded-For.
 */
export function parseTrustProxy(value: string | undefined, nodeEnv: string | undefined): boolean | number | string {
  const raw = value?.trim();
  if (!raw) return nodeEnv === 'production' ? 1 : false;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}

/**
 * Orígenes permitidos por CORS (H5). En producción sin ALLOWED_ORIGINS el
 * backend no arranca: antes, vacío significaba "cualquier origen".
 */
export function parseAllowedOrigins(value: string | undefined, nodeEnv: string | undefined): string[] {
  const origins = (value ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  if (nodeEnv === 'production' && origins.length === 0) {
    throw new Error('ALLOWED_ORIGINS es obligatorio en producción (lista de orígenes del frontend separada por comas)');
  }
  return origins;
}

/** true si el origen puede llamar al API. Sin lista (solo desarrollo) se permite todo. */
export function isOriginAllowed(origin: string | undefined, allowed: string[]): boolean {
  if (!origin) return true; // curl, health checks, apps: sin cabecera Origin
  return allowed.length === 0 || allowed.includes(origin);
}
