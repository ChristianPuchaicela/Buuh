import { Product } from '../../infrastructure/database/entities/product.entity';
import { ProductGender } from '../enums/app-enums';

export interface PaginatedResult<T> {
  data: T[];
  total: number;
}

export abstract class IProductRepository {
  abstract create(product: Partial<Product>): Promise<Product>;
  abstract findAll(filters?: { gender?: ProductGender }): Promise<Product[]>;
  // Opt-in: solo se usa cuando el caller pide una página explícita.
  // findAll() sigue devolviendo el catálogo completo para no romper a
  // quien ya lo consume así (dashboard, búsqueda del admin, etc.).
  abstract findAllPaginated(filters: {
    gender?: ProductGender;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<Product>>;
  abstract findBySlug(slug: string): Promise<Product | null>;
  abstract update(slug: string, update: Partial<Product>): Promise<Product>;
  abstract delete(slug: string): Promise<void>;
}