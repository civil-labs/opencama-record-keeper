import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Auth } from './auth.ts'
import { parseUuid } from './router.tsx'
import {
  noCallsTransport,
  recordCalls,
  renderApp,
  signedInAuth,
} from './test/appRouter.tsx'
import { fakeCivilOs, IDS } from './test/fixtures.ts'

afterEach(cleanup)

const ID = '2b0c7a52-9f0e-4c1e-8a57-3c3f1e6d9a10'

describe('parseUuid', () => {
  test('accepts a UUID and lowercases it', () => {
    expect(parseUuid(ID.toUpperCase())).toBe(ID)
  })
  test.each(['', 'abc', `${ID}x`, ID.replace(/-/g, '')])('rejects %j', (value) => {
    expect(() => parseUuid(value)).toThrow()
  })
})

describe('routes', () => {
  test('/ redirects to /parcels, replacing the history entry', async () => {
    const { router, history } = await renderApp('/')
    expect(router.state.location.pathname).toBe('/parcels')
    expect(history.length).toBe(1)
  })

  test('/parcels/not-a-uuid says so in the pane, without an API call', async () => {
    const { transport, calls } = noCallsTransport()
    await renderApp('/parcels/not-a-uuid', transport)
    expect(await screen.findByText('No parcel with this ID.')).toBeDefined()
    expect(screen.getByRole('region', { name: 'Parcel details' })).toBeDefined()
    expect(recordCalls(calls)).toEqual([])
  })

  test.each([
    ['/addresses/not-a-uuid', 'No address with this ID.'],
    ['/parties/not-a-uuid', 'No party with this ID.'],
    ['/transfers/not-a-uuid', 'No transfer with this ID.'],
    ['/improvements/not-a-uuid', 'No improvement with this ID.'],
    ['/land-uses/not-a-uuid', 'Not found'],
    ['/zoning/not-a-uuid', 'Not found'],
    ['/neighborhoods/not-a-uuid', 'Not found'],
  ])('%s says "%s" without an API call', async (path, message) => {
    const { transport, calls } = noCallsTransport()
    await renderApp(path, transport)
    expect(await screen.findByText(message)).toBeDefined()
    expect(screen.getByRole('navigation')).toBeDefined()
    expect(recordCalls(calls)).toEqual([])
  })

  test('an unknown path shows "Not found" under the navbar', async () => {
    await renderApp('/no/such/page')
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeDefined()
    expect(screen.getByRole('navigation')).toBeDefined()
  })
})

test('the neighborhood definitions load once, on app load, and stay cached', async () => {
  const { transport, calls } = fakeCivilOs()
  const { router } = await renderApp('/no/such/page', transport)
  await act(() => router.navigate({ to: '/addresses/$addressId', params: { addressId: IDS.address } }))
  await act(() => router.navigate({ to: '/$', params: { _splat: 'no/such/page' } }))
  expect(calls.filter((c) => c.method === 'getNeighborhoodDefinitions')).toHaveLength(1)
})

describe('the valuation in the URL', () => {
  const V = IDS.olderValuation

  test('the redirect from / keeps it', async () => {
    const { router } = await renderApp(`/?valuationId=${V}`)
    expect(router.state.location.href).toBe(`/parcels?valuationId=${V}`)
  })

  test('without it, no link adds it', async () => {
    const { transport } = fakeCivilOs()
    const { router } = await renderApp(`/addresses/${IDS.address}`, transport)
    await screen.findByRole('link', { name: IDS.improvement })
    expect(router.state.location.href).toBe(`/addresses/${IDS.address}`)
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toContain('valuationId')
    }
  })

  test('every link keeps it, to records and in the navbar, and so does following one', async () => {
    const { transport } = fakeCivilOs()
    const { router } = await renderApp(`/addresses/${IDS.address}?valuationId=${V}`, transport)
    const improvement = await screen.findByRole('link', { name: IDS.improvement })
    const links = screen.getAllByRole('link')
    expect(links.length).toBeGreaterThan(3)
    for (const link of links) expect(link.getAttribute('href')).toContain(`?valuationId=${V}`)
    fireEvent.click(improvement)
    await waitFor(() =>
      expect(router.state.location.href).toBe(`/improvements/${IDS.improvement}?valuationId=${V}`),
    )
  })

  test('a search pick keeps it', async () => {
    const { transport } = fakeCivilOs()
    const { router } = await renderApp(`/addresses/${IDS.address}?valuationId=${V}`, transport)
    const box = screen.getByRole('combobox', { name: 'Search addresses' })
    fireEvent.focus(box)
    fireEvent.change(box, { target: { value: '2 fixture way' } })
    fireEvent.click((await screen.findAllByRole('option'))[0] as HTMLElement)
    await waitFor(() =>
      expect(router.state.location.href).toBe(`/parcels/${IDS.parcel}?valuationId=${V}`),
    )
  })

  test.each([
    ['1', '1'],
    ['[1]', '[1]'],
    ['nope', 'nope'],
  ])('?valuationId=%s is kept as text', async (value, text) => {
    const { router } = await renderApp(`/no/such/page?valuationId=${encodeURIComponent(value)}`)
    expect(router.state.location.search).toEqual({ valuationId: text })
  })

  test('the list loads once, on app load, and stays cached', async () => {
    const { transport, calls } = fakeCivilOs()
    const { router } = await renderApp('/no/such/page', transport)
    await act(() => router.navigate({ to: '/addresses/$addressId', params: { addressId: IDS.address } }))
    expect(calls.filter((c) => c.method === 'getValuations')).toHaveLength(1)
  })
})

test('hovering an improvement link preloads the improvement', async () => {
  const { transport, calls } = fakeCivilOs()
  await renderApp(`/addresses/${IDS.address}`, transport)
  const section = (await screen.findByRole('heading', { name: 'Improvements at this address' }))
    .closest('section') as HTMLElement
  const link = await within(section).findByRole('link', { name: IDS.improvement })
  expect(calls.filter((c) => c.method === 'getImprovementsById')).toEqual([])
  fireEvent.mouseEnter(link)
  await waitFor(() =>
    expect(calls.filter((c) => c.method === 'getImprovementsById')).toHaveLength(1),
  )
  expect(screen.getByRole('heading', { name: /^Address:/ })).toBeDefined()
})

describe('sign-in guard', () => {
  function authWith(token: string | null) {
    const getAccessToken = vi.fn(() => Promise.resolve(token))
    // The real signIn never settles; rejecting lets the router finish loading.
    const signIn = vi.fn(() => Promise.reject(new Error('navigating away')))
    const auth = { ...signedInAuth(), getAccessToken, signIn } as unknown as Auth
    return { auth, getAccessToken, signIn }
  }

  test('with a valid access token, the app loads without signing in', async () => {
    const { auth, getAccessToken, signIn } = authWith('access-token')
    await renderApp('/parcels', undefined, auth)
    expect(getAccessToken).toHaveBeenCalled()
    expect(signIn).not.toHaveBeenCalled()
  })

  test('with no valid access token, signs in and returns to the same page', async () => {
    const { auth, signIn } = authWith(null)
    await renderApp('/parcels?x=1', undefined, auth)
    expect(signIn).toHaveBeenCalledWith('/parcels?x=1')
  })

  test('signing in returns to the same valuation', async () => {
    const { auth, signIn } = authWith(null)
    const url = `/parcels/${IDS.parcel}?valuationId=${IDS.olderValuation}`
    await renderApp(url, undefined, auth)
    expect(signIn).toHaveBeenCalledWith(url)
  })
})
