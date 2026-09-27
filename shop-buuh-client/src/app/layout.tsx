import type { Metadata } from "next";
import { Oswald, Roboto } from "next/font/google";
import "./globals.css";
import ToastContainer from "@/components/ToastContainer";
import CartSync from "@/components/CartSync";
import SkipLink from "@/components/SkipLink";
import Providers from "@/components/Providers";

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

export const metadata: Metadata = {
  title: "Buuh | Second Life",
  description: "Tienda oficial Buuh. Moda premium con historia. Lujo sostenible en Ecuador.",
  openGraph: {
    title: "Buuh | Second Life",
    description: "Moda premium con historia. Lujo sostenible en Ecuador.",
    url: "https://buuh.com.ec",
    siteName: "Buuh",
    images: [
      {
        url: "https://plus.unsplash.com/premium_photo-1695575576052-7c271876b075?q=80&w=687&auto=format&fit=crop",
        width: 1200,
        height: 630,
        alt: "Buuh Second Life",
      }
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buuh | Second Life",
    description: "Moda premium con historia. Lujo sostenible en Ecuador.",
    images: ["https://plus.unsplash.com/premium_photo-1695575576052-7c271876b075?q=80&w=687&auto=format&fit=crop"],
  }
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
