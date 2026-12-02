# Access tokens: smoke checklist

This checklist walks [the access-token spec](spec.md) against the Civil OS local stack
and its synthetic data. Run it before calling a change to sign-in, tokens or
`config.json` done.

## Setup

1. **Start Civil OS v0.9.0 or later on the synthetic data**, which means civil-os
   `main` from #138, or the `v0.9.0` tag once it's released. Its `dev/dex.yaml` has the
   `civil-os` audience client trusting `record-keeper-dev`, and its gateway sets
   `CIVIL_OS_GATEWAY_AUDIENCE: civil-os`.
   - On a machine whose default compose stack holds only the synthetic fixtures,
     `mise run up` in civil-os is enough.
   - If the default stack's database holds anything worth keeping, don't
     `mise run down` it. Run the checklist on a separate compose project instead. In
     civil-os:
     1. Stop the default stack:
        `docker compose stop db dex database-reader database-writer gateway tile-server`.
     2. Start the smoke project: `docker compose -p civil-os-e2e up --build --wait`.
        It publishes the same ports, so nothing else may hold 8080 or 5556.
     3. Afterwards, remove it with `docker compose -p civil-os-e2e down -v`, and
        restart the default stack with `docker compose start` and the same six
        services.
2. Here, with `public/config.json` as committed (its `scope` asks for
   `audience:server:client_id:civil-os`), run `npm ci`, then `npm run dev`, and open
   <http://localhost:3000>.
3. Sign in as `dev@example.com` with password `civil-os-dev-password`.

The stored user is the `localStorage` entry whose key starts with `oidc.user:`.
Report claim names, counts and results, never token values.

## 1. The token

- [ ] The stored user's `access_token` decodes to a payload whose `aud` contains
      `civil-os` and `record-keeper-dev`, and whose `azp` is `record-keeper-dev`.

## 2. Pages load

- [ ] The parcels map draws parcel tiles.
- [ ] A parcel's pane, an address search, and an improvement page all load.
- [ ] The gateway's log (`docker compose logs gateway`, with `-p civil-os-e2e` if you
      used it) shows no 401s for the run.

## 3. Renewal

- [ ] Set the stored user's `expires_at` to a time in the past, then reload. The app
      sends a refresh-token request to Dex's token endpoint, keeps working, and doesn't
      redirect to sign-in. The stored user has a new `expires_at` in the future.

## 4. A token without the audience

- [ ] Get a token without the audience from Dex's token endpoint, with the
      confidential `civil-os-dev` client and the password grant
      (`scope=openid email profile`, `client_secret=civil-os-dev-secret`). Put it in the
      stored user's `access_token`, keeping `expires_at` in the future, and reload.
      The first RPC gets 401, and the app redirects to sign-in **once**, with no loop.
      After signing in, step 2 passes again.

## 5. Config errors

- [ ] With `scope` removed from `public/config.json`, the page shows the startup error
      `config.json: "scope" must be a non-empty string`.
- [ ] With `scope` set to `profile email offline_access`, it shows
      `config.json: "scope" must include openid`.
- [ ] With `scope` set to `openid profile email audience:server:client_id:civil-os`,
      the app loads, and the console shows one warning that sessions won't renew.
- [ ] Restore `public/config.json` afterwards.

## 6. Civil OS v0.8.0

- [ ] In a civil-os worktree at `v0.8.0`, add the `civil-os` audience client from
      `main`'s `dev/dex.yaml` (a scratch edit, never committed), and start that stack
      as a separate compose project, as in Setup. With the same Record Keeper build and
      `config.json`, step 2 passes. Without the added client, Dex refuses the sign-in
      (`invalid_request`), which is why deployments create it first.
