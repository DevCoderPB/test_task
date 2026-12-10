import { NotFoundError } from '../../shared/errors.js';
import { CatalogRepository } from './catalog.repository.js';

export class CatalogService {
  constructor(private readonly repo: CatalogRepository) {}

  async list() {
    const rows = await this.repo.findAll();
    return rows.map(this.toDto);
  }

  async getById(id: string) {
    const product = await this.repo.findById(id);
    if (!product) throw new NotFoundError(`Product ${id} not found`, 'PRODUCT_NOT_FOUND');
    return this.toDto(product);
  }

  toDto(product: {
    id: string;
    name: string;
    shortDescription: string;
    inStock: number;
    allowSellingWhenOutOfStock: boolean;
    category: 'furniture' | 'electronics' | null;
    gbpMinor: number | null;
    eurMinor: number | null;
  }) {
    return {
      id: product.id,
      name: product.name,
      shortDescription: product.shortDescription,
      inStock: product.inStock,
      allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
      category: product.category,
      priceList: {
        gbpMinor: product.gbpMinor ?? undefined,
        eurMinor: product.eurMinor ?? undefined,
      },
    };
  }
}
