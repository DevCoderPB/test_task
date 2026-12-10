import { percentOfMinor, vatFromNetMinor } from './money.js';

export type ProductCategory = 'furniture' | 'electronics';

export type PricedLineInput = {
  productId: string;
  productName: string;
  productCategory: ProductCategory | null;
  quantity: number;
  unitPriceMinor: number;
};

export type CouponInput = {
  code: string;
  discountPercentage: number;
  category: ProductCategory | null;
};

export type PricedLine = PricedLineInput & {
  lineNetMinor: number;
  lineDiscountMinor: number;
  discountedNetMinor: number;
  lineVatMinor: number;
  lineGrossMinor: number;
  couponApplied: boolean;
};

export type OrderPricing = {
  lines: PricedLine[];
  itemsNetMinor: number;
  discountTotalMinor: number;
  netAfterDiscountMinor: number;
  taxTotalMinor: number;
  payableMinor: number;
  vatRateBps: number;
  couponCode: string | null;
  couponPercent: number | null;
};

export function getUnitPriceMinor(
  currency: 'GBP' | 'EUR',
  gbpMinor: number | null,
  eurMinor: number | null,
): number | null {
  return currency === 'GBP' ? gbpMinor : eurMinor;
}

export function isLineCouponEligible(
  lineCategory: ProductCategory | null,
  couponCategory: ProductCategory | null,
): boolean {
  if (couponCategory === null) return true;
  return lineCategory === couponCategory;
}

export function calculateOrderPricing(params: {
  lines: PricedLineInput[];
  vatRateBps: number;
  coupon?: CouponInput | null;
}): OrderPricing {
  const { lines, vatRateBps, coupon = null } = params;

  if (coupon) {
    const eligible = lines.some(
      (line) =>
        isLineCouponEligible(line.productCategory, coupon.category) &&
        line.unitPriceMinor * line.quantity > 0,
    );
    if (!eligible) throw new Error('COUPON_NO_ELIGIBLE_LINES');
  }

  const pricedLines = lines.map((line) => {
    const lineNetMinor = line.unitPriceMinor * line.quantity;
    const eligible =
      !!coupon && isLineCouponEligible(line.productCategory, coupon.category);
    const lineDiscountMinor = eligible
      ? percentOfMinor(lineNetMinor, coupon!.discountPercentage)
      : 0;
    const discountedNetMinor = lineNetMinor - lineDiscountMinor;
    const lineVatMinor = vatFromNetMinor(discountedNetMinor, vatRateBps);
    return {
      ...line,
      lineNetMinor,
      lineDiscountMinor,
      discountedNetMinor,
      lineVatMinor,
      lineGrossMinor: discountedNetMinor + lineVatMinor,
      couponApplied: eligible,
    };
  });

  return {
    lines: pricedLines,
    itemsNetMinor: pricedLines.reduce((s, l) => s + l.lineNetMinor, 0),
    discountTotalMinor: pricedLines.reduce((s, l) => s + l.lineDiscountMinor, 0),
    netAfterDiscountMinor: pricedLines.reduce(
      (s, l) => s + l.discountedNetMinor,
      0,
    ),
    taxTotalMinor: pricedLines.reduce((s, l) => s + l.lineVatMinor, 0),
    payableMinor: pricedLines.reduce((s, l) => s + l.lineGrossMinor, 0),
    vatRateBps,
    couponCode: coupon?.code ?? null,
    couponPercent: coupon?.discountPercentage ?? null,
  };
}
