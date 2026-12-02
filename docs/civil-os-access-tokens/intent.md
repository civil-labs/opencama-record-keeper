# Intent: call Civil OS with access tokens for its audience

| | |
|---|---|
| **Author / product owner** | Jackson |
| **Date** | 2026-12-02 |
| **Status** | Draft. Accepted when merged. |
| **Repo** | `opencama-record-keeper` |

## Problem

Civil OS v0.9.0 changes how its gateway authenticates requests
([civil-os `docs/archive/access-token-authentication/spec.md`](https://github.com/civil-labs/civil-os/blob/main/docs/archive/access-token-authentication/spec.md)).
It accepts OAuth 2.0 access tokens whose `aud` contains civil-os's audience
(`CIVIL_OS_GATEWAY_AUDIENCE`). It no longer accepts a token just because its `aud`
is an allowed app. `CIVIL_OS_GATEWAY_ALLOWED_CLIENT_IDS` now checks the token's
`azp` instead.

Record Keeper is built around the old rule:

- **It sends the ID token** (`src/api/transport.ts`). Its comment says why: the
  gateway checked `aud` against allowed client IDs.
- **It never asks for civil-os's audience.** The scope is fixed at
  `openid profile email offline_access` (`src/auth.ts`). With Dex, the token's `aud`
  is then Record Keeper's own client ID only. A v0.9.0 gateway answers every request
  with 401, and Record Keeper treats that as a lost session and sends the user to
  sign in, again and again.
- **It judges the session by the ID token's `exp`** (`hasValidIdToken`). Renewal
  keeps the old ID token when a refresh returns none, and the session ends with it.

So Record Keeper stops working against Civil OS v0.9.0.

## Proposed outcome

1. **Record Keeper asks for a token for Civil OS.** The deployment's `config.json`
   says how. With Dex, that's the scope `audience:server:client_id:<audience>`. Other
   providers may need a different scope or a `resource` parameter (RFC 8707).
2. **It sends the access token** to the gateway, for RPCs and for tiles.
3. **The session follows the access token:** valid while the access token is,
   renewed with the refresh token as today. The ID token is still used for the
   signed-in user's name and email.
4. **It works with Civil OS v0.8.0 and v0.9.0**, so a deployment can upgrade Record
   Keeper first and Civil OS afterwards, with no downtime. With Dex, the access
   token's `aud` holds both civil-os's audience and Record Keeper's client ID, which a
   v0.8.0 gateway also accepts.
5. **The local setup works against Civil OS's local stack** at v0.9.0, whose Dex
   already trusts `record-keeper-dev` for the `civil-os` audience.

## Success criteria

- Against a v0.9.0 local stack, sign-in, the parcels map (tiles), a parcel's detail,
  search and the improvement page all work. The gateway logs no 401s for them.
- The same build, with the same `config.json`, works against a v0.8.0 gateway.
- After the access token expires, the session renews with the refresh token and
  carries on without a sign-in.
- A gateway 401 still clears the session and starts a sign-in, once, with no loop.
- `config.json`'s new setting is validated at startup like the others, and a missing
  or malformed value gives a clear `ConfigError`.
- The README, `public/config.json` and the release notes describe the new setting and
  the order of upgrades.

## Affected users and systems

- **Record Keeper's users:** no visible change. Users already signed in when a
  deployment upgrades may be sent to sign in once.
- **Deployments:** `config.json` gains the audience setting. Their identity provider
  must let Record Keeper ask for civil-os's audience (with Dex, the `civil-os` client
  lists Record Keeper's client in `trustedPeers`).
- **Civil OS's local stack:** already set up for this in v0.9.0.

## Constraints

- **Upgrade order.** A deployment upgrades in this order:
  1. the identity provider (the audience exists, and trusts Record Keeper);
  2. Record Keeper with the new `config.json` setting;
  3. Civil OS v0.9.0.

  Record Keeper must not need Civil OS v0.9.0, and must not break on v0.8.0.
- **No new redirects or iframes.** The spec's sign-in and renewal rules still hold:
  authorization code with PKCE, and renewal with the refresh token only.
- **Public repo:** no deployment names, hostnames or configs in code, docs or
  examples.

## Questions for the spec

- **Config shape.** One `apiScopes` list appended to the base scope? A
  provider-neutral `audience` plus a `provider` hint that turns into the right scope or
  `resource` parameter? Or a full `scope` string the deployment controls?
- **Expiry.** Judge the session by `expires_at` from the token response, which works
  for opaque tokens too, or by the access token's `exp`? Dex gives both tokens the same
  lifetime today.
- **An optional setting?** If it's missing, should Record Keeper fall back to today's
  behaviour, sending the ID token without the audience, for deployments still on Civil
  OS v0.8.0 that haven't set up the audience? Or require it, since v0.9.0 needs it?
- **Version.** Is this a minor release (works with v0.8.0 and v0.9.0), or major
  because `config.json` changes?
- **Civil OS's npm package.** Does Record Keeper need `@civil-labs/civil-os-api` from
  v0.9.0? The public API doesn't change, so probably not.

## Out of scope

- Delegation and agent tokens (civil-os `docs/agentic-authentication/intent.md`).
- Changing the identity provider, or the deployment's chart and values. Those happen
  where each deployment is managed.
- Write features.
