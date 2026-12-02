# Spec: call Civil OS with access tokens for its audience

| | |
|---|---|
| **Author / product owner** | Jackson |
| **Date** | 2026-12-02 |
| **Status** | Draft. Decisions chosen by the owner on 2026-12-02. |
| **Intent** | [`intent.md`](intent.md) (#33) |
| **Depends on** | Civil OS **v0.9.0**'s access-token authentication ([civil-os `docs/archive/access-token-authentication/spec.md`](https://github.com/civil-labs/civil-os/blob/main/docs/archive/access-token-authentication/spec.md)). The app also keeps working with v0.8.0. |

This spec covers how Record Keeper asks for, sends and renews tokens so that a Civil OS
v0.9.0 gateway accepts them. The order of the work goes in `plan.md`, written after this
spec is accepted.

## Problem

From the intent: Record Keeper asks for a fixed scope (`openid profile email
offline_access`, `src/auth.ts`). It sends the ID token to the gateway for RPCs
(`src/api/transport.ts`), map tiles (`src/map/tiles.ts`, wired in `ParcelMap.tsx`) and
the route guard (`src/router.tsx`). It judges the session by the ID token's `exp`
(`hasValidIdToken`). A v0.9.0 gateway accepts only tokens whose `aud` contains civil-os's
audience. It would answer Record Keeper's token with 401 every time.

### What Dex does

Checked against Dex v2.45.1 on 2026-12-02:

| Case | Result |
|---|---|
| A client in the audience client's `trustedPeers` asks for `audience:server:client_id:civil-os` | Access and ID tokens with `aud: ["civil-os", "<client>"]` and `azp: "<client>"` |
| The same session renewed with its refresh token | The new access token keeps `aud: ["civil-os", "<client>"]` and `azp` |
| The audience client is missing, or doesn't trust the client | The token request fails: `invalid_request`, "Client can't request scope(s) [...]". Sign-in is impossible. |

So the audience survives renewal. But a deployment must create the audience client, and
trust Record Keeper, **before** Record Keeper asks for it.

## Decisions

| Question (from the intent) | Decision |
|---|---|
| Config shape | **`scope` in `config.json`, required**: the full scope string the app asks for. With Dex and Civil OS v0.9.0, it's `openid profile email offline_access audience:server:client_id:civil-os`. |
| Missing setting | **A `ConfigError`.** A `config.json` without `scope` fails at startup, so no deployment can forget the audience. |
| Validation | **`openid` is required**, because the app shows the signed-in user from the ID token. **`offline_access` is recommended.** Without it the app starts, but logs a console warning that sessions won't renew. Scopes are compared as whole space-separated words. |
| Token sent to the gateway | **Always the access token**, for RPCs, tiles and the route guard. |
| Expiry | **The token response's `expires_in`**, which oidc-client-ts keeps as `user.expires_at`, with today's 30 s skew. It works for opaque access tokens too. The ID token's `exp` no longer counts. |
| Renewal | **Unchanged:** refresh token only, shared across tabs, with no iframe. A refresh that returns no new access token leaves the old `expires_at`, so the session ends when that does. |
| A gateway 401 | **Unchanged:** clear the session and sign in once. |
| Compatibility | **Civil OS v0.8.0 and v0.9.0.** With Dex, the access token's `aud` holds both civil-os and Record Keeper's client ID. v0.8.0 accepts it because Record Keeper's ID is in its allowed list. v0.9.0 accepts it because civil-os is in it. |
| Version | **v0.4.0, through a `feat!:` commit.** The `BREAKING CHANGE:` note says `config.json` needs `scope`, and gives the upgrade order. |
| `@civil-labs/civil-os-api` | **Unchanged.** v0.9.0 doesn't change the public API. |

## Design

### `config.json`

```json
{
  "gatewayUrl": "http://localhost:8080",
  "clientId": "record-keeper-dev",
  "scope": "openid profile email offline_access audience:server:client_id:civil-os",
  "basemapStyleUrl": "https://tiles.openfreemap.org/styles/positron"
}
```

`Config` gains `scope: string`. `parseConfig` checks, in this order:

1. `scope` is a non-empty string. Otherwise: `config.json: "scope" must be a non-empty string`.
2. Split on whitespace, it contains `openid`. Otherwise: `config.json: "scope" must
   include openid`.
3. If it doesn't contain `offline_access`, `parseConfig` returns normally, and
   `loadConfig` logs `console.warn('config.json: "scope" has no offline_access, so
   sessions end when the token expires')`.

The scope is passed to the identity provider as written, with whitespace runs collapsed
to single spaces. The app doesn't add or remove scopes.

### `src/auth.ts`

- `userManagerSettings(authority, clientId, scope, origin, storage)` takes the scope
  from config instead of the constant. `Auth.create(authority, clientId, scope)` passes
  it through, and `main.tsx` passes `config.scope`.
- `hasValidIdToken(user, now)` becomes **`hasValidSession(user, now)`**. It returns true
  when `user.access_token` is non-empty and `user.expires_at - 30 > now`. `jwtExpiry`
  is no longer used for the session. It's removed if nothing else uses it.
- `getIdToken()` becomes **`getAccessToken()`**, with the same flow:
  1. Read the stored user. If the session is valid, return `access_token`.
  2. Otherwise, if there's a refresh token, renew once.
  3. Read the stored user again, and return `access_token` if the session is now
     valid. Otherwise return `null`.
- The file's header comment describes access tokens: the gateway checks the access
  token's audience, and the session lasts as long as the access token.
- `userDisplayName` is unchanged. It still reads the ID token's profile.
- The `addAccessTokenExpiring` event already triggers renewal. Its comment drops "Dex
  gives the access and ID tokens the same lifetime", which no longer matters.

### Callers

- `src/api/transport.ts`: the interceptor uses `getAccessToken`. Its comment says it
  sends the access token, whose audience the gateway checks.
- `src/map/tiles.ts`: `createTransformRequest`'s parameter is `getAccessToken`, and its
  comment says the same.
- `src/map/ParcelMap.tsx` and `src/router.tsx`: call `auth.getAccessToken()`.
- `src/config.ts`: `clientId`'s comment says the gateway checks it against the token's
  `azp` (`CIVIL_OS_GATEWAY_ALLOWED_CLIENT_IDS`) from Civil OS v0.9.0, and its `aud`
  before that.

### Stored sessions after the upgrade

A user signed in before the upgrade has a stored user with today's scope, so their
access token lacks civil-os's audience. If the gateway is already v0.9.0, the first
request gets 401, and the existing handling clears the session and signs in again, with
the new scope. On v0.8.0 the old token keeps working until it expires, and renewal
keeps the old scope. Users move to the new scope at their next sign-in. Nothing extra
is needed. A deployment that upgrades Civil OS soon after Record Keeper may send some
users through one extra sign-in.

## Upgrading a deployment

In this order:

1. **The identity provider.** With Dex, create the audience client (`civil-os`) with
   Record Keeper's client ID in its `trustedPeers`. Until this exists, a Record Keeper
   that asks for the audience can't sign anyone in.
2. **Record Keeper v0.4.0**, with `scope` in `config.json`. It works against Civil OS
   v0.8.0.
3. **Civil OS v0.9.0**, with `CIVIL_OS_GATEWAY_AUDIENCE` set.

The README and the `BREAKING CHANGE:` note say this. The note is the one release-please
copies into the CHANGELOG.

## Docs

- **`README.md`:**
  - The `config.json` table gains `scope`: required, must include `openid`, and should
    include `offline_access`. With Dex and Civil OS v0.9.0, add
    `audience:server:client_id:<audience>`.
  - "The instance has to accept the app" says:
    - from Civil OS v0.9.0, the gateway checks the token's audience
      (`CIVIL_OS_GATEWAY_AUDIENCE`) and the app's client ID against `azp`;
    - the identity provider must let the app ask for that audience (with Dex,
      `trustedPeers`).
  - A short upgrade-order note, as above.
- **`public/config.json`:** gains `scope` with the audience. It needs Civil OS's local
  stack from v0.9.0, whose Dex trusts `record-keeper-dev`.
- **The MVP spec:** a note under its Auth section that this spec changed the token and
  the expiry rule, as earlier specs have done.

## Testing

### Unit tests (vitest)

- **`config.test.ts`:**
  - `scope` missing, empty, or not a string is a `ConfigError`.
  - A scope without `openid` is a `ConfigError`, including `openidx` and
    `myopenid`, since only whole words count.
  - A scope without `offline_access` parses, and `loadConfig` warns once.
  - A valid scope is returned with its whitespace collapsed.
- **`auth.test.ts`:**
  - `userManagerSettings` uses the given scope.
  - `hasValidSession`:
    - valid when `expires_at` is more than 30 s away;
    - invalid inside the skew, when expired, without `expires_at`, or without
      `access_token`;
    - doesn't look at `id_token`, so a user with an expired ID token and a valid
      access token is valid.
- **`auth.session.test.ts`:** today's `getIdToken` cases, moved to `getAccessToken` and
  `expires_at`:
  - a valid stored session;
  - renewal on expiry;
  - a refresh that returns no new access token is a failed renewal;
  - another tab's renewal is used;
  - concurrent calls share one renewal;
  - no refresh token gives `null`.
- **`transport.test.ts`:** the interceptor sends `Bearer <access_token>`. No token, or a
  401, clears the session and signs in once.
- **`tiles.test.ts`:** gateway tile requests carry the access token, and basemap
  requests carry nothing.
- **`router.test.tsx`:** the guard reads `getAccessToken`.

### Smoke checklist (`smoke.md`)

Against Civil OS's local stack at v0.9.0 or later, set up as in
`docs/improvement-page/smoke.md`, with `public/config.json`'s audience scope:

1. Sign in. The token in local storage has `aud` containing `civil-os` and
   `record-keeper-dev`, and `azp` `record-keeper-dev`.
2. The parcels map draws tiles. A parcel's detail, search and an improvement page all
   load. The gateway logs no 401s.
3. Renewal: set the stored user's `expires_at` to the past in devtools, then reload.
   The app renews with the refresh token and keeps working, with no sign-in.
4. A stale session: replace the stored `access_token` with one requested without the
   audience. The next request gets 401, and the app signs in once, with no loop.
5. Config errors: with a `config.json` that has no `scope`, or whose scope lacks
   `openid`, the page shows the startup error (`ErrorAlert`) with the message from
   [`config.json`](#configjson).
6. Against Civil OS v0.8.0, with the same build and `config.json`, step 2 passes. This
   needs a v0.8.0 stack whose Dex has the `civil-os` audience client: v0.8.0's own
   `dev/dex.yaml` with that client added, in a scratch copy.

## Out of scope

- RFC 8707 `resource` parameters, or other provider-specific request parameters.
- Delegation and agent tokens.
- The deployment's chart, values and identity provider configuration. Those are where
  each deployment is managed.
- Write features, and any other change in behaviour.
