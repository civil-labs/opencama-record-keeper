# Plan: update for Civil OS 0.11

| | |
|---|---|
| **Implements** | [`spec.md`](spec.md) (accepted, merged in `4b1efa7`, #42), from [`intent.md`](intent.md) |
| **Author** | Claude (drafted for Jackson, owner / approving engineer) |
| **Date** | 2026-12-29 |
| **Status** | Draft. Accepted when merged. |

## Ground rules

- **One PR,** `feat/civil-os-0.11`, on its own branch off `main` after this plan
  merges. The agent never pushes to `main`, and the owner merges.
- **PR title:** `feat!: support Civil OS 0.11`. The PR body ends with the
  `BEGIN_COMMIT_OVERRIDE` block in the spec's [Rollout](spec.md#rollout), which
  gives release-please the breaking change and v0.5.0.
- **Every commit passes** `npm run typecheck`, `npm run lint`, `npm test` and
  `npm run build`.
- **Plan and code stay in sync.** A departure from this plan is recorded under
  "As built" in the same commit. If it changes the spec, the agent stops and
  asks the owner first.
- **A failing test or smoke check** means fixing the code, unless the spec says
  the expectation changed.
- **Synthetic values only.** This repo is public.

## Findings

Step 1 was tried in a scratch copy of `4b1efa7`: typecheck, lint and build pass,
and so do all 288 tests, against 287 on `main`.

| # | Finding | Effect on the plan |
|---|---|---|
| F1 | **The package bump alone doesn't typecheck,** because the page reads the removed field. | The bump, the page, the fixtures and the tests are one commit. |
| F2 | **`Fields` already does what the spec asks.** A `record` field of an unrouted type is plain text, and falls back to the ID without a label. | No change to `Fields` or `links.tsx`. |
| F3 | **The app route waits for the definitions** before any page shows. | The name is normally there at first paint. The ID shows only when the request failed. |
| F4 | **If the definitions failed on load, opening the page asks again,** as it does today. | The page's name can appear a moment after its ID. That's fine. |

## Steps

**1.** `feat!: show a neighborhood's one definition`

- `package.json` and `package-lock.json`: `@civil-labs/civil-os-api` at exactly
  `0.9.1`. Nothing else in the lockfile changes.
- `src/routes/LookupPage.tsx`:
  - `NeighborhoodPage` reads `neighborhoodDefinitionsQuery` with `useQuery`, and
    adds a `record` field, "Neighborhood definition", labeled through `labels()`.
  - `DefinitionsSection` and the `ErrorAlert` import go.
- `src/test/fixtures.ts`: the neighborhood has
  `neighborhoodDefinitionId: IDS.definitionA`.
- `src/routes/LookupPage.test.tsx`: the fake neighborhood belongs to one of its
  two definitions, and the fake can refuse the definitions request with
  `PermissionDenied`, which isn't retried. The neighborhood test becomes two:
  - it shows the definition's name, not as a link, and not the other
    definition's name;
  - with the definitions refused, it shows the definition's ID, the
    neighborhood's ID and name, and no alert.

**2.** `docs: Civil OS 0.11 in the README, MVP spec and smoke checklists`

- `README.md`:
  - the local stack must be Civil OS v0.11.0 or later;
  - "Upgrading to v0.5.0": Civil OS v0.11.0 first, then Record Keeper, with no
    `config.json` change. It goes above the v0.4.0 steps, which stay.
- `docs/mvp/spec.md`:
  - "Changed by" gains this spec;
  - the API client row gets the new pin and minimum version;
  - "Land use, zoning, neighborhood" describes the one definition as a field.
- `docs/mvp/smoke.md`: v0.11.0 or later, the two corrected checks, and the new
  neighborhood page check, all from the spec's [Docs](spec.md#docs).
- `docs/address-search/smoke.md` and `docs/improvement-page/smoke.md`: v0.11.0
  or later.
- Any other check that the smoke run shows to be out of date.

## Smoke run

- **Stack:** Civil OS at its `v0.11.1` tag, in a worktree, as its own compose
  project:
  `docker compose -p civil-os-e2e up --build --wait`. It's removed afterwards
  with `docker compose -p civil-os-e2e down -v`.
- **Ports:** it needs 8080 and 5556, and the app needs 3000. If something else
  holds them, the agent asks the owner and doesn't stop it.
- **Browser:** headless Firefox, driven by scripts kept outside the repo.
- **Checklists:** `docs/mvp/smoke.md`, `docs/address-search/smoke.md` and
  `docs/improvement-page/smoke.md`. A check that can't be run headless is
  listed as not run, with the reason.

## Proof (in the PR description)

| Spec's success criterion | Shown by |
|---|---|
| 1. Checks pass with 0.9.1 | The four `npm` commands, with the test count (288 expected), and CI |
| 2. Nothing reads the old field | `git grep neighborhoodDefinitionIds -- src` finds nothing |
| 3. Both "North Fixture" pages name the right definition | The smoke run: "Fixture districts" from parcel 2, and "Fixture wards" from parcel 7 |
| 4. The smoke checklists pass | A result for each section, with any check not run |

## After this plan

1. release-please opens the v0.5.0 release PR, and the owner merges it.
2. Deployments that already run Civil OS v0.11 can take v0.5.0. That happens
   where each one is managed.
3. The valuation selector (#41) can be built on top.

## Risks

- **v0.5.0 deployed before Civil OS v0.11.0.** The neighborhood page shows `—`
  for the definition, with no error. The README and release note give the order.
- **Something else changed in how Civil OS answers,** which the fake transport
  in the tests can't show. The smoke run is what covers this, so it isn't
  skipped.

## As built

| Date | Step | Departure | Why |
|---|---|---|---|
| 2026-12-29 | 2 | `docs/address-search/smoke.md`: `2 fixture way` now lists the address twice, not once. | Since public API 0.8.0, address search also returns parcels with no geometry, which the spec doesn't mention. The app needs no change: each entry opens its own parcel. |
