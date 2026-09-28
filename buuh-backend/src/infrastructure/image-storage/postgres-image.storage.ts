import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ProductImage } from '../database/entities/product-image.entity';
import {
  ImageOwnership,
  ImageStorage,
  NewStoredImage,
  StoredImageContent,
} from '../../application/ports/image-storage.port';

/** Adaptador de ImageStorage sobre la tabla product_images (spec 013). */
@Injectable()
export class PostgresImageStorage implements ImageStorage {
  constructor(@InjectRepository(ProductImage) private readonly repo: Repository<ProductImage>) {}

  async save(image: NewStoredImage): Promise<{ id: string }> {
    const saved = await this.repo.save(
      this.repo.create({
        data: image.data,
        mime: image.mime,
        width: image.width,
        height: image.height,
        size_bytes: image.sizeBytes,
        sha256: image.sha256,
        uploaded_by_id: image.uploadedById,
        product: null,
      }),
    );
    return { id: saved.id };
  }

  async findContent(id: string): Promise<StoredImageContent | null> {
    const row = await this.repo
      .createQueryBuilder('img')
      .select(['img.id', 'img.mime', 'img.sha256'])
      .addSelect('img.data') // data es select: false
      .where('img.id = :id', { id })
      .getOne();
    return row ? { data: row.data, mime: row.mime, sha256: row.sha256 } : null;
  }

  async findOwnership(ids: string[]): Promise<ImageOwnership[]> {
    if (ids.length === 0) return [];
    const rows = await this.repo
      .createQueryBuilder('img')
      .select('img.id', 'id')
      .addSelect('img.productId', 'productId')
      .where('img.id IN (:...ids)', { ids })
      .getRawMany<{ id: string; productId: string | null }>();
    return rows.map((r) => ({ id: r.id, productId: r.productId }));
  }

  async assignToProduct(ids: string[], productId: string): Promise<void> {
    if (ids.length === 0) return;
    await this.repo.update({ id: In(ids) }, { product: { id: productId } });
  }

  async deleteProductImagesExcept(productId: string, keepIds: string[]): Promise<void> {
    const qb = this.repo
      .createQueryBuilder()
      .delete()
      .from(ProductImage)
      .where('"productId" = :productId', { productId });
    if (keepIds.length > 0) qb.andWhere('id NOT IN (:...keepIds)', { keepIds });
    await qb.execute();
  }
}
