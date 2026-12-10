import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db/client.js';
import { products } from '../../db/schema.js';

export class CatalogRepository {
  constructor(private readonly db: Db) {}

  findAll() {
    return this.db.select().from(products).orderBy(asc(products.name));
  }

  async findById(id: string) {
    const rows = await this.db.select().from(products).where(eq(products.id, id)).limit(1);
    return rows[0] ?? null;
  }

  findByIds(ids: string[], tx: Tx | Db = this.db) {
    if (ids.length === 0) return Promise.resolve([]);
    return tx.select().from(products).where(inArray(products.id, ids));
  }

  async decrementStock(
    tx: Tx,
    productId: string,
    quantity: number,
    requireAvailable: boolean,
  ) {
    if (requireAvailable) {
      const result = await tx.execute(sql`
        UPDATE products
        SET in_stock = in_stock - ${quantity}, updated_at = NOW()
        WHERE id = ${productId} AND in_stock >= ${quantity}
      `);
      return (result.rowCount ?? 0) === 1;
    }

    await tx
      .update(products)
      .set({
        inStock: sql`${products.inStock} - ${quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId));
    return true;
  }

  async incrementStock(tx: Tx, productId: string, quantity: number) {
    await tx
      .update(products)
      .set({
        inStock: sql`${products.inStock} + ${quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId));
  }
}
