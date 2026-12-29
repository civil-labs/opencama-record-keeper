import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { fakeCivilOs, IDS } from '../test/fixtures.ts'
import { formatBathrooms } from './ParcelPane.tsx'
import { renderApp } from '../test/appRouter.tsx'

// The map needs WebGL, which jsdom doesn't have; these tests are about the pane.
vi.mock('../map/ParcelMap.tsx', () => ({ ParcelMap: () => null }))

afterEach(cleanup)

const pane = () => within(screen.getByRole('region', { name: 'Parcel details' }))

describe('parcel pane', () => {
  test('shows the parcel, with every reference a link', async () => {
    const { transport } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    expect(
      await pane().findByRole('heading', { name: 'Parcel: 2 Fixture Way, Testville ZZ000' }),
    ).toBeDefined()
    const href = (name: string) => pane().getByRole('link', { name }).getAttribute('href')
    expect(href('2 Fixture Way, Testville ZZ000')).toBe(`/addresses/${IDS.address}`)
    expect(href(IDS.partyA)).toBe(`/parties/${IDS.partyA}`)
    expect(href(IDS.partyB)).toBe(`/parties/${IDS.partyB}`)
    expect(href('Single family')).toBe(`/land-uses/${IDS.landUse}`)
    expect(href('Fixture Residential')).toBe(`/zoning/${IDS.zoning}`)
    // Feature IDs are plain text. Improvement IDs ("Improvements" and
    // "Primary improvement") link to their pages.
    expect(pane().getByText('1002')).toBeDefined()
    const improvementLinks = pane().getAllByRole('link', { name: IDS.improvement })
    expect(improvementLinks.map((link) => link.getAttribute('href'))).toEqual([
      `/improvements/${IDS.improvement}`,
      `/improvements/${IDS.improvement}`,
    ])
  })

  test('names the primary condition from the conditions lookup', async () => {
    const { transport } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    expect(await pane().findByText('Average')).toBeDefined()
    expect(pane().queryByText(IDS.improvementCondition)).toBeNull()
  })

  test('a failed conditions lookup shows the condition ID, and the pane still renders', async () => {
    const { transport } = fakeCivilOs({ failImprovementLookups: true })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    expect(await pane().findByText(IDS.improvementCondition)).toBeDefined()
    expect(pane().getByRole('heading', { name: 'Parcel: 2 Fixture Way, Testville ZZ000' })).toBeDefined()
    expect(pane().queryByRole('alert')).toBeNull()
  })

  test('shows bathrooms as full and half counts', async () => {
    const { transport } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    expect(await pane().findByText('2 full, 1 half')).toBeDefined()
    expect(pane().queryByText('Total bathrooms')).toBeNull()
  })

  test('formatBathrooms', () => {
    expect(formatBathrooms(2, 1)).toBe('2 full, 1 half')
    expect(formatBathrooms(3, 0)).toBe('3 full')
    expect(formatBathrooms(0, 1)).toBe('1 half')
    expect(formatBathrooms(0, 0)).toBeUndefined()
  })

  test('a parcel ID not in the response: "No parcel with this ID."', async () => {
    const { transport } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.missing}`, transport)
    expect(await pane().findByText('No parcel with this ID.')).toBeDefined()
  })

  test('a parcel with no geometry says so', async () => {
    const { transport } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcelNoGeometry}`, transport)
    expect(await pane().findByText('This parcel has no map geometry.')).toBeDefined()
  })

  test('the loader starts the parcel and its extent together', async () => {
    const { transport, calls } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    await pane().findByRole('heading', { name: /^Parcel:/ })
    const methods = calls.map((c) => c.method)
    expect(methods).toContain('getParcelsWithImprovementSummaryByParcelId')
    expect(methods).toContain('getParcelExtentsWGS84ByParcelId')
    expect(methods.filter((m) => m === 'getParcelsWithImprovementSummaryByParcelId')).toHaveLength(1)
  })
})

describe('transfers on the pane', () => {
  test('lists 25 at a time, and "More" fetches the next page', async () => {
    const { transport, calls } = fakeCivilOs({ transfers: 30 })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    const rows = async () =>
      (await pane().findAllByRole('link', { name: /^90000000-/ })).length
    expect(await rows()).toBe(25)
    expect(pane().getByText('2023-11-14T22:13:20.000Z')).toBeDefined()
    fireEvent.click(pane().getByRole('button', { name: 'More' }))
    await waitFor(async () => expect(await rows()).toBe(30))
    expect(pane().queryByRole('button', { name: 'More' })).toBeNull()
    const requests = calls.filter((c) => c.method === 'getTransfersByParcelId')
    expect(requests.map((c) => (c.input as { after?: string }).after)).toEqual([undefined, '25'])
  })

  test('a failed "More" keeps the loaded rows and shows its error', async () => {
    const { transport } = fakeCivilOs({ transfers: 30, failNextTransfersPage: true })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    expect(await pane().findAllByRole('link', { name: /^90000000-/ })).toHaveLength(25)
    fireEvent.click(pane().getByRole('button', { name: 'More' }))
    expect((await pane().findByRole('alert')).textContent).toBe('Unavailable: reader down')
    expect(pane().getAllByRole('link', { name: /^90000000-/ })).toHaveLength(25)
  })

  test('no transfers: "None."', async () => {
    const { transport } = fakeCivilOs({ transfers: 0 })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    expect(await pane().findByText('None.')).toBeDefined()
  })
})

const cells = () =>
  within(pane().getByRole('heading', { name: 'Values' }).closest('section') as HTMLElement)
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent))
const values = (land: string[], improvements: string[], total: string[]) => [
  ['', 'Market', 'Assessed'],
  ['Land', ...land],
  ['Improvements', ...improvements],
  ['Total', ...total],
]
const LATEST_VALUES = values(
  ['$110,000.00', '$99,000.00'],
  ['$84,000.00', '$75,600.00'],
  ['$194,000.00', '$174,600.00'],
)
const NO_VALUES = values(['—', '—'], ['—', '—'], ['—', '—'])
const LOADING = ['Loading…', 'Loading…']
const NOTE = /^Improvement values are for the buildings on the parcel at the valuation's date/
const neighborhood = () =>
  pane().getByText('Neighborhood').parentElement?.querySelector('dd')?.textContent
const parcelReads = (calls: { method: string; input: unknown }[]) =>
  calls
    .filter((c) => c.method === 'getParcelsWithImprovementSummaryByParcelId')
    .map((c) => (c.input as { valuationId?: string }).valuationId)

describe('the values', () => {
  test('the latest valuation by default, with totals and the note, in one read', async () => {
    const { transport, calls } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    await pane().findByRole('heading', { name: 'Values' })
    expect(cells()).toEqual(LATEST_VALUES)
    expect(pane().getByText(NOTE)).toBeDefined()
    // Right under the selector, before the rest of the parcel.
    expect(pane().getAllByRole('heading').slice(0, 2).map((h) => h.textContent)).toEqual([
      'Values',
      'Parcel: 2 Fixture Way, Testville ZZ000',
    ])
    expect(parcelReads(calls)).toEqual([IDS.valuation])
    // They're no longer among the other fields.
    expect(pane().queryByText(/value/i, { selector: 'dt' })).toBeNull()
  })

  test('the one in the URL, in one read; no total without both parts', async () => {
    const { transport, calls } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcel}?valuationId=${IDS.olderValuation}`, transport)
    await pane().findByRole('heading', { name: 'Values' })
    expect(cells()).toEqual(values(['$100,000.00', '$90,000.00'], ['—', '—'], ['—', '—']))
    expect(parcelReads(calls)).toEqual([IDS.olderValuation])
  })

  test('improvements worth zero still have a total', async () => {
    const { transport } = fakeCivilOs()
    await renderApp(`/parcels/${IDS.parcel}?valuationId=${IDS.futureValuation}`, transport)
    await pane().findByRole('heading', { name: 'Values' })
    expect(cells()).toEqual(
      values(['$120,000.00', '$108,000.00'], ['$0.00', '$0.00'], ['$120,000.00', '$108,000.00']),
    )
  })

  test('choosing another: only the values load, and switching back is immediate', async () => {
    const { transport, calls } = fakeCivilOs({ transfers: 1, parcelDelayMs: 50 })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    await pane().findByRole('link', { name: 'North Fixture' })
    await pane().findAllByRole('link', { name: /^90000000-/ })
    const select = () => pane().getByRole<HTMLSelectElement>('combobox', { name: 'Valuation' })

    fireEvent.change(select(), { target: { value: IDS.olderValuation } })
    // Never the old values once the selector has the new date.
    await waitFor(() => expect(select().value).toBe(IDS.olderValuation))
    expect(cells()).toEqual(values(LOADING, LOADING, LOADING))
    expect(neighborhood()).toBe('North Fixture')
    await waitFor(() => expect(cells()[1]).toEqual(['Land', '$100,000.00', '$90,000.00']))

    fireEvent.change(select(), { target: { value: 'latest' } })
    await waitFor(() => expect(select().value).toBe('latest'))
    expect(cells()).toEqual(LATEST_VALUES)
    expect(parcelReads(calls)).toEqual([IDS.valuation, IDS.olderValuation])
    expect(calls.filter((c) => c.method === 'getTransfersByParcelId')).toHaveLength(1)
  })

  test('changing the definition leaves the values, and changing both loads both', async () => {
    const { transport } = fakeCivilOs({ parcelDelayMs: 50 })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    await pane().findByRole('link', { name: 'North Fixture' })
    fireEvent.change(pane().getByRole('combobox', { name: 'Neighborhood definition' }), {
      target: { value: IDS.definitionB },
    })
    expect(neighborhood()).toBe('Loading…')
    expect(cells()).toEqual(LATEST_VALUES)
    fireEvent.change(pane().getByRole('combobox', { name: 'Valuation' }), {
      target: { value: IDS.olderValuation },
    })
    await waitFor(() => expect(cells()[1]).toEqual(['Land', ...LOADING]))
    expect(neighborhood()).toBe('Loading…')
    await waitFor(() => expect(cells()[1]).toEqual(['Land', '$100,000.00', '$90,000.00']))
    expect(neighborhood()).toBe('—')
  })

  test.each(['nope', '1', IDS.missing])(
    'valuationId=%s: the message, no values, and the ID is never sent',
    async (id) => {
      const { transport, calls } = fakeCivilOs()
      await renderApp(`/parcels/${IDS.parcel}?valuationId=${id}`, transport)
      await pane().findByRole('heading', { name: 'Values' })
      expect(pane().getByRole('status').textContent).toBe(
        "This link's valuation wasn't found. Choose another to see values.",
      )
      expect(cells()).toEqual(NO_VALUES)
      expect(pane().queryByText(NOTE)).toBeNull()
      expect(parcelReads(calls)).toEqual([undefined])
    },
  )

  test('a failed list shows its error, and the parcel still loads, with no values', async () => {
    const { transport, calls } = fakeCivilOs({ valuations: 'fail' })
    await renderApp(`/parcels/${IDS.parcel}?valuationId=${IDS.valuation}`, transport)
    await pane().findByRole('heading', { name: /^Parcel:/ })
    expect((await pane().findByRole('alert')).textContent).toBe('Unavailable: no valuations read')
    expect(cells()).toEqual(NO_VALUES)
    expect(parcelReads(calls)).toEqual([undefined])
  })
})

describe('the neighborhood definition', () => {
  test('changing it reads the parcel again under it, and nothing else', async () => {
    const { transport, calls } = fakeCivilOs({ transfers: 1, parcelDelayMs: 50 })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    await pane().findByRole('link', { name: 'North Fixture' })
    await pane().findAllByRole('link', { name: /^90000000-/ })

    const select = pane().getByRole('combobox', { name: 'Neighborhood definition' })
    fireEvent.change(select, { target: { value: IDS.definitionB } })
    // The previous result stays, with only the neighborhood loading.
    expect(neighborhood()).toBe('Loading…')
    expect(pane().getByRole('heading', { name: /^Parcel:/ })).toBeDefined()
    // The parcel has no neighborhood under the other definition.
    await waitFor(() => expect(neighborhood()).toBe('—'))

    // Switching back is served from the cache.
    fireEvent.change(select, { target: { value: IDS.definitionA } })
    expect(await pane().findByRole('link', { name: 'North Fixture' })).toBeDefined()

    const reads = calls.filter((c) => c.method === 'getParcelsWithImprovementSummaryByParcelId')
    expect(
      reads.map((c) => (c.input as { neighborhoodDefinitionId?: string }).neighborhoodDefinitionId),
    ).toEqual([IDS.definitionA, IDS.definitionB])
    expect(calls.filter((c) => c.method === 'getTransfersByParcelId')).toHaveLength(1)
    expect(calls.filter((c) => c.method === 'getLandUses')).toHaveLength(1)
  })

  test('no definitions: the parcel is read with none', async () => {
    const { transport, calls } = fakeCivilOs({ definitions: 'none' })
    await renderApp(`/parcels/${IDS.parcel}`, transport)
    await pane().findByRole('heading', { name: /^Parcel:/ })
    expect(neighborhood()).toBe('—')
    const read = calls.find((c) => c.method === 'getParcelsWithImprovementSummaryByParcelId')
    expect(read).toBeDefined()
    expect((read?.input as { neighborhoodDefinitionId?: string }).neighborhoodDefinitionId).toBeUndefined()
  })
})
