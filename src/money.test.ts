import { describe, expect, test } from 'vitest'
import { showMoney, showTotal } from './money.ts'

describe('showMoney', () => {
  test.each([
    ['125000.0000', '$125,000.00'],
    ['125000', '$125,000.00'],
    ['0.0000', '$0.00'],
    ['0.5', '$0.50'],
    ['999.99', '$999.99'],
    ['1000', '$1,000.00'],
    ['1234567.8900', '$1,234,567.89'],
    ['-1250.0000', '-$1,250.00'],
    // Half a cent rounds away from zero.
    ['1.0049', '$1.00'],
    ['1.0050', '$1.01'],
    ['-1.0050', '-$1.01'],
    ['999.9950', '$1,000.00'],
    // Nothing left after rounding: no sign.
    ['-0.0049', '$0.00'],
    // The largest value the API allows. A number would lose its last digits.
    ['999999999999999.9949', '$999,999,999,999,999.99'],
  ])('%s is %s', (value, shown) => {
    expect(showMoney(value)).toBe(shown)
  })

  test('unset stays unset, and text that is not an amount is unchanged', () => {
    expect(showMoney(undefined)).toBeUndefined()
    expect(showMoney('n/a')).toBe('n/a')
    expect(showMoney('1e5')).toBe('1e5')
  })
})

describe('showTotal', () => {
  test.each([
    ['110000.0000', '84000.0000', '$194,000.00'],
    ['180000.0000', '0.0000', '$180,000.00'],
    // 0.1 + 0.2, and a sum past what a number holds.
    ['0.1000', '0.2000', '$0.30'],
    ['999999999999999.9900', '0.0100', '$1,000,000,000,000,000.00'],
    // Added before rounding: the parts show as $0.00 and $0.00.
    ['0.0040', '0.0040', '$0.01'],
    ['-100.0000', '40.0000', '-$60.00'],
  ])('%s + %s is %s', (a, b, shown) => {
    expect(showTotal(a, b)).toBe(shown)
  })

  test('no total without both parts', () => {
    expect(showTotal('1.0000', undefined)).toBeUndefined()
    expect(showTotal(undefined, '1.0000')).toBeUndefined()
    expect(showTotal('1.0000', 'n/a')).toBeUndefined()
  })
})
