export type OrderAction =
  | 'simulate_payment_success'
  | 'simulate_payment_failure'
  | 'request_refund';

export function availableActions(params: {
  status: string;
  paymentStatus: string;
  expiresAt: Date;
  now?: Date;
}): OrderAction[] {
  const now = params.now ?? new Date();
  const expired = now.getTime() >= params.expiresAt.getTime();

  if (
    params.status === 'awaiting_payment' &&
    params.paymentStatus === 'pending' &&
    !expired
  ) {
    return ['simulate_payment_success', 'simulate_payment_failure'];
  }

  if (params.status === 'paid' && params.paymentStatus === 'paid') {
    return ['request_refund'];
  }

  return [];
}
