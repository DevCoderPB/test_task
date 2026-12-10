import { describe, expect, it } from 'vitest'
import { formatMoney } from './utils'

describe('formatMoney', () => {
  it('formats minor units', () => {
    expect(formatMoney(1050, 'GBP')).toContain('10.50')
    expect(formatMoney(1050, 'EUR')).toContain('10.50')
  })
})
