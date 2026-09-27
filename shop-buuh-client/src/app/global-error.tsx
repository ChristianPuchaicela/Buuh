'use client';

// Último recurso (spec 010): se usa solo si falla el propio layout raíz, por
// eso reemplaza <html>/<body> y no depende de ningún componente de la app.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#fff', color: '#111' }}>
        <main
          role="alert"
          style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}
        >
          <h1 style={{ fontSize: 28, textTransform: 'uppercase', margin: 0 }}>Algo salió mal</h1>
          <p style={{ maxWidth: 420, color: '#525252' }}>Buuh no pudo cargar. Intenta de nuevo en unos segundos.</p>
          <button
            type="button"
            onClick={reset}
            style={{ background: '#000', color: '#fff', border: 0, padding: '12px 32px', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.2em', fontSize: 11 }}
          >
            Reintentar
          </button>
        </main>
      </body>
    </html>
  );
}
