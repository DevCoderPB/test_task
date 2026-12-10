import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import {
  calculateOrderPricing,
  getUnitPriceMinor,
  type CouponInput,
} from '../../domain/pricing.js';
import { assertPurchasableQuantity } from '../../domain/stock.js';
import { vatRateBpsForCountry } from '../../domain/vat.js';
import { AppError, NotFoundError } from '../../shared/errors.js';
import { createId } from '../../shared/ids.js';
import { CatalogRepository } from '../catalog/catalog.repository.js';
import { CustomersRepository } from '../customers/customers.repository.js';
import { JobsRepository } from '../jobs/jobs.repository.js';
import { mapOrder } from './order.mapper.js';
import { OrdersRepository } from './orders.repository.js';

export class OrdersService {
  constructor(
    private readonly ordersRepo: OrdersRepository,
    private readonly customersRepo: CustomersRepository,
    private readonly catalogRepo: CatalogRepository,
    private readonly jobsRepo: JobsRepository,
  ) {}

  async create(input: {
    email: string;
    items: Array<{ productId: string; quantity: number }>;
    couponCode?: string;
  }) {
    const email = input.email.trim().toLowerCase();
    const customer = await this.customersRepo.findByEmailWithCoupons(email);
    if (!customer) {
      throw new NotFoundError(
        `Customer with email "${email}" was not found`,
        'CUSTOMER_NOT_FOUND',
      );
    }

    const quantityByProduct = new Map<string, number>();
    for (const item of input.items) {
      quantityByProduct.set(
        item.productId,
        (quantityByProduct.get(item.productId) ?? 0) + item.quantity,
      );
    }
    const merged = [...quantityByProduct.entries()].map(([productId, quantity]) => ({
      productId,
      quantity,
    }));

    const created = await db.transaction(async (tx) => {
      const products = await this.catalogRepo.findByIds(
        merged.map((m) => m.productId),
        tx,
      );
      const productMap = new Map(products.map((p) => [p.id, p]));

      const lineInputs = merged.map((item) => {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new NotFoundError(
            `Product ${item.productId} not found`,
            'PRODUCT_NOT_FOUND',
          );
        }
        const unitPriceMinor = getUnitPriceMinor(
          customer.orderCurrency,
          product.gbpMinor,
          product.eurMinor,
        );
        if (unitPriceMinor === null) {
          throw new AppError(
            'PRICE_UNAVAILABLE',
            `Product "${product.name}" has no ${customer.orderCurrency} price`,
          );
        }
        try {
          assertPurchasableQuantity({
            inStock: product.inStock,
            allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
            quantity: item.quantity,
          });
        } catch (error) {
          if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
            throw new AppError(
              'INSUFFICIENT_STOCK',
              `Insufficient stock for product "${product.name}"`,
              409,
            );
          }
          throw new AppError('INVALID_QUANTITY', 'Quantity must be a positive integer');
        }

        return {
          productId: product.id,
          productName: product.name,
          productCategory: product.category,
          quantity: item.quantity,
          unitPriceMinor,
          allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
        };
      });

      let coupon: CouponInput | null = null;
      let couponId: string | null = null;
      if (input.couponCode) {
        const found = customer.coupons.find(
          (c) => c.code.toUpperCase() === input.couponCode!.toUpperCase(),
        );
        if (!found) {
          throw new AppError(
            'COUPON_NOT_FOUND',
            'Coupon code is not valid for this customer',
          );
        }
        if (found.expired || found.consumedAt) {
          throw new AppError('COUPON_INELIGIBLE', 'Coupon is expired or already used');
        }
        coupon = {
          code: found.code,
          discountPercentage: found.discountPercentage,
          category: found.category,
        };
        couponId = found.id;
      }

      let pricing;
      try {
        pricing = calculateOrderPricing({
          lines: lineInputs,
          vatRateBps: vatRateBpsForCountry(customer.deliveryCountry),
          coupon,
        });
      } catch (error) {
        if (error instanceof Error && error.message === 'COUPON_NO_ELIGIBLE_LINES') {
          throw new AppError(
            'COUPON_NO_ELIGIBLE_LINES',
            'Coupon does not apply to any items in the order',
          );
        }
        throw error;
      }

      for (const line of lineInputs) {
        const ok = await this.catalogRepo.decrementStock(
          tx,
          line.productId,
          line.quantity,
          !line.allowSellingWhenOutOfStock,
        );
        if (!ok) {
          throw new AppError(
            'INSUFFICIENT_STOCK',
            `Insufficient stock for product ${line.productId}`,
            409,
          );
        }
      }

      const now = new Date();
      const expiresAt = new Date(
        now.getTime() + env.PAYMENT_EXPIRY_MINUTES * 60_000,
      );
      const orderId = createId('ord');

      await this.ordersRepo.insertOrder(
        tx,
        {
          id: orderId,
          customerId: customer.id,
          customerEmail: customer.email,
          customerName: customer.name,
          deliveryCountry: customer.deliveryCountry,
          currency: customer.orderCurrency,
          status: 'awaiting_payment',
          paymentStatus: 'pending',
          vatRateBps: pricing.vatRateBps,
          itemsNetMinor: pricing.itemsNetMinor,
          discountTotalMinor: pricing.discountTotalMinor,
          netAfterDiscountMinor: pricing.netAfterDiscountMinor,
          taxTotalMinor: pricing.taxTotalMinor,
          payableMinor: pricing.payableMinor,
          couponCode: pricing.couponCode,
          couponPercent: pricing.couponPercent,
          couponId,
          expiresAt,
          createdAt: now,
          updatedAt: now,
        },
        pricing.lines.map((line) => ({
          id: createId('oi'),
          orderId,
          productId: line.productId,
          productName: line.productName,
          productCategory: line.productCategory,
          quantity: line.quantity,
          unitPriceMinor: line.unitPriceMinor,
          lineNetMinor: line.lineNetMinor,
          lineDiscountMinor: line.lineDiscountMinor,
          discountedNetMinor: line.discountedNetMinor,
          lineVatMinor: line.lineVatMinor,
          lineGrossMinor: line.lineGrossMinor,
          createdAt: now,
        })),
      );

      await this.jobsRepo.enqueue(tx, {
        type: 'expire_order',
        payload: { orderId },
        runAt: expiresAt,
        dedupeKey: `expire_order:${orderId}`,
      });

      return orderId;
    });

    return this.getById(created);
  }

  async list() {
    const rows = await this.ordersRepo.list();
    return rows.map((r) => mapOrder(r.order, r.items, r.attempts, r.refunds));
  }

  async getById(id: string) {
    const row = await this.ordersRepo.findById(id);
    if (!row) throw new NotFoundError(`Order ${id} not found`, 'ORDER_NOT_FOUND');
    return mapOrder(row.order, row.items, row.attempts, row.refunds);
  }
}
