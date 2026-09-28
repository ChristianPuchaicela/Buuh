import type { Metadata } from 'next';
import { getProductsPage } from '@/lib/server-api';
import { CATALOG_FILTERS, CATALOG_PAGE_SIZE, catalogHref, parseCatalogQuery } from '@/lib/catalog-params';
import Catalog from './Catalog';

// Catálogo generado en el servidor con el filtro y la página de la URL
// (spec 015): se puede compartir, recargar, y Google sigue la paginación.

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const query = parseCatalogQuery(await searchParams);
  const filter = CATALOG_FILTERS.find((f) => f.param === query.genderParam) ?? CATALOG_FILTERS[0];
  const title = query.page > 1 ? `${filter.title} — página ${query.page}` : filter.title;
  return {
    title,
    description: 'Piezas únicas de moda de segunda mano en Ecuador: marcas premium, revisadas y listas para una segunda vida.',
    alternates: { canonical: catalogHref(query.genderParam, query.page) },
  };
}

export default async function CatalogPage({ searchParams }: Props) {
  const query = parseCatalogQuery(await searchParams);
  let result = await getProductsPage(query.page, CATALOG_PAGE_SIZE, query.gender ?? undefined);

  // Página mayor que el total: se muestra la última.
  if (result.status === 'ok' && query.page > result.data.totalPages) {
    query.page = result.data.totalPages;
    result = await getProductsPage(query.page, CATALOG_PAGE_SIZE, query.gender ?? undefined);
  }

  return (
    <Catalog
      // Cambiar filtro o página remonta el componente con los datos nuevos.
      key={`${query.genderParam ?? 'todos'}-${query.page}`}
      genderParam={query.genderParam}
      page={query.page}
      initial={result.status === 'ok' ? result.data : null}
    />
  );
}
