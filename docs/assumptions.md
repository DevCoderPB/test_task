# Rivermark — product calls we had to make

The brief leaves several rules underspecified. Rivermark uses these:

**Tax**  
Standard VAT only: **20% GB**, **23% IE**, applied after line discounts.

**Customer snapshot**  
`deliveryCountry` and `orderCurrency` are copied from the customer at create time and frozen on the order.

**Coupons**  
At most one code per order. `category = null` means every line; otherwise only matching product categories. The code is checked at create, stored on the order, and **consumed only when payment succeeds**.

**Inventory**  
Units are reserved when the unpaid order is created. They return on **expiry**. They do **not** return on refund (treated as completed sale that was reversed financially).

**Oversell flag**  
If `allowSellingWhenOutOfStock` is true, stock may go negative.

**Failed card simulation**  
Records a `payment_attempts` row with `failure` but leaves the order payable until success or expiry.

## Limits of this build

- Worker lag ≈ poll interval (2s by default)
- Payments and email are fake
- No login / roles
- Recurring sweep uses a deduped job row that self-reschedules; the tick also sweeps directly as a safety net
- UI is an ops desk, not a marketing storefront
