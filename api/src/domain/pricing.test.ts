import { describe, expect, it } from 'vitest';
import { percentOfMinor, vatFromNetMinor } from './money.js';
import { calculateOrderPricing, isLineCouponEligible } from './pricing.js';
import { assertPurchasableQuantity } from './stock.js';
import { availableActions } from './order-actions.js';

describe('money and pricing', () => {
  it('calculates VAT and percentages with integer math', () => {
    expect(percentOfMinor(32900, 10)).toBe(3290);
    expect(vatFromNetMinor(29610, 2000)).toBe(5922);
  });

  it('applies category coupons only to matching lines', () => {
    const pricing = calculateOrderPricing({
      vatRateBps: 2000,
      coupon: {
        code: 'FURN15',
        discountPercentage: 15,
        category: 'furniture',
      },
      lines: [
        {
          productId: '1',
          productName: 'Chair',
          productCategory: 'furniture',
          quantity: 1,
          unitPriceMinor: 10000,
        },
        {
          productId: '2',
          productName: 'Phone',
          productCategory: 'electronics',
          quantity: 1,
          unitPriceMinor: 20000,
        },
      ],
    });
    expect(pricing.discountTotalMinor).toBe(1500);
    expect(pricing.lines[1].lineDiscountMinor).toBe(0);
  });

  it('rejects coupons with no eligible lines', () => {
    expect(() =>
      calculateOrderPricing({
        vatRateBps: 2300,
        coupon: {
          code: 'ELEC',
          discountPercentage: 5,
          category: 'electronics',
        },
        lines: [
          {
            productId: '1',
            productName: 'Misc',
            productCategory: null,
            quantity: 1,
            unitPriceMinor: 1000,
          },
        ],
      }),
    ).toThrow('COUPON_NO_ELIGIBLE_LINES');
  });

  it('validates stock and oversell', () => {
    expect(() =>
      assertPurchasableQuantity({
        inStock: 0,
        allowSellingWhenOutOfStock: false,
        quantity: 1,
      }),
    ).toThrow('INSUFFICIENT_STOCK');
    expect(() =>
      assertPurchasableQuantity({
        inStock: 0,
        allowSellingWhenOutOfStock: true,
        quantity: 2,
      }),
    ).not.toThrow();
  });

  it('exposes payment and refund actions by state', () => {
    expect(
      availableActions({
        status: 'awaiting_payment',
        paymentStatus: 'pending',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).toContain('simulate_payment_success');
    expect(
      availableActions({
        status: 'paid',
        paymentStatus: 'paid',
        expiresAt: new Date(),
      }),
    ).toEqual(['request_refund']);
  });

  it('checks coupon eligibility helper', () => {
    expect(isLineCouponEligible('furniture', null)).toBe(true);
    expect(isLineCouponEligible('electronics', 'furniture')).toBe(false);
  });
});
