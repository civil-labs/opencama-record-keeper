// The valuation dropdown at the top of the parcel pane and the improvement
// page (docs/valuation-selector/spec.md). It decides which valuation's values
// are shown, and nothing else. The choice is in the URL, so a link shares it.
import * as stylex from '@stylexjs/stylex'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useRouteContext, useSearch } from '@tanstack/react-router'
import { valuationsQuery } from '../api/lookups.ts'
import { ErrorAlert } from '../components/ErrorAlert.tsx'
import { spacing } from '../theme/tokens.stylex.ts'
import { chooseValuation, type ValuationChoice } from '../valuation.ts'

const styles = stylex.create({
  // Separates the selector from the details below it.
  selector: {
    marginBottom: spacing.medium,
  },
})

/** Option values that aren't valuation IDs. */
const LATEST = 'latest'
const NONE = ''

/**
 * The valuations, and the one values are read under. `valuationId` is
 * undefined while they load, if they failed, or if none applies.
 */
export function useValuation() {
  const { transport } = useRouteContext({ from: '/app' })
  const { valuationId: param } = useSearch({ from: '/app' })
  const valuations = useQuery(valuationsQuery(transport))
  const choice =
    valuations.data &&
    chooseValuation(param, valuations.data.valuations, valuations.dataUpdatedAt)
  return { valuations, param, choice, valuationId: choice?.selectedId }
}

export function ValuationSelect() {
  const { valuations, param, choice } = useValuation()
  return (
    <div {...stylex.props(styles.selector)}>
      {choice ? (
        <Choices param={param} choice={choice} />
      ) : valuations.isError ? (
        <ErrorAlert error={valuations.error} />
      ) : (
        <label>
          Valuation{' '}
          <select disabled>
            <option>Loading…</option>
          </select>
        </label>
      )}
    </div>
  )
}

function Choices({ param, choice }: { param: string | undefined; choice: ValuationChoice }) {
  const navigate = useNavigate()
  const { options, latest, selectedId, notFound } = choice
  if (options.length === 0) return <p>No valuations</p>
  const value = selectedId === undefined ? NONE : param === undefined ? LATEST : selectedId
  return (
    <>
      <label>
        Valuation{' '}
        <select
          value={value}
          onChange={({ target }) =>
            void navigate({
              to: '.',
              search: { valuationId: target.value === LATEST ? undefined : target.value },
              resetScroll: false,
            })
          }
        >
          {value === NONE && (
            <option value={NONE} disabled>
              Choose a valuation
            </option>
          )}
          {latest && <option value={LATEST}>Latest ({latest.label})</option>}
          {options.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {notFound && (
        <p role="status">This link&apos;s valuation wasn&apos;t found. Choose another to see values.</p>
      )}
    </>
  )
}
