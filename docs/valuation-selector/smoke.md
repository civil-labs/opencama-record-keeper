# Valuation selector: smoke checklist

This checklist walks [the valuation selector spec](spec.md) against the Civil OS
local stack and its synthetic data. Run it before calling a change to the
selector, or to the values on the parcel pane or improvement page, done.

## Setup

Set up as in [the improvement page checklist](../improvement-page/smoke.md#setup),
with Civil OS **v0.11.1 or later**. v0.11.0 gives wrong values in section 2.

| Short ID | Full ID |
|---|---|
| parcel N | `a0000000-0000-4000-8000-0000000000NN` |
| improvement 13 | `53000000-0000-4000-8000-000000000013` |
| valuation 1, 2025-01-01 | `60000000-0000-4000-8000-000000000001` |
| valuation 2, 2023-01-01 | `60000000-0000-4000-8000-000000000002` |

## 1. The selector

- [ ] `/parcels` shows it under the neighborhood definition selector, reading
      "Latest (2025-01-01)". Its options are that, `2025-01-01` and `2023-01-01`.
- [ ] The URL has no `valuationId`.

## 2. Values on the parcel pane

Assessed values are 90% of these market values. Choose each date in the selector.

| Parcel | Valuation | Land | Improvements | Total |
|---|---|---|---|---|
| 2 | 2025-01-01 | $110,000.00 | $84,000.00 | $194,000.00 |
| 2 | 2023-01-01 | — | — | — |
| 16, whose building was demolished in 2024 | 2025-01-01 | $180,000.00 | $0.00 | $180,000.00 |
| 16 | 2023-01-01 | $170,000.00 | $108,000.00 | $278,000.00 |
| 18, built on in 2024 | 2025-01-01 | $190,000.00 | — | — |
| 18 | 2023-01-01 | $180,000.00 | $0.00 | $180,000.00 |

- [ ] The Values table is directly under the selector, above the parcel's heading.
- [ ] The values match, with the note about the buildings under the table.
- [ ] While another valuation loads, the values read "Loading…" and the other
      fields keep their contents. No old value shows under the new date.
- [ ] The map and the highlighted parcel don't move or flicker.
- [ ] Opening a parcel's URL reads the parcel once.

## 3. The URL

- [ ] Choosing `2025-01-01` adds its `valuationId`, although "Latest" already
      stood for it. Choosing "Latest" removes it.
- [ ] Back returns to the previous choice each time.
- [ ] With `2023-01-01` chosen, each of these keeps the `valuationId`: a record
      link, a click on another parcel on the map, a search pick, and "Parcels" in
      the navbar.
- [ ] Hovering a parcel link, then clicking it, reads that parcel once.
- [ ] `/?valuationId=` with valuation 2's ID opens `/parcels` with it chosen.
- [ ] In a new private window, a parcel's URL with valuation 2 shows that
      valuation's values after signing in.

## 4. Links that don't work

For valuation ID `ffffffff-0000-4000-8000-000000000000`, then `1`, then `nope`,
on parcel 2:

- [ ] The selector reads "Choose a valuation", with "This link's valuation wasn't
      found. Choose another to see values." below it.
- [ ] Every value shows `—`, and there's no note. The rest of the pane is as usual.
- [ ] No request has the ID.
- [ ] Choosing "Latest" shows the values and clears the message.

## 5. Improvement 13

- [ ] The selector is at the top of the page. "Market value" and "Assessed value"
      read `$106,000.00` and `$95,400.00`, then `$96,000.00` and `$86,400.00`
      under `2023-01-01`.
- [ ] The note under the fields says the values are from the selected valuation.

## 6. Content Security Policy

- [ ] With `npm run build` and `npm run preview`, the console shows no violation
      during sections 1 to 5.
