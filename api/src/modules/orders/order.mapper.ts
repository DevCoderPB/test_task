import { availableActions } from '../../domain/order-actions.js';

type OrderRow = {
  id: string;
  customerId: string;
  customerEmail: string;
  customerName: string;
  deliveryCountry: 'GB' | 'IE';
  currency: 'GBP' | 'EUR';
  status: 'awaiting_payment' | 'paid' | 'cancelled' | 'refunded';
  paymentStatus: 'pending' | 'paid' | 'expired' | 'refunded';
  vatRateBps: number;
  itemsNetMinor: number;
  discountTotalMinor: number;
  netAfterDiscountMinor: number;
  taxTotalMinor: number;
  payableMinor: number;
  couponCode: string | null;
  couponPercent: number | null;
  expiresAt: Date;
  paidAt: Date | null;
  cancelledAt: Date | null;
  refundedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type ItemRow = {
  id: string;
  productId: string;
  productName: string;
  productCategory: 'furniture' | 'electronics' | null;
  quantity: number;
  unitPriceMinor: number;
  lineNetMinor: number;
  lineDiscountMinor: number;
  discountedNetMinor: number;
  lineVatMinor: number;
  lineGrossMinor: number;
};

type AttemptRow = { id: string; outcome: 'success' | 'failure'; createdAt: Date };
type RefundRow = {
  id: string;
  amountMinor: number;
  status: 'completed';
  createdAt: Date;
};

export function mapOrder(
  order: OrderRow,
  items: ItemRow[],
  paymentAttempts: AttemptRow[] = [],
  refunds: RefundRow[] = [],
) {
  return {
    id: order.id,
    customerId: order.customerId,
    customerEmail: order.customerEmail,
    customerName: order.customerName,
    deliveryCountry: order.deliveryCountry,
    currency: order.currency,
    status: order.status,
    paymentStatus: order.paymentStatus,
    vatRateBps: order.vatRateBps,
    itemsNetMinor: order.itemsNetMinor,
    discountTotalMinor: order.discountTotalMinor,
    netAfterDiscountMinor: order.netAfterDiscountMinor,
    taxTotalMinor: order.taxTotalMinor,
    payableMinor: order.payableMinor,
    couponCode: order.couponCode,
    couponPercent: order.couponPercent,
    expiresAt: order.expiresAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    refundedAt: order.refundedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productCategory: item.productCategory,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      lineNetMinor: item.lineNetMinor,
      lineDiscountMinor: item.lineDiscountMinor,
      discountedNetMinor: item.discountedNetMinor,
      lineVatMinor: item.lineVatMinor,
      lineGrossMinor: item.lineGrossMinor,
    })),
    paymentAttempts: paymentAttempts.map((a) => ({
      id: a.id,
      outcome: a.outcome,
      createdAt: a.createdAt.toISOString(),
    })),
    refunds: refunds.map((r) => ({
      id: r.id,
      amountMinor: r.amountMinor,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    })),
    availableActions: availableActions({
      status: order.status,
      paymentStatus: order.paymentStatus,
      expiresAt: order.expiresAt,
    }),
  };
}
