import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatMoney(minor: number, currency: 'GBP' | 'EUR') {
  return new Intl.NumberFormat(currency === 'GBP' ? 'en-GB' : 'en-IE', {
    style: 'currency',
    currency,
  }).format(minor / 100)
}
