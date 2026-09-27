export type Gender = 'MASCULINO' | 'FEMENINO' | 'UNISEX';

export interface Product {
  id: string;
  name: string;
  brand: string;
  // El backend guarda price como DECIMAL y lo serializa como string: usar
  // siempre Number(product.price) antes de operar o formatear.
  price: number | string;
  stock: number;
  slug: string;
  size: string;
  gender?: Gender;
  description?: string;
  images_urls: string[];
}

export interface PaginatedProducts {
  data: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
