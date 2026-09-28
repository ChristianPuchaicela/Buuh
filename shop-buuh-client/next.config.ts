import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Build standalone para Docker (spec 001): copia solo lo necesario para
  // correr con `node server.js`, sin necesitar node_modules completo en la imagen final.
  output: "standalone",
  turbopack: {},

  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        poll: 800,
        aggregateTimeout: 300,
      };
    }
    return config;
  },

  async headers() {
    // CSP conservadora: 'unsafe-inline' en script/style se mantiene porque
    // Next.js (App Router) inyecta scripts inline para la hidratación y no
    // usamos un nonce por request; igual bloquea lo más común (cargar un
    // script externo inyectado por XSS, clickjacking, robo de datos vía
    // <base>/formularios). connect-src permite https: en general porque el
    // dominio real del API en producción no se conoce en este archivo.
    const isDev = process.env.NODE_ENV !== 'production';
    const scriptSrc = isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : "script-src 'self' 'unsafe-inline'";

    // Imágenes de producto servidas por el API (spec 013): su origen va en
    // img-src (en dev es http://localhost:3000, que "https:" no cubre) y blob:
    // para las vistas previas del uploader del admin.
    let apiOrigin = '';
    try {
      apiOrigin = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : '';
    } catch {
      apiOrigin = '';
    }

    const csp = [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: blob: https: ${apiOrigin}`.trim(),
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

  async redirects() {
    return [
      { source: '/products', destination: '/productos', permanent: true },
      { source: '/products/:slug', destination: '/productos/:slug', permanent: true },
      { source: '/cart', destination: '/carrito', permanent: true },
      { source: '/orders', destination: '/perfil/pedidos', permanent: true },
      { source: '/orders/:id', destination: '/pedidos/:id', permanent: true },
      { source: '/orders/:id/pay', destination: '/pedidos/:id/pagar', permanent: true },
      { source: '/sell', destination: '/vender', permanent: true },
      { source: '/profile', destination: '/perfil', permanent: true },
      { source: '/profile/orders', destination: '/perfil/pedidos', permanent: true },
      { source: '/profile/wishlist', destination: '/perfil/deseos', permanent: true },
      { source: '/register', destination: '/registro', permanent: true },
    ];
  },
};

export default nextConfig;
