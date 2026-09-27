'use client';

import { MotionConfig } from 'framer-motion';

// Respeta "reducir movimiento" del sistema operativo en todas las animaciones
// de framer-motion (spec 012, WCAG 2.3.3): con la preferencia activa se omiten
// los desplazamientos/escalas y solo quedan cambios de opacidad.
export default function Providers({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
