// Which valuation's values are shown (docs/valuation-selector/spec.md, Which
// valuation is read). The choice is in the URL, as `valuationId`; without it,
// the latest valuation dated now or earlier applies.
import type { GetValuationsResponse, Valuation } from '@civil-labs/civil-os-api'
import type { Transport } from '@connectrpc/connect'
import type { QueryClient } from '@tanstack/react-query'
import { valuationsQuery } from './api/lookups.ts'

export interface ValuationOption {
  id: string
  /** Its date in UTC, with its ID if another has the same date. */
  label: string
}

export interface ValuationChoice {
  /** Newest first, then by ID. Any with no date come last. */
  options: ValuationOption[]
  /** The one that applies when the URL names none. */
  latest: ValuationOption | undefined
  /** The one values are read under. */
  selectedId: string | undefined
  /** The URL names a valuation that isn't in the list. */
  notFound: boolean
}

function millis({ valuationTimestamp: time }: Valuation): number | undefined {
  return time && Number(time.seconds) * 1000 + time.nanos / 1e6
}

/**
 * Applies the URL's `param` to the list, as of `now` in milliseconds. An ID
 * that isn't in the list selects nothing: showing other values under a link
 * that asked for these would mislead.
 */
export function chooseValuation(
  param: string | undefined,
  valuations: Record<string, Valuation>,
  now: number,
): ValuationChoice {
  const sorted = Object.entries(valuations)
    .map(([id, valuation]) => ({ id, time: millis(valuation) }))
    .sort((a, b) => (b.time ?? -Infinity) - (a.time ?? -Infinity) || (a.id < b.id ? -1 : 1))
    .map(({ id, time }) => ({
      id,
      time,
      date: time === undefined ? undefined : new Date(time).toISOString().slice(0, 10),
    }))
  const options = sorted.map(({ id, date }) => {
    if (date === undefined) return { id, label: id }
    const repeated = sorted.filter((other) => other.date === date).length > 1
    return { id, label: repeated ? `${date}, ${id}` : date }
  })
  const latest = options[sorted.findIndex(({ time }) => time !== undefined && time <= now)]
  if (param === undefined) {
    return { options, latest, selectedId: latest?.id, notFound: false }
  }
  const named = options.find(({ id }) => id === param.toLowerCase())
  return { options, latest, selectedId: named?.id, notFound: named === undefined }
}

/**
 * The valuation to read under, for loaders and other code outside React.
 * Undefined while the list isn't loaded. "Now" is when it was loaded, as it is
 * for the page, so the two agree.
 */
export function currentValuationId(
  queryClient: QueryClient,
  transport: Transport,
  param: string | undefined,
): string | undefined {
  const state = queryClient.getQueryState<GetValuationsResponse>(
    valuationsQuery(transport).queryKey,
  )
  if (!state?.data) return undefined
  return chooseValuation(param, state.data.valuations, state.dataUpdatedAt).selectedId
}
