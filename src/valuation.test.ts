import type { Valuation } from '@civil-labs/civil-os-api'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { chooseValuation } from './valuation.ts'

const id = (n: number) => `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ms = (date: string) => Date.parse(date)

function list(dates: Record<number, string | undefined>): Record<string, Valuation> {
  return Object.fromEntries(
    Object.entries(dates).map(([n, date]) => [
      id(Number(n)),
      {
        id: id(Number(n)),
        valuationTimestamp: date && { seconds: BigInt(ms(date) / 1000), nanos: 0 },
      } as Valuation,
    ]),
  )
}

const three = list({ 1: '2025-01-01T00:00Z', 2: '2023-01-01T00:00Z', 3: '2027-01-01T00:00Z' })
const now = ms('2026-06-01T00:00Z')

// The browser's zone must not move a date to the day before.
beforeAll(() => {
  vi.stubEnv('TZ', 'America/Los_Angeles')
})
afterAll(() => {
  vi.unstubAllEnvs()
})

describe('chooseValuation', () => {
  test('newest first, dated in UTC', () => {
    expect(new Date(ms('2025-01-01T00:00Z')).getDate()).toBe(31) // the zone applies
    expect(chooseValuation(undefined, three, now).options).toEqual([
      { id: id(3), label: '2027-01-01' },
      { id: id(1), label: '2025-01-01' },
      { id: id(2), label: '2023-01-01' },
    ])
  })

  test('with none named: the latest dated now or earlier', () => {
    expect(chooseValuation(undefined, three, now)).toMatchObject({
      latest: { id: id(1), label: '2025-01-01' },
      selectedId: id(1),
      notFound: false,
    })
  })

  test('one dated exactly now counts, and a millisecond later does not', () => {
    const at = ms('2027-01-01T00:00Z')
    expect(chooseValuation(undefined, three, at).selectedId).toBe(id(3))
    expect(chooseValuation(undefined, three, at - 1).selectedId).toBe(id(1))
  })

  test('a named one, in any case, including a future one', () => {
    expect(chooseValuation(id(2), three, now)).toMatchObject({ selectedId: id(2), notFound: false })
    expect(chooseValuation(id(3), three, now).selectedId).toBe(id(3))
    const lettered = { 'abcdef00-0000-4000-8000-000000000001': {} as Valuation }
    expect(chooseValuation('ABCDEF00-0000-4000-8000-000000000001', lettered, now).notFound).toBe(false)
  })

  test.each([id(9), 'not-a-uuid', ''])('%j, not in the list, selects nothing', (param) => {
    const choice = chooseValuation(param, three, now)
    expect(choice.selectedId).toBeUndefined()
    expect(choice.notFound).toBe(true)
    expect(choice.latest?.id).toBe(id(1))
  })

  test('all in the future: no latest, and nothing selected', () => {
    expect(chooseValuation(undefined, three, ms('2020-01-01T00:00Z'))).toMatchObject({
      latest: undefined,
      selectedId: undefined,
      notFound: false,
    })
  })

  test('none at all', () => {
    expect(chooseValuation(undefined, {}, now)).toEqual({
      options: [],
      latest: undefined,
      selectedId: undefined,
      notFound: false,
    })
  })

  test('a repeated date shows the IDs, and the first by ID is the latest', () => {
    const tied = list({ 2: '2025-01-01T00:00Z', 1: '2025-01-01T00:00Z', 3: '2024-01-01T00:00Z' })
    const choice = chooseValuation(undefined, tied, now)
    expect(choice.options.map((o) => o.label)).toEqual([
      `2025-01-01, ${id(1)}`,
      `2025-01-01, ${id(2)}`,
      '2024-01-01',
    ])
    expect(choice.selectedId).toBe(id(1))
  })

  test('one with no date shows its ID, comes last, and is never the latest', () => {
    const undated = list({ 1: undefined, 2: '2023-01-01T00:00Z' })
    expect(chooseValuation(undefined, undated, now)).toMatchObject({
      options: [{ id: id(2) }, { id: id(1), label: id(1) }],
      selectedId: id(2),
    })
    expect(chooseValuation(undefined, list({ 1: undefined }), now).selectedId).toBeUndefined()
    expect(chooseValuation(id(1), undated, now).selectedId).toBe(id(1))
  })
})
