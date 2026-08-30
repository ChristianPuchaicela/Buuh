export interface Product {
  id: string;
  name: string;
  brand: string;
  price: number; // o string, revisa cómo lo devuelve tu API (a veces Decimal viene como string)
  stock: number;
  slug: string;
  size: string;
  description?: string;
  images_urls: string[];
}