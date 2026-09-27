import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ToastContainer from "@/components/ToastContainer";
import CartSync from "@/components/CartSync";
import SkipLink from "@/components/SkipLink";
import Providers from "@/components/Providers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Buuh",
  description: "Tienda oficial Buuh",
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
    <html lang="es">
      <body className={inter.className}>
        <SkipLink />
        <Providers>{children}</Providers>
        <ToastContainer />
        <CartSync />
      </body>
    </html>
  );
}
