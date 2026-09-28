import type { Gender } from '@/types/product';

// Filtro y página del catálogo en la URL (spec 015): /productos?genero=femenino&pagina=2

export const CATALOG_PAGE_SIZE = 12;

export const CATALOG_FILTERS: { label: string; param: string | null; gender: Gender | null; title: string }[] = [
  { label: 'Todos', param: null, gender: null, title: 'Catálogo' },
  { label: 'Hombre', param: 'masculino', gender: 'MASCULINO', title: 'Ropa de hombre' },
  { label: 'Mujer', param: 'femenino', gender: 'FEMENINO', title: 'Ropa de mujer' },
  { label: 'Unisex', param: 'unisex', gender: 'UNISEX', title: 'Ropa unisex' },
];

export interface CatalogQuery {
  genderParam: string | null;
  gender: Gender | null;
  page: number;
}

/** Lee los parámetros; los inválidos se ignoran (página 1, sin filtro). */
export function parseCatalogQuery(searchParams: Record<string, string | string[] | undefined>): CatalogQuery {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const filter = CATALOG_FILTERS.find((f) => f.param && f.param === first(searchParams.genero)?.toLowerCase());
  const page = Number(first(searchParams.pagina));
  return {
    genderParam: filter?.param ?? null,
    gender: filter?.gender ?? null,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** URL del catálogo para un filtro y una página (la página 1 no lleva parámetro). */
export function catalogHref(genderParam: string | null, page = 1): string {
  const params = new URLSearchParams();
  if (genderParam) params.set('genero', genderParam);
  if (page > 1) params.set('pagina', String(page));
  const query = params.toString();
  return query ? `/productos?${query}` : '/productos';
}
