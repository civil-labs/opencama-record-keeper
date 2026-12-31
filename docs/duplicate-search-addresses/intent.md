# Intent: parcels that share an address in search

| | |
|---|---|
| **Author / product owner** | Jackson |
| **Date** | 2026-12-29 |
| **Status** | Draft. Accepted when merged. |
| **Repo** | `opencama-record-keeper` |

## Problem

Address search lists one entry per parcel, and shows only the address. When
two parcels have the same address, the list shows it twice, with nothing to
tell the entries apart. Each opens its own parcel, but the user has to try
them to find the right one.

This was always possible. It's likelier since public API 0.8.0, because search
now also returns parcels with no map geometry, which it used to leave out. The
smoke run for the Civil OS 0.11 update found it: in the synthetic data, parcels
2 and 21 are both at "2 Fixture Way", and parcel 21 has no geometry.

## Where the fix probably belongs

**In the jurisdiction's data, not in Record Keeper.** The owner's position:

- **Condos should not be parcels.**
- **Each condo should have its own address,** distinct from the others in the
  building.

With data like that, most repeated entries should go away. A repeated address
in search is then a sign of data to clean up, and hiding it or decorating it
would make the problem harder to notice.

## Proposed outcome

1. **Jurisdictions know what's expected** of condos and addresses, before they
   load their data.
2. **Repeated addresses can be found,** so that they can be corrected at the
   source.
3. **Record Keeper's search stays as it is,** unless the questions below turn up
   repeated addresses that are correct.

## Success criteria

- The expected way to record condos and their addresses is written down where
  whoever prepares a jurisdiction's data will read it.
- For any deployment, someone can list the addresses that more than one current
  parcel uses.

## Affected users and systems

- **People who search** see fewer repeated entries as the data improves. Until
  then, they still have to open each one.
- **Jurisdictions** correct their own records.
- **Civil OS** may need a docs change. Its public API README gives "a
  condominium unit" as an example of a parcel with no shape, which contradicts
  the position above.

## Constraints

- **Record Keeper is read-only.** It can't correct the data.
- **Don't hide entries.** Dropping a repeated address would make a real parcel
  impossible to find by search.
- **Public repo:** no jurisdiction names or data in code, docs or examples.

## Questions for the spec

- **Is a spec needed at all?** If the answer is data cleanup, this may end as a
  docs change, with no change to Record Keeper.
- **How are condos recorded, if not as parcels?** As improvements on the
  building's parcel, each with its own address, is one option.
- **How would a user find a condo by address?** Search only covers parcels'
  addresses, so a condo that isn't a parcel wouldn't be listed.
- **Can two parcels correctly share an address?** For example, a vacant lot
  beside a house under the same owner. If so, would a small hint, such as "no
  map geometry", be worth adding?
- **Where should the list of shared addresses come from?** A documented query, a
  check when data is loaded, or a report.

## Out of scope

- **Correcting any jurisdiction's data.**
- **Merging or removing parcels** that share an address.
