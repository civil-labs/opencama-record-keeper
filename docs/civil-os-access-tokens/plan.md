# Plan: call Civil OS with access tokens for its audience

| | |
|---|---|
| **Implements** | [`spec.md`](spec.md) (accepted, merged in `fc63aa0`, #34) |
| **Author** | Claude (drafted for Jackson, owner / approving engineer) |
| **Date** | 2026-12-02 |
| **Status** | Draft. Accepted when merged. |

## Ground rules

- **Branches and PRs.** The change lands in one PR on its own short-lived branch off
  `main`, after this plan merges. The agent never pushes to `main`, and the owner
  merges.
- **PR title:** `feat!: call Civil OS with access tokens for its audience`. The repo is
  squash-merge only, so the title becomes the commit on `main`, and release-please cuts
  v0.4.0 from it. The squash commit's body must end with the `BREAKING CHANGE:`
  paragraph in [Release note](#release-note). The PR description gives it ready to
  paste. Commits inside the branch are conventional, one per step.
- **Plan and code stay in sync.** If the implementation departs from this plan,
  `plan.md` is updated in the same commit, under "As built". If the departure changes
  the spec, the agent stops and asks the owner first.
- **Verification before "done".** `npm run typecheck`, `npm run lint`, `npm test` and
  `npm run build` pass on every commit. Their output, and the smoke run's, go in the PR
  description.
- **A failing test means fixing the code,** not the test. The only expected outputs that
  change are the ones the spec changes: which token is sent, and what decides expiry.
- **Synthetic values only.** Fixtures, tests and the smoke run use the Civil OS
  synthetic data and the `dev@example.com` user. This repo is public: no deployment
  names or hostnames.

## Environment

- **Baseline on `main` (`fc63aa0`), 2026-12-02:** `npm test` passes, with 29 files and
  276 tests.
- **oidc-client-ts 3.5.0** keeps `access_token`, `refresh_token`, `id_token` and
  `expires_at` (seconds, from `expires_in`) on `User`. A refresh response updates
  `expires_at` and `access_token`. No dependency changes.
- **The local Civil OS stack** for the smoke run:
  - **v0.9.0** means civil-os `main` from `d0277d5` (#138) or the v0.9.0 tag once it's
    released (release PR civil-os #134). Its `dev/dex.yaml` has the `civil-os` audience
    client trusting `record-keeper-dev`, and its gateway sets
    `CIVIL_OS_GATEWAY_AUDIENCE: civil-os`.
  - **v0.8.0** is a worktree at the tag, with a scratch edit to `dev/dex.yaml` that adds
    the same `civil-os` client. Without it, Dex refuses the audience scope and sign-in
    fails (spec § What Dex does). The edit is never committed.
  - **Never `mise run down` the default compose stack.** Each run uses its own project,
    `civil-os-e2e`, and is removed with `docker compose -p civil-os-e2e down -v`. If the
    default stack is running, the owner stops and restarts it
    (`! docker compose stop` / `! docker compose start`), because it publishes the same
    ports. Check first that nothing else holds 8080 or 5556.
- **Browser smoke:** headless Firefox through `puppeteer-core` from
  `~/tools/browser-smoke`, outside the repo. Scripts live in the session scratchpad,
  never in the repo.

## Findings

| # | Finding | Effect on the plan |
|---|---|---|
| F1 | **Four places call `getIdToken`:** `src/api/transport.ts`, `src/map/tiles.ts` (through `createTransformRequest`'s parameter), `src/map/ParcelMap.tsx` and `src/router.tsx`. The test stub `src/test/appRouter.tsx` fakes it. | Step 2 renames all of them, and the stub, in one commit, so every commit typechecks. |
| F2 | **`jwtExpiry` is used only by `hasValidIdToken`.** | It's removed with `hasValidIdToken`, and its tests go with it. |
| F3 | **`scripts/image-test.sh` mounts a synthetic `config.json` without `scope`.** It checks how nginx serves files and never starts the app, so it wouldn't fail. | Step 1 adds a synthetic `scope` to it anyway, so it shows a valid config. |
| F4 | **`src/test/appRouter.tsx` builds a `Config`** with `clientId: 'record-keeper-test'`. | Step 1 adds `scope` there, or it stops typechecking. |
| F5 | **`main.tsx` calls `Auth.create(instance.authIssuerUrl, config.clientId)`.** | Step 1 passes `config.scope` as the third argument. |

## PR 1: `feat/civil-os-access-tokens`

**1.** `feat!: require the sign-in scope in config.json`

- `src/config.ts`:
  - `Config.scope`, with a comment.
  - `parseConfig` applies spec § `config.json` checks 1 and 2, and collapses
    whitespace.
  - `loadConfig` warns once when `offline_access` is missing.
- `src/auth.ts`: `userManagerSettings(authority, clientId, scope, origin, storage)` and
  `Auth.create(authority, clientId, scope)`. The `SCOPE` constant is gone.
- `src/main.tsx`: passes `config.scope` (F5).
- `public/config.json`: `"scope": "openid profile email offline_access
  audience:server:client_id:civil-os"`.
- `src/test/appRouter.tsx` (F4) and `scripts/image-test.sh` (F3): a synthetic `scope`.
- Tests:
  - `config.test.ts`: `scope` missing, empty or not a string is a `ConfigError`. No
    `openid` is one too, including `openidx` and `myopenid`. No `offline_access`
    parses, and `loadConfig` warns exactly once (a spy on `console.warn`). Whitespace
    is collapsed.
  - `auth.test.ts`: `userManagerSettings` uses the given scope.

**2.** `feat: send the access token and follow its expiry`

- `src/auth.ts`:
  - `hasValidSession(user, now)` replaces `hasValidIdToken`, and `jwtExpiry` goes (F2).
  - `getAccessToken()` replaces `getIdToken()`, with the same renew-once,
    re-read-storage flow.
  - The header comment and the `addAccessTokenExpiring` comment are updated (spec §
    `src/auth.ts`).
- Callers (F1):
  - `src/api/transport.ts`: the interceptor, and its comment.
  - `src/map/tiles.ts`: the parameter, and its comment.
  - `src/map/ParcelMap.tsx` and `src/router.tsx`.
  - The stub in `src/test/appRouter.tsx`, which returns `'access-token'`.
- `src/config.ts`: `clientId`'s comment (spec § Callers).
- Tests:
  - `auth.test.ts`:
    - `hasValidSession` is valid beyond the 30 s skew;
    - it's invalid inside the skew, when expired, with no `expires_at`, or with no
      `access_token`;
    - a user with an expired ID token and a valid access token is valid.
  - `auth.session.test.ts`: each `getIdToken` case moves to `getAccessToken`, with
    users built from `access_token` and `expires_at`:
    - a valid stored session;
    - renewal on expiry;
    - a refresh that returns no new access token, so `expires_at` is unchanged and
      in the past, gives `null`;
    - another tab's renewal is used;
    - three concurrent calls share one renewal;
    - no refresh token gives `null`.
  - `transport.test.ts`: `Bearer <access_token>`. No token, or a 401, clears the
    session and signs in once.
  - `tiles.test.ts`: gateway tile URLs carry the access token, and basemap URLs carry
    nothing.
  - `router.test.tsx`: the guard reads `getAccessToken`. An existing case that expects a
    redirect without a token still passes.
- A `git grep -n -i 'id_token\|getIdToken\|hasValidIdToken'` in `src/` afterwards finds
  only `userDisplayName`'s use of the ID token's profile, and comments that say the ID
  token is for display only.

**3.** `docs: document the sign-in scope and the upgrade order`

- `README.md`, spec § Docs:
  - the `scope` row in the `config.json` table;
  - the updated "The instance has to accept the app" list;
  - the upgrade-order note;
  - the example `config.json`, if it has one.
- `docs/mvp/spec.md`: a one-line note under "Auth" pointing to this spec, for the access
  token and the expiry rule.
- New `docs/civil-os-access-tokens/smoke.md`: the spec's six smoke steps, with setup
  written like `docs/improvement-page/smoke.md`. That covers the separate compose
  project, the v0.9.0 stack, and the v0.8.0 worktree with its scratch Dex edit.

**Checks (in the PR description):**

- `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`: passing, with the
  test count against the 276 baseline.
- The `git grep` from step 2.
- CI's image job (`scripts/image-test.sh`) passing on the PR.

**Smoke (in the PR description):** `smoke.md`, run with headless Firefox.

- **v0.9.0:**
  1. Steps 1–5. Step 1 decodes the stored access token and records `aud` and `azp`.
     Step 2 records the gateway's 401 count from its logs, which must be 0.
  2. Step 3 sets `expires_at` to the past in local storage, reloads, and checks that the
     refresh request went out and no sign-in redirect happened.
  3. Step 4 swaps in a token from Dex's token endpoint without the audience scope,
     using the confidential `civil-os-dev` client with the password grant, and checks
     for exactly one sign-in redirect.
- **v0.8.0:** step 6, in the same separate project, rebuilt from the worktree.
- Each stack is removed with `down -v` afterwards. The PR reports results, counts and
  claim names, never token values.

## Release note

The `BREAKING CHANGE:` paragraph for the squash commit:

```
BREAKING CHANGE: config.json needs "scope", the full scope string the app
signs in with; it must include openid and should include offline_access.
The app now sends the access token to Civil OS, not the ID token. For Civil
OS v0.9.0 with Dex, use "openid profile email offline_access
audience:server:client_id:<audience>". Upgrade in this order: create the
audience client in Dex with this app's client ID in its trustedPeers (until
then, Dex refuses sign-in for that scope); then deploy this release with the
new config.json (it works with Civil OS v0.8.0); then upgrade Civil OS to
v0.9.0.
```

## After this plan

1. **release-please** opens the v0.4.0 release PR, and the owner merges it.
2. **charts #28** (its spec and plan): the `opencama-record-keeper` chart renders
   `scope` into `config.json`. That has to ship together with the v0.4.0 image, or the
   app fails at startup with a `ConfigError`.
3. **civil-os-deploy-gitops #19** is split into its three steps.

## Risks

- **A deployment ships v0.4.0 before the Dex audience client exists.** Nobody can sign
  in. The release note and README put the order first. The chart's spec (charts #28)
  should make the scope and the Dex client hard to get out of step, for example by
  deriving both from one audience value.
- **A deployment ships v0.4.0 with an old `config.json`.** The app shows a
  `ConfigError` at startup, and nginx and `/config.json` health stay green. The error is
  loud on the page, but probes don't catch it.
- **The browser holds a stored user from before the upgrade.** It lacks the audience.
  On Civil OS v0.9.0, that costs one 401 and one sign-in (spec § Stored sessions). The
  smoke run's step 4 covers it.
- **`expires_at` missing from a stored user.** It's treated as expired. With a refresh
  token, that means a renewal, not a sign-in. Unit-tested.

## As built

| Date | Step | Departure | Why |
|---|---|---|---|
| 2026-12-02 | 2 | `router.test.tsx` gains a "sign-in guard" block with two new tests: a valid access token loads without sign-in, and no token signs in and returns to the same URL. `renderApp` takes an optional `auth`. | The plan assumed a guard test already existed. None did. |
| 2026-12-02 | 2 | The test total is 287, against the 276 baseline. `jwtExpiry`'s 6 tests and `hasValidIdToken`'s 4 went, and 21 came in (13 in step 1, 8 in step 2). | `jwtExpiry` was only used for the ID token's expiry (F2). |
