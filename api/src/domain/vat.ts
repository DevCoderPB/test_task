export type DeliveryCountry = 'GB' | 'IE';

export const STANDARD_VAT_BPS: Record<DeliveryCountry, number> = {
  GB: 2000,
  IE: 2300,
};

export function vatRateBpsForCountry(country: DeliveryCountry): number {
  return STANDARD_VAT_BPS[country];
}
