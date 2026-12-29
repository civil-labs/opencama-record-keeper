import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { renderApp } from '../test/appRouter.tsx'
import { fakeCivilOs, IDS } from '../test/fixtures.ts'

vi.mock('../map/ParcelMap.tsx', () => ({ ParcelMap: () => null }))

afterEach(cleanup)

const pane = () => within(screen.getByRole('region', { name: 'Parcel details' }))
const select = () => pane().findByRole<HTMLSelectElement>('combobox', { name: 'Valuation' })
const options = async () =>
  within(await select())
    .getAllByRole('option')
    .map((o) => o.textContent)
const chosen = async () => (await select()).selectedOptions[0]?.textContent
const choose = async (value: string) =>
  fireEvent.change(await select(), { target: { value } })

const DATED = ['2999-01-01', '2025-01-01', '2023-01-01']
const url = (id: string) => `/parcels?valuationId=${id}`

describe('valuation selector', () => {
  test('Latest, with its date, then every valuation, newest first', async () => {
    const { router } = await renderApp('/parcels', fakeCivilOs().transport)
    expect(await options()).toEqual(['Latest (2025-01-01)', ...DATED])
    expect(await chosen()).toBe('Latest (2025-01-01)')
    expect(router.state.location.href).toBe('/parcels')
  })

  test('a dated option goes in the URL, and Back restores the previous choice', async () => {
    const { router } = await renderApp('/parcels', fakeCivilOs().transport)
    await choose(IDS.olderValuation)
    await waitFor(() => expect(router.state.location.href).toBe(url(IDS.olderValuation)))
    expect(await chosen()).toBe('2023-01-01')
    act(() => router.history.back())
    await waitFor(() => expect(router.state.location.href).toBe('/parcels'))
    expect(await chosen()).toBe('Latest (2025-01-01)')
  })

  test('the date Latest stands for can be pinned, and Latest removes the pin', async () => {
    const { router } = await renderApp('/parcels', fakeCivilOs().transport)
    await choose(IDS.valuation)
    await waitFor(() => expect(router.state.location.href).toBe(url(IDS.valuation)))
    expect(await chosen()).toBe('2025-01-01')
    await choose('latest')
    await waitFor(() => expect(router.state.location.href).toBe('/parcels'))
    expect(await chosen()).toBe('Latest (2025-01-01)')
  })

  test('the URL picks the option', async () => {
    await renderApp(url(IDS.futureValuation), fakeCivilOs().transport)
    expect(await chosen()).toBe('2999-01-01')
  })

  test('every valuation in the future: no Latest, and nothing chosen', async () => {
    await renderApp('/parcels', fakeCivilOs({ valuations: 'future' }).transport)
    expect(await options()).toEqual(['Choose a valuation', '2999-01-01'])
    expect(await chosen()).toBe('Choose a valuation')
    expect(pane().queryByRole('status')).toBeNull()
  })

  test('one that is not in the list: the message, until another is chosen', async () => {
    const { router } = await renderApp(url(IDS.missing), fakeCivilOs().transport)
    expect(await options()).toEqual(['Choose a valuation', 'Latest (2025-01-01)', ...DATED])
    expect(await chosen()).toBe('Choose a valuation')
    expect(pane().getByRole('status').textContent).toBe(
      "This link's valuation wasn't found. Choose another to see values.",
    )
    await choose('latest')
    await waitFor(() => expect(router.state.location.href).toBe('/parcels'))
    expect(pane().queryByRole('status')).toBeNull()
  })

  test('a failed list shows its error', async () => {
    await renderApp('/parcels', fakeCivilOs({ valuations: 'fail' }).transport)
    expect((await pane().findByRole('alert')).textContent).toBe('Unavailable: no valuations read')
    expect(pane().queryByRole('combobox', { name: 'Valuation' })).toBeNull()
  })

  test('says so when there are none', async () => {
    await renderApp('/parcels', fakeCivilOs({ valuations: 'none' }).transport)
    expect(await pane().findByText('No valuations')).toBeDefined()
  })
})
