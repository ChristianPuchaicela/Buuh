import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

// Layout de la tienda pública (spec 012): un único <main> por página, con
// <nav> y <footer> como hermanos (landmarks banner / main / contentinfo).
// El panel /admin tiene su propio layout y no pasa por aquí.
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main id="contenido" tabIndex={-1} className="flex-grow flex flex-col outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
