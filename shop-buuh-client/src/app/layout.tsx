import type { Metadata } from "next";
import { Oswald, Roboto } from "next/font/google";
import "./globals.css";
import ToastContainer from "@/components/ToastContainer";
import CartSync from "@/components/CartSync";
import SkipLink from "@/components/SkipLink";
import Providers from "@/components/Providers";
import { DEFAULT_OG_IMAGE, IS_INDEXABLE, NO_INDEX, SITE_NAME, SITE_URL } from "@/lib/site";

// Tipografía de marca (spec 011): Oswald para titulares, Roboto para texto.
// next/font las autoaloja en build (sin requests a Google en runtime, compatible
// con la CSP font-src 'self') y expone cada una como variable CSS que
// globals.css conecta con las utilidades font-oswald / font-roboto.
const oswald = Oswald({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-oswald-next",
});

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
  display: "swap",
  variable: "--font-roboto-next",
});

// Metadata base del sitio (spec 015). La URL pública sale de
// NEXT_PUBLIC_SITE_URL (el dominio aún no está definido); cada página agrega
// su título a la plantilla y, si corresponde, su propia imagen al compartir.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Buuh | Second Life", template: "%s | Buuh" },
  description: "Tienda oficial Buuh. Moda premium de segunda mano con historia. Lujo sostenible en Ecuador.",
  applicationName: SITE_NAME,
  // Sin dominio o fuera de producción, nada se indexa (IS_INDEXABLE).
  robots: IS_INDEXABLE ? { index: true, follow: true } : NO_INDEX,
  openGraph: {
    title: "Buuh | Second Life",
    description: "Moda premium con historia. Lujo sostenible en Ecuador.",
    siteName: SITE_NAME,
    locale: "es_EC",
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buuh | Second Life",
    description: "Moda premium con historia. Lujo sostenible en Ecuador.",
    images: [DEFAULT_OG_IMAGE.url],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Navbar y Footer viven en app/(shop)/layout.tsx (tienda pública); /admin
  // tiene su propio layout con barra lateral. Cada layout define un único
  // <main id="contenido">, destino del SkipLink (spec 012).
  return (
    <html lang="es" className={`${oswald.variable} ${roboto.variable}`}>
      <body>
        <SkipLink />
        <Providers>{children}</Providers>
        <ToastContainer />
        <CartSync />
      </body>
    </html>
  );
}
