import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ToastContainer from "@/components/ToastContainer";
import CartSync from "@/components/CartSync";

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
  // Nota: el Navbar NO se renderiza aquí. Cada página pública lo incluye
  // explícitamente (ver src/app/page.tsx, products/page.tsx, etc.) porque
  // /admin usa su propio layout con una barra lateral distinta. Renderizarlo
  // aquí además duplicaba el <nav> en todas las páginas que ya lo incluían.
  return (
    <html lang="es">
      <body className={inter.className}>
        {children}
        <ToastContainer />
        <CartSync />
      </body>
    </html>
  );
}