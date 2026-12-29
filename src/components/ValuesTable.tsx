// A parcel's land and improvement values under one valuation, with totals
// (docs/valuation-selector/spec.md, Parcel pane).
import type { ParcelDetails, ParcelImprovementsSummary } from '@civil-labs/civil-os-api'
import { showMoney, showTotal } from '../money.ts'

const EMPTY = '—'

export function ValuesTable({
  details,
  summary,
  loading,
}: {
  details: ParcelDetails
  summary: ParcelImprovementsSummary | undefined
  /** Another valuation's values are being read, so these aren't shown. */
  loading: boolean
}) {
  const { marketLandValue, assessedLandValue } = details
  const market = summary?.totalMarketImprovementValue
  const assessed = summary?.totalAssessedImprovementValue
  const rows = [
    { label: 'Land', cells: [showMoney(marketLandValue), showMoney(assessedLandValue)] },
    { label: 'Improvements', cells: [showMoney(market), showMoney(assessed)] },
    {
      label: 'Total',
      cells: [showTotal(marketLandValue, market), showTotal(assessedLandValue, assessed)],
    },
  ]
  return (
    <table>
      <thead>
        <tr>
          <td />
          <th scope="col">Market</th>
          <th scope="col">Assessed</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, cells: [marketCell, assessedCell] }) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{loading ? 'Loading…' : marketCell || EMPTY}</td>
            <td>{loading ? 'Loading…' : assessedCell || EMPTY}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
