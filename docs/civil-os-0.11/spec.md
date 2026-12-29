# Spec: update for Civil OS 0.11

| | |
|---|---|
| **Author / product owner** | Jackson |
| **Date** | 2026-12-29 |
| **Status** | Draft. Accepted when merged, after [`intent.md`](intent.md) (#39). |
| **Intent** | [`intent.md`](intent.md). One change from it: the package is pinned to 0.9.1, not 0.9.0, which came out after the intent was written. |
| **Depends on** | Civil OS **v0.11.0** and `@civil-labs/civil-os-api` **0.9.1** (public-api v0.9.1), both released. |

This spec moves Record Keeper from `@civil-labs/civil-os-api` 0.6.1 to 0.9.1,
and fixes the one page that breaks. The order of the work goes in `plan.md`.

## What changed in Civil OS

| Change since 0.6.1 | Effect here |
|---|---|
| `Neighborhood.neighborhood_definition_ids`, a list, became `neighborhood_definition_id`, one ID | **The neighborhood page breaks.** See [below](#the-neighborhood-page). |
| `NeighborhoodDefinition.is_legal` is removed | None. It isn't read. |
| `UpdateParcel` and `DexService` are removed | None. They aren't called. |
| Parcel reads return a parcel with no geometry, without a `feature_id`. They used to leave it out. | No code change. The pane already says "This parcel has no map geometry.", with a test. A smoke check is out of date. |
| A party may have no mailing address | No code change. The party and transfer pages show `—`. |
| 0.9.1: a named valuation picks its own values | None. Record Keeper names no valuation yet. |

This was checked by installing 0.9.1 on `dd84a85` with nothing else changed.
Typecheck and lint each give one error, both on the line of
`src/routes/LookupPage.tsx` that reads the old field, and 286 of 287 tests
pass. The one that fails checks the list of definitions.

## Decisions

| Question | Decision |
|---|---|
| Version pin | **Exactly `0.9.1`.** |
| Which Civil OS the app needs | **v0.11.0 or later, nothing lower.** No fallback for older versions, and no version check at startup. |
| Neighborhood page | **The definition is a field beside the ID and name.** The separate section goes. |
| Release | **Minor, 0.5.0,** marked breaking because the minimum Civil OS version goes up. |
| Anything else | **No.** See [Out of scope](#out-of-scope). |

## The neighborhood page

| Field | Value |
|---|---|
| ID | `id` |
| Name | `name` |
| Neighborhood definition | The name of the definition `neighborhoodDefinitionId` points to, as plain text |

- **Where the name comes from:** `neighborhoodDefinitionsQuery`, which the app
  already fetches once on load. The page makes no new request.
- **It's a `record` field** of type `neighborhoodDefinition`, like the other
  labeled references. Definitions have no page, so it isn't a link.
- **While the definitions load, or if they fail,** the field shows the
  definition's ID and the rest of the page works. This replaces the error
  alert that the old section showed.
- `DefinitionsSection` is deleted, along with the "Neighborhood definitions"
  heading and "None.".

Everything else keeps its behavior: the definition selector, a parcel's
neighborhood under the selected definition, the map, search, and the other
record pages. Any other visible difference is a bug.

## Docs

| File | Change |
|---|---|
| `README.md` | The local stack must be Civil OS v0.11.0 or later. A short upgrade section for v0.5.0, per [Rollout](#rollout). |
| `docs/mvp/spec.md` | The SDK pin and Civil OS version, the neighborhood page's definition, and this spec under "Changed by" |
| `docs/mvp/smoke.md` | v0.11.0 or later, and the checks below |
| `docs/address-search/smoke.md`, `docs/improvement-page/smoke.md` | v0.11.0 or later |

`docs/civil-os-access-tokens/` stays as it is: it records an upgrade between
two older versions.

**Checks to correct in `docs/mvp/smoke.md`,** because Civil OS's fixtures
changed:

- **Section 4, the second definition:** "Fixture market areas" is now "Fixture
  wards", and parcel 2's neighborhood under it is "Fixture Ward A".
- **Section 7, parcel 21:** it now opens, and the pane says "This parcel has no
  map geometry.". Only voided parcel 20 says "No parcel with this ID.".
- **New: neighborhood pages.** Under "Fixture wards", parcel 7's neighborhood is
  "North Fixture", and its page's definition is "Fixture wards". Parcel 2's
  "North Fixture", under "Fixture districts", is a different page, with
  "Fixture districts".

If the smoke run finds another check that no longer matches the fixtures,
correct it in the same PR. If the app is what's wrong, stop: this spec missed
something.

## Tests

- **`LookupPage.test.tsx`:** the neighborhood test becomes two:
  - the page shows its definition's name, as plain text and not a link;
  - when the definitions request fails, it shows the definition's ID, with no
    error alert, and the ID and name fields are still there.
- **Fixtures:** each neighborhood has one `neighborhoodDefinitionId`, in
  `src/test/fixtures.ts` and `LookupPage.test.tsx`.
- **Existing tests** pass otherwise unchanged.

## Success criteria

1. Typecheck, lint, tests and build pass with 0.9.1.
2. No code or test reads `neighborhoodDefinitionIds`.
3. Against a local Civil OS stack at v0.11.0 or later, both "North Fixture"
   pages name the right definition.
4. The MVP, address search and improvement page smoke checklists pass against
   the same stack.

## Rollout

- **Order:** Civil OS v0.11.0 first, then Record Keeper v0.5.0. In between,
  0.4.0 works, except that every neighborhood's page says it has no
  definitions.
- **Against an older Civil OS,** 0.5.0 isn't supported. The neighborhood page
  would show `—` for the definition.
- **`config.json`** doesn't change.
- **Rolling back** to 0.4.0 needs nothing else.

**Release:** the PR title is `feat!: support Civil OS 0.11`. The `!` is what
makes it 0.5.0: before 1.0, release-please here gives a plain `feat` only a
patch bump. A squash merge can drop the breaking-change footer, so the PR body
carries it:

```
BEGIN_COMMIT_OVERRIDE
feat!: support Civil OS 0.11

BREAKING CHANGE: needs Civil OS v0.11.0 or later. Upgrade Civil OS first, then Record Keeper. config.json doesn't change.
END_COMMIT_OVERRIDE
```

## Out of scope

- **Civil OS 0.11's new features:** editing records, background operations, and
  modeling datasets.
- **Past neighborhoods.** Record Keeper shows the present.
- **A page for neighborhood definitions.**
- **The valuation selector.** It has its own spec (#41), and needs Civil OS
  v0.11.1. Its release raises the minimum.
- **Upgrading any deployment.** That happens where each one is managed.
