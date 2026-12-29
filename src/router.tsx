// Every route, in one place (spec: Routes, Router setup).
import type { Transport } from '@connectrpc/connect'
import * as stylex from '@stylexjs/stylex'
import type { QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  Outlet,
  redirect,
  retainSearchParams,
  useMatches,
  useRouteContext,
  type RouterHistory,
} from '@tanstack/react-router'
import { addressQuery } from './api/addresses.ts'
import { improvementQuery } from './api/improvements.ts'
import type { InstanceMetadata } from './api/instance.ts'
import {
  improvementConditionsQuery,
  improvementQualitiesQuery,
  improvementTypesQuery,
  landUsesQuery,
  neighborhoodDefinitionsQuery,
  neighborhoodsQuery,
  valuationsQuery,
  zoningQuery,
} from './api/lookups.ts'
import { parcelExtentQuery, parcelQuery } from './api/parcels.ts'
import { partyQuery } from './api/parties.ts'
import { transferQuery } from './api/transfers.ts'
import type { Auth } from './auth.ts'
import type { Config } from './config.ts'
import { currentDefinitionId, type DefinitionChoice } from './neighborhoodDefinition.ts'
import { currentValuationId } from './valuation.ts'
import { Navbar } from './components/Navbar.tsx'
import { RouteError } from './components/RouteError.tsx'
import { AddressPage } from './routes/AddressPage.tsx'
import { ImprovementPage } from './routes/ImprovementPage.tsx'
import { Callback, CallbackError } from './routes/Callback.tsx'
import { LandUsePage, NeighborhoodPage, ZoningPage } from './routes/LookupPage.tsx'
import { NotFound } from './routes/NotFound.tsx'
import { ParcelPane } from './routes/ParcelPane.tsx'
import { ParcelsLayout } from './routes/ParcelsLayout.tsx'
import { PartyPage } from './routes/PartyPage.tsx'
import { TransferPage } from './routes/TransferPage.tsx'
import type { RecentPicks } from './search/recentPicks.ts'
import { spacing } from './theme/tokens.stylex.ts'

export interface RouterContext {
  config: Config
  instance: InstanceMetadata
  auth: Auth
  /** The authenticated Connect transport, for loaders. */
  transport: Transport
  /** The one query cache, shared by loaders and pages. */
  queryClient: QueryClient
  /** The user's chosen neighborhood definition. */
  definitionChoice: DefinitionChoice
  /** The signed-in user's recent search picks. */
  recentPicks: RecentPicks
}

const styles = stylex.create({
  // No global CSS styles html, body or #root, so the root container fills the
  // viewport itself, whatever the browser's default body margin.
  root: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  page: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: spacing.medium,
  },
  // A page that lays out the whole area itself, such as the parcels grid.
  fullBleed: {
    flexGrow: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
})

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: function RootLayout() {
    return (
      <div {...stylex.props(styles.root)}>
        <Outlet />
      </div>
    )
  },
})

/** OIDC redirect target. Outside the auth check: nobody is signed in yet. */
const callbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'callback',
  loader: async ({ context }) => {
    const returnTo = await context.auth.completeSignIn()
    throw redirect({ href: returnTo, replace: true })
  },
  component: Callback,
  errorComponent: CallbackError,
})

export interface AppSearch {
  /** The valuation whose values are shown. Unset, the latest one applies. */
  valuationId?: string
}

/**
 * The query parameters every signed-in page accepts. The router parses each
 * value as JSON, so `?valuationId=1` arrives as a number; as text, a malformed
 * ID still reaches the page, which says it wasn't found.
 */
function validateAppSearch(search: Record<string, unknown>): AppSearch {
  const { valuationId } = search
  if (valuationId === undefined) return {}
  return { valuationId: typeof valuationId === 'string' ? valuationId : JSON.stringify(valuationId) }
}

/** Everything signed in. Its beforeLoad sends anyone without a session to sign-in. */
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  validateSearch: validateAppSearch,
  // Every link and navigation keeps the valuation, unless it sets or removes it.
  search: { middlewares: [retainSearchParams(['valuationId'])] },
  beforeLoad: async ({ context, location }) => {
    const token = await context.auth.getAccessToken()
    if (token === null) await context.auth.signIn(location.href)
  },
  /**
   * The neighborhood definitions and the valuations, once per app load (cached
   * for good), for their selectors and the reads under them. It needs a token,
   * so it runs after the auth check. A failure doesn't stop the app: the
   * selector shows the error, and records are read without a selection.
   */
  loader: ({ context: { queryClient, transport } }) =>
    Promise.all([
      queryClient.prefetchQuery(neighborhoodDefinitionsQuery(transport)),
      queryClient.prefetchQuery(valuationsQuery(transport)),
    ]),
  component: function AppLayout() {
    const { auth, recentPicks } = useRouteContext({ from: '/app' })
    const fullBleed = useMatches({
      select: (matches) => matches.some((match) => match.staticData.fullBleed),
    })
    return (
      <>
        <Navbar auth={auth} recentPicks={recentPicks} />
        <main {...stylex.props(fullBleed ? styles.fullBleed : styles.page)}>
          <Outlet />
        </main>
      </>
    )
  },
})

const indexRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/parcels', replace: true })
  },
})

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Record IDs in paths are public UUIDs. Anything else is "Not found", without
 * calling the API. IDs are lowercased, the form the API returns.
 */
export function parseUuid(value: string): string {
  if (!UUID.test(value)) throw notFound()
  return value.toLowerCase()
}

/**
 * The valuation that a location's search selects. Loaders run in parallel, so
 * this waits for the app route's request for the list (shared, never thrown);
 * otherwise the record would be read with no values, then again once it
 * arrives.
 */
async function readValuationId({ queryClient, transport }: RouterContext, search: object) {
  await queryClient.prefetchQuery(valuationsQuery(transport))
  const { valuationId } = validateAppSearch({ ...search })
  return currentValuationId(queryClient, transport, valuationId)
}

/**
 * The parcel under the selected neighborhood definition and valuation, after
 * waiting for both lists. The loader doesn't rerun when only the valuation
 * changes: the pane reads the new values itself, and keeps the rest on screen.
 */
async function readParcel(context: RouterContext, parcelId: string, search: object) {
  const { queryClient, transport, definitionChoice } = context
  const [valuationId] = await Promise.all([
    readValuationId(context, search),
    queryClient.prefetchQuery(neighborhoodDefinitionsQuery(transport)),
  ])
  const definitionId = currentDefinitionId(queryClient, transport, definitionChoice)
  return queryClient.ensureQueryData(parcelQuery(transport, parcelId, definitionId, valuationId))
}

/**
 * The parcels page: the map in the left pane, and the selected parcel (or
 * nothing) in the right. Because the map belongs to this layout, it stays
 * mounted when the selection changes.
 */
const parcelsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'parcels',
  staticData: { fullBleed: true },
  component: ParcelsLayout,
})

/** No parcel selected: the pane is blank. */
const parcelsIndexRoute = createRoute({
  getParentRoute: () => parcelsRoute,
  path: '/',
  component: () => null,
})

const parcelRoute = createRoute({
  getParentRoute: () => parcelsRoute,
  path: '$parcelId',
  params: {
    parse: ({ parcelId }) => ({ parcelId: parseUuid(parcelId) }),
    stringify: ({ parcelId }) => ({ parcelId }),
  },
  /**
   * Prefetches the parcel under the selected neighborhood definition and
   * valuation, and the lookups its labels use, and starts its extent for the
   * map, in parallel.
   * Transfers load on their own. The improvement conditions lookup is only
   * started: a failure there shows the condition's ID, not an error.
   */
  loader: async ({ context, params: { parcelId }, location }) => {
    const { queryClient, transport } = context
    void queryClient.prefetchQuery(parcelExtentQuery(transport, parcelId))
    void queryClient.prefetchQuery(improvementConditionsQuery(transport))
    const [parcel] = await Promise.all([
      readParcel(context, parcelId, location.search),
      queryClient.ensureQueryData(landUsesQuery(transport)),
      queryClient.ensureQueryData(zoningQuery(transport)),
      queryClient.ensureQueryData(neighborhoodsQuery(transport)),
    ])
    if (!(parcelId in parcel.parcels)) throw notFound()
  },
  component: ParcelPane,
  // Rendered in the pane, so the map stays usable.
  notFoundComponent: () => <p>No parcel with this ID.</p>,
})

const addressRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'addresses/$addressId',
  params: {
    parse: ({ addressId }) => ({ addressId: parseUuid(addressId) }),
    stringify: ({ addressId }) => ({ addressId }),
  },
  loader: async ({ context: { queryClient, transport }, params: { addressId } }) => {
    const data = await queryClient.ensureQueryData(addressQuery(transport, addressId))
    if (!(addressId in data.addresses)) throw notFound()
  },
  component: AddressPage,
  notFoundComponent: () => <p>No address with this ID.</p>,
})

const partyRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'parties/$partyId',
  params: {
    parse: ({ partyId }) => ({ partyId: parseUuid(partyId) }),
    stringify: ({ partyId }) => ({ partyId }),
  },
  loader: async ({ context: { queryClient, transport }, params: { partyId } }) => {
    const data = await queryClient.ensureQueryData(partyQuery(transport, partyId))
    if (!(partyId in data.parties)) throw notFound()
  },
  component: PartyPage,
  notFoundComponent: () => <p>No party with this ID.</p>,
})

const transferRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'transfers/$transferId',
  params: {
    parse: ({ transferId }) => ({ transferId: parseUuid(transferId) }),
    stringify: ({ transferId }) => ({ transferId }),
  },
  loader: async ({ context: { queryClient, transport }, params: { transferId } }) => {
    const data = await queryClient.ensureQueryData(transferQuery(transport, transferId))
    if (!data.transfers.some((t) => t.transferId === transferId)) throw notFound()
  },
  component: TransferPage,
  notFoundComponent: () => <p>No transfer with this ID.</p>,
})

const improvementRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'improvements/$improvementId',
  params: {
    parse: ({ improvementId }) => ({ improvementId: parseUuid(improvementId) }),
    stringify: ({ improvementId }) => ({ improvementId }),
  },
  /**
   * Starts the three lookups the labels use, without waiting on them or
   * failing on them, then waits for the improvement itself, under the selected
   * valuation. As with a parcel, the page reads another valuation's values.
   */
  loader: async ({ context, params: { improvementId }, location }) => {
    const { queryClient, transport } = context
    void queryClient.prefetchQuery(improvementTypesQuery(transport))
    void queryClient.prefetchQuery(improvementConditionsQuery(transport))
    void queryClient.prefetchQuery(improvementQualitiesQuery(transport))
    const valuationId = await readValuationId(context, location.search)
    const data = await queryClient.ensureQueryData(
      improvementQuery(transport, improvementId, valuationId),
    )
    if (!(improvementId in data.improvements)) throw notFound()
  },
  component: ImprovementPage,
  notFoundComponent: () => <p>No improvement with this ID.</p>,
})

const landUseRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'land-uses/$landUseId',
  params: {
    parse: ({ landUseId }) => ({ landUseId: parseUuid(landUseId) }),
    stringify: ({ landUseId }) => ({ landUseId }),
  },
  loader: async ({ context: { queryClient, transport }, params }) => {
    const data = await queryClient.ensureQueryData(landUsesQuery(transport))
    if (!(params.landUseId in data.landUses)) throw notFound()
  },
  component: LandUsePage,
})

const zoningRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'zoning/$zoningId',
  params: {
    parse: ({ zoningId }) => ({ zoningId: parseUuid(zoningId) }),
    stringify: ({ zoningId }) => ({ zoningId }),
  },
  loader: async ({ context: { queryClient, transport }, params }) => {
    const data = await queryClient.ensureQueryData(zoningQuery(transport))
    if (!(params.zoningId in data.zoning)) throw notFound()
  },
  component: ZoningPage,
})

const neighborhoodRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'neighborhoods/$neighborhoodId',
  params: {
    parse: ({ neighborhoodId }) => ({
      neighborhoodId: parseUuid(neighborhoodId),
    }),
    stringify: ({ neighborhoodId }) => ({ neighborhoodId }),
  },
  loader: async ({ context: { queryClient, transport }, params }) => {
    const data = await queryClient.ensureQueryData(neighborhoodsQuery(transport))
    if (!(params.neighborhoodId in data.neighborhoods)) throw notFound()
  },
  component: NeighborhoodPage,
})

/**
 * Any other path, signed in, under the navbar. Without it an unknown path
 * would match only the root route, outside the auth check and the navbar.
 */
const notFoundRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '$',
  component: NotFound,
})

const routeTree = rootRoute.addChildren([
  callbackRoute,
  appRoute.addChildren([
    indexRoute,
    parcelsRoute.addChildren([parcelsIndexRoute, parcelRoute]),
    addressRoute,
    partyRoute,
    improvementRoute,
    transferRoute,
    landUseRoute,
    zoningRoute,
    neighborhoodRoute,
    notFoundRoute,
  ]),
])

export function createAppRouter(context: RouterContext, history?: RouterHistory) {
  return createRouter({
    routeTree,
    context,
    history,
    // Hovering a link starts loading that record.
    defaultPreload: 'intent',
    // TanStack Query alone decides whether data is fresh.
    defaultPreloadStaleTime: 0,
    defaultPendingComponent: () => <p>Loading…</p>,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: NotFound,
  })
}

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /** The page lays out the whole area below the navbar, with no padding. */
    fullBleed?: boolean
  }
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
