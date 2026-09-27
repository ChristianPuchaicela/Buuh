// Primer elemento enfocable de cada página (spec 012, WCAG 2.4.1): permite
// saltar la navegación e ir directo al <main id="contenido">. Invisible hasta
// que recibe el foco con el teclado.
export default function SkipLink() {
  return (
    <a
      href="#contenido"
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[200] focus:bg-black focus:text-white focus:px-5 focus:py-3 focus:font-roboto focus:text-xs focus:font-bold focus:uppercase focus:tracking-[0.2em] focus:outline-2 focus:outline-offset-2 focus:outline-brand"
    >
      Saltar al contenido
    </a>
  );
}
