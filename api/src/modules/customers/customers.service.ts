import { NotFoundError } from '../../shared/errors.js';
import { CustomersRepository } from './customers.repository.js';

export class CustomersService {
  constructor(private readonly repo: CustomersRepository) {}

  async findByEmail(email: string) {
    const normalized = email.trim().toLowerCase();
    const customer = await this.repo.findByEmailWithCoupons(normalized);
    if (!customer) {
      throw new NotFoundError(
        `Customer with email "${normalized}" was not found`,
        'CUSTOMER_NOT_FOUND',
      );
    }
    return {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      deliveryCountry: customer.deliveryCountry,
      orderCurrency: customer.orderCurrency,
      completedOrdersCount: customer.completedOrdersCount,
      abandonedOrdersCount: customer.abandonedOrdersCount,
      discountCoupons: customer.coupons.map((c) => ({
        id: c.id,
        code: c.code,
        expired: c.expired || c.consumedAt !== null,
        discountPercentage: c.discountPercentage,
        category: c.category,
        consumed: c.consumedAt !== null,
      })),
    };
  }
}
