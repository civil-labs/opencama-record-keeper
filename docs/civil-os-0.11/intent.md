# Intent: update for Civil OS 0.11

| | |
|---|---|
| **Author / product owner** | Jackson |
| **Date** | 2026-12-28 |
| **Status** | Draft. Accepted when merged. |
| **Repo** | `opencama-record-keeper` |

## Problem

Civil OS v0.11.0, with public API v0.9.0, changes how neighborhoods work
([release notes](https://github.com/civil-labs/civil-os/releases/tag/v0.11.0)).
Each neighborhood now belongs to exactly one definition. Before, a
neighborhood listed every definition that used it.

| Message | Before | v0.11.0 |
|---|---|---|
| `Neighborhood` | `neighborhood_definition_ids`, a list | `neighborhood_definition_id`, one ID |
| `NeighborhoodDefinition` | `is_legal` | removed: every assignment is now dated |

Record Keeper 0.4.0 is built with `@civil-labs/civil-os-api` 0.6.1, and its
neighborhood page reads the old list. Against v0.11.0 the list is always
empty, so **every neighborhood's page says it has no definitions**. There's
no error, so the page is wrong without saying so.

That's the only break found. With the package at 0.9.0 and nothing else
changed, on `d05a9bf`:

- the typecheck has one error, in `src/routes/LookupPage.tsx`, where the
  page reads the old field;
- 286 of 287 tests pass. The one that fails checks that list.

The other removals since 0.6.1, `UpdateParcel` and `DexService`, aren't used
here.

## Proposed outcome

1. **A neighborhood's page names its one definition**, with a label in the
   singular.
2. **Record Keeper uses `@civil-labs/civil-os-api` 0.9.0**, pinned exactly,
   as before.
3. **Everything else looks and works as it does now**, including the
   definition selector and a parcel's neighborhood under the selected
   definition.
4. **A release**, whose notes say which Civil OS version it needs.

## Success criteria

- Typecheck, lint, tests and build pass with the 0.9.0 package.
- Against a v0.11.0 local stack, a neighborhood's page shows the name of its
  definition.
- The smoke checklists pass against the same stack: sign-in, the map, a
  parcel, search, and the improvement, party and address pages.
- Test fixtures match v0.11.0: each neighborhood has one definition.
- The docs that describe a neighborhood's definitions, and the README's
  Civil OS version, are up to date.

## Affected users and systems

- **Users** see the right definition on a neighborhood's page. Nothing else
  changes.
- **Deployments** already on v0.11.0 can take the release at once. There's
  no new setting in `config.json`.

## Constraints

- **Upgrade order.** Record Keeper 0.4.0 still runs against v0.11.0, apart
  from this page. So a deployment can upgrade Civil OS first, and Record
  Keeper soon after.
- **Read-only.** Record Keeper gains no writes.
- **Public repo:** no deployment names, hostnames or data in code, docs or
  examples.

## Questions for the spec

- **Civil OS v0.10.0.** Must the new release also work there? The new field
  doesn't exist in v0.10.0, so the page would have no definition to show.
  Suggested: no, it needs v0.11.0 or later.
- **Layout.** Should the definition become a field beside the ID and name, or
  keep its own section? A field fits one value better, but the section loads
  and fails on its own today.

## Out of scope

- **v0.11.0's new features:** editing neighborhoods, parties, land uses,
  improvement types and affordance types; background operations; and
  modeling datasets. Each needs its own intent if Record Keeper is to use it.
- **Showing past neighborhoods.** v0.11.0 can return a parcel's neighborhoods
  as of a date, but Record Keeper shows the present.
- **Upgrading any deployment.** That happens where each one is managed.
