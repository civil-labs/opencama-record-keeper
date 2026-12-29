# Plan: valuation selector

| | |
|---|---|
| **Implements** | [`spec.md`](spec.md) (accepted, merged in `0f1c971`, #41, and corrected with this plan) |
| **Author** | Claude (drafted for Jackson, owner / approving engineer) |
| **Date** | 2026-12-29 |
| **Status** | Draft. Accepted when merged. |

## Decisions made with this plan

The owner chose both on 2026-12-29.

| Question | Decision |
|---|---|
| **Pinning the default valuation.** The spec first said that choosing the option already selected adds it to the URL. A browser's `<select>` sends no event for that. | **A "Latest" option,** above the dated ones. Every dated option pins the link, and "Latest" removes the pin. The spec is updated with this plan. |
| **Release** | **Part of 0.5.0,** with the Civil OS 0.11 update, which isn't released yet. 0.5.0's minimum Civil OS version becomes v0.11.1. |

## Ground rules

- **One PR,** `feat/valuation-selector`, on its own branch off `main` after this
  plan merges. The agent never pushes to `main`, and the owner merges.
- **0.5.0 waits for this.** Its release PR (#46) stays open until this work
  merges. release-please then adds this to it, and the version stays 0.5.0.
- **PR title:** `feat!: choose which valuation's values to show`. The body ends
  with the block in [Release note](#release-note).
- **Every commit passes** `npm run typecheck`, `npm run lint`, `npm test` and
  `npm run build`.
- **Plan and code stay in sync.** A departure is recorded under "As built" in the
  same commit. If it changes the spec, the agent stops and asks first.
- **No new dependency.** Synthetic values only: this repo is public.

## Findings

F1 to F4 were tried in a scratch copy, with the parameter added to the signed-in
route.

| # | Finding | Effect on the plan |
|---|---|---|
| F1 | **`retainSearchParams(['valuationId'])` on the signed-in route is enough.** Every link on the parcel page, navigating to another parcel, and the redirect from `/` keep the parameter. The return URL for sign-in has it too. | No link or `navigate` call changes. Map clicks and search picks go through the same path, and are tested. |
| F2 | **The router parses `?valuationId=123` as a number.** | `validateSearch` turns any value into text, so a malformed one still reaches the page and gets its message. |
| F3 | **A loader doesn't rerun when only the parameter changes,** unless the route declares it in `loaderDeps`. | Leave `loaderDeps` out. The page's own query reads the new values, so the old fields stay on screen. The loader reads the parameter from `location` for page loads and hover preloads. |
| F4 | **Navigating with `valuationId: undefined` removes it,** although the route retains it. Links then leave it out too, and Back restores it. | That's how "Latest" works. |
| F5 | **The map reads the parcel through the same query as the pane,** to share one request. | It must pass the same valuation, or each page load reads the parcel twice. |
| F6 | **The pane shows "Loading…" on the neighborhood whenever it's showing the previous result.** | It now has two reasons to do so, and has to tell them apart. |
| F7 | **The improvement page uses `useSuspenseQuery`,** which would blank the page on a new valuation. | It moves to `useQuery` with the previous result as a placeholder, like the pane. |

## Steps

**1.** `feat: exact money and valuation rules`

- `src/money.ts`: parse a decimal string to ten-thousandths as a `BigInt`; add;
  format as `$1,234.50`, rounding half away from zero. An amount that rounds to
  zero never shows a minus sign. Text that isn't a decimal is shown as it came,
  and makes a total `—`.
- `src/valuation.ts`: sort the list, label each option (date in UTC, with the ID
  for repeated dates and in place of a missing one), find what "Latest" stands
  for, and select from the URL's value, the list and the time.
- **"Now" is when the list was loaded,** which the query cache keeps. The loader
  and the page then always agree on the default. A tab left open past a
  valuation's date keeps its default until it's reloaded.
- IDs in the URL match in any letter case.
- Tests: every case under the spec's "Unit tests".

**2.** `feat: keep a valuation in the URL`

- `src/api/lookups.ts`: `valuationsQuery`, cached for the session.
- `src/router.tsx`: on the signed-in route, `validateSearch`, the retain
  middleware, and the list prefetched beside the neighborhood definitions. A
  failure doesn't stop the app.
- `src/routes/ValuationSelect.tsx`: the selector, in every state of the spec's
  table, and a hook that gives pages the selected ID. A dated option sets the
  parameter, and "Latest" removes it (F4). Either pushes a history entry and
  doesn't scroll.
- `src/test/fixtures.ts`: two past valuations and a future one. `recordCalls` in
  `src/test/appRouter.tsx` also leaves out the new startup call.
- Tests: the parameter through a record link, a map click, a search pick, the
  navbar, `/` and sign-in; each selector state; pinning the valuation "Latest"
  stands for; returning to "Latest"; no "Latest" when every valuation is in the
  future; Back.
- Nothing shows the selector yet.

**3.** `feat: show a valuation's values on the parcel pane`

- `src/api/parcels.ts`: `parcelQuery` takes the valuation. The loader, the pane
  and the map (F5) all pass it. The map reads the current one when a parcel is
  selected, and doesn't react when it changes.
- `src/routes/ParcelsLayout.tsx`: the selector, under the neighborhood one.
- `src/routes/ParcelPane.tsx`:
  - the Values table and note, replacing the four value fields;
  - it remembers which definition and valuation the shown result was read
    under, so each change shows "Loading…" only on its own fields (F6).
- Tests: values, totals, `—` when a part is unset, zero improvements, no old
  value while loading, one parcel read per page load, a failed list, an unknown
  ID never sent, and the map not recreated or moved.

**4.** `feat: show a valuation's values on the improvement page`

- `src/api/improvements.ts` and the loader pass the valuation.
- `src/routes/ImprovementPage.tsx`: the selector, two fields, the note, and F7.
- Tests: as in step 3, where they apply. The existing test that no
  `valuationId` is sent changes to expect the selected one.

**5.** `docs: the valuation selector`

- `README.md`: Civil OS v0.11.1 or later, for the local stack and in "Upgrading to
  v0.5.0", which now says v0.11.0.
- `docs/mvp/spec.md`: the "No search params" rule, the parcel pane's value
  fields, the minimum version, and "Changed by".
- `docs/improvement-page/spec.md` and `smoke.md`: values are shown.
- The other smoke checklists: v0.11.1 or later.
- New `docs/valuation-selector/smoke.md`.

## Smoke run

Headless Firefox against Civil OS v0.11.1, in its own compose project
(`civil-os-e2e`), removed afterwards. If something else holds its ports, the agent
asks the owner. It covers the new checklist, and the existing ones again, because
every link changes.

Market values the new checklist expects:

| Parcel | Valuation | Land | Improvements | Total |
|---|---|---|---|---|
| 2 | 2025-01-01 | $110,000.00 | $84,000.00 | $194,000.00 |
| 2 | 2023-01-01 | — | — | — |
| 16, whose building was demolished in 2024 | 2025-01-01 | $180,000.00 | $0.00 | $180,000.00 |
| 16 | 2023-01-01 | $170,000.00 | $108,000.00 | $278,000.00 |
| 18, built on in 2024 | 2025-01-01 | $190,000.00 | — | — |
| 18 | 2023-01-01 | $180,000.00 | $0.00 | $180,000.00 |

They're worked out from the fixtures' description. If the app shows something
else, find out which is wrong before changing either. Assessed values are 90% of
these.

It also covers a shared link in a new browser session, an unknown ID, a malformed
one, pinning the latest valuation and returning to "Latest", Back, and signing in
with the parameter in the URL.

## Proof (in the PR description)

| Spec's success criterion | Shown by |
|---|---|
| Open a parcel, choose an older valuation, and see its values | Step 3's tests; the smoke table above |
| Someone else who opens the URL sees the same valuation | The sign-in test; the smoke run's new session |
| No value without its valuation visible in the selector | The loading, failed list and unknown ID tests |

## Release note

```
BEGIN_COMMIT_OVERRIDE
feat!: choose which valuation's values to show

BREAKING CHANGE: needs Civil OS v0.11.1 or later, not only v0.11.0. On v0.11.0, older valuations can show missing or incomplete values with no error. Upgrade Civil OS first, then Record Keeper. config.json doesn't change.
END_COMMIT_OVERRIDE
```

The 0.5.0 changelog will also carry the Civil OS 0.11 update's note, which says
v0.11.0. This one says that v0.11.1 is what's needed.

After this merges, check that #46 still says 0.5.0 and lists both changes. The
owner then merges it.

## Risks

- **0.5.0 merged too early.** The selector would then need a release of its own,
  0.6.0, and the README would need its own upgrade note.
- **The neighborhood page fix waits too.** Until 0.5.0 is out, Record Keeper 0.4.0
  on Civil OS v0.11 says that every neighborhood has no definitions.
- **An older Civil OS shows incomplete values with no error.** The app can't
  detect it. The README and release note give the minimum.
- **A valuation created before its values are loaded** becomes the default once
  its date arrives, and shows `—`. The spec accepts this until Civil OS has a
  status for valuations.

## As built

Built as planned, with these details:

- **The selector's own tests are in step 3's commit,** since no page shows it
  before then.
- **The Values table is directly under the selector,** above the parcel's heading.
  The owner asked for this on 2026-12-29, after the smoke run below. The spec is
  updated.
- **The Values table is its own component,** `src/components/ValuesTable.tsx`.
- **A failed list is tried again** when a page that uses it opens, as the
  neighborhood definitions are. Its error shows once that attempt fails.
- **If another valuation's read fails on the improvement page,** the selector
  stays beside the error, so the user can choose again.
- **Smoke run,** 2026-12-29, Firefox against Civil OS v0.11.1: the new checklist
  and the MVP, address search and improvement ones pass, with the values in the
  table above. The address search checklist's screen reader section wasn't run.
