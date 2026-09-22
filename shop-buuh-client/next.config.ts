import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Build standalone para Docker (spec 001): copia solo lo necesario para
  // correr con `node server.js`, sin necesitar node_modules completo en la imagen final.
  output: "standalone",

  async headers() {
    // CSP conservadora: 'unsafe-inline' en script/style se mantiene porque
    // Next.js (App Router) inyecta scripts inline para la hidratación y no
    // usamos un nonce por request; igual bloquea lo más común (cargar un
    // script externo inyectado por XSS, clickjacking, robo de datos vía
    // <base>/formularios). connect-src permite https: en general porque el
    // dominio real del API en producción no se conoce en este archivo.
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      // ws://localhost:* es necesario en dev para el socket de Hot Module Reload de Next.js
      "connect-src 'self' https: http://localhost:* ws://localhost:*",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; ');

    return [
      {
        // Aplica a todas las rutas de la app
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
