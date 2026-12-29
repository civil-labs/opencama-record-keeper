// Amounts of money (docs/valuation-selector/spec.md, Money). Civil OS sends
// decimal strings with up to 15 digits before the point and 4 after, more than
// a JavaScript number holds, so they're added and rounded as whole
// ten-thousandths of a dollar.

const DECIMAL = /^([+-]?)(\d+)(?:\.(\d{1,4}))?$/

/** Ten-thousandths in a cent. */
const PER_CENT = 100n

/** An amount in ten-thousandths of a dollar, or undefined if it isn't one. */
export function parseMoney(value: string | undefined): bigint | undefined {
  const match = value === undefined ? null : DECIMAL.exec(value)
  if (!match) return undefined
  const [, sign, whole = '', fraction = ''] = match
  const units = BigInt(whole + fraction.padEnd(4, '0'))
  return sign === '-' ? -units : units
}

/** US dollars and cents, rounded half away from zero: `-$1,250.00`. */
export function formatMoney(units: bigint): string {
  const magnitude = units < 0n ? -units : units
  const cents = (magnitude + PER_CENT / 2n) / PER_CENT
  const digits = cents.toString().padStart(3, '0')
  const dollars = digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ',')
  // An amount that rounds to zero has no sign.
  const sign = units < 0n && cents > 0n ? '-' : ''
  return `${sign}$${dollars}.${digits.slice(-2)}`
}

/** An amount as Civil OS sent it, formatted. Text that isn't one is unchanged. */
export function showMoney(value: string | undefined): string | undefined {
  const units = parseMoney(value)
  return units === undefined ? value : formatMoney(units)
}

/**
 * The formatted sum, added before rounding. Undefined if either part is unset:
 * a partial sum would look like a real total.
 */
export function showTotal(a: string | undefined, b: string | undefined): string | undefined {
  const [x, y] = [parseMoney(a), parseMoney(b)]
  return x === undefined || y === undefined ? undefined : formatMoney(x + y)
}
