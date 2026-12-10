export type Product = {
  id: string
  name: string
  shortDescription: string
  inStock: number
  allowSellingWhenOutOfStock: boolean
  category: 'furniture' | 'electronics' | null
  priceList: { gbpMinor?: number; eurMinor?: number }
}

export type Customer = {
  id: string
  name: string
  email: string
  deliveryCountry: 'GB' | 'IE'
  orderCurrency: 'GBP' | 'EUR'
  discountCoupons: Array<{
    id: string
    code: string
    expired: boolean
    discountPercentage: number
    category: 'furniture' | 'electronics' | null
    consumed: boolean
  }>
}

export type Order = {
  id: string
  customerEmail: string
  customerName: string
  deliveryCountry: 'GB' | 'IE'
  currency: 'GBP' | 'EUR'
  status: 'awaiting_payment' | 'paid' | 'cancelled' | 'refunded'
  paymentStatus: 'pending' | 'paid' | 'expired' | 'refunded'
  vatRateBps: number
  itemsNetMinor: number
  discountTotalMinor: number
  taxTotalMinor: number
  payableMinor: number
  couponCode: string | null
  couponPercent: number | null
  expiresAt: string
  createdAt: string
  items: Array<{
    id: string
    productName: string
    quantity: number
    unitPriceMinor: number
    lineDiscountMinor: number
    lineVatMinor: number
    lineGrossMinor: number
    lineNetMinor: number
  }>
  paymentAttempts?: Array<{
    id: string
    outcome: 'success' | 'failure'
    createdAt: string
  }>
  availableActions: Array<
    'simulate_payment_success' | 'simulate_payment_failure' | 'request_refund'
  >
}

export class ApiError extends Error {
  statusCode: number
  code: string
  constructor(statusCode: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
  }
}

async function desk<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  if (!response.ok) {
    let payload: { code?: string; message?: string } = {}
    try {
      payload = await response.json()
    } catch {
      // ignore
    }
    throw new ApiError(
      response.status,
      payload.code ?? 'HTTP_ERROR',
      payload.message ?? `Request failed with ${response.status}`,
    )
  }
  return response.json() as Promise<T>
}

export const api = {
  getProducts: () => desk<Product[]>('/api/catalog'),
  getCustomerByEmail: (email: string) =>
    desk<Customer>(`/api/shoppers?email=${encodeURIComponent(email)}`),
  getOrders: () => desk<Order[]>('/api/desk/orders'),
  getOrder: (id: string) => desk<Order>(`/api/desk/orders/${id}`),
  createOrder: (body: {
    email: string
    items: Array<{ productId: string; quantity: number }>
    couponCode?: string
  }) =>
    desk<Order>('/api/desk/orders', {
      method: 'POST',
      body: JSON.stringify({
        shopperEmail: body.email,
        lines: body.items.map((item) => ({
          skuId: item.productId,
          qty: item.quantity,
        })),
        promoCode: body.couponCode,
      }),
    }),
  simulatePayment: (orderId: string, outcome: 'success' | 'failure') =>
    desk<Order>(`/api/desk/orders/${orderId}/settle`, {
      method: 'POST',
      body: JSON.stringify({ result: outcome === 'success' ? 'ok' : 'fail' }),
    }),
  refundOrder: (orderId: string) =>
    desk<Order>(`/api/desk/orders/${orderId}/credit`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
}
