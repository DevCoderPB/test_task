export function assertPurchasableQuantity(input: {
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  quantity: number;
}): void {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new Error('INVALID_QUANTITY');
  }
  if (input.inStock >= input.quantity) return;
  if (input.allowSellingWhenOutOfStock) return;
  throw new Error('INSUFFICIENT_STOCK');
}
