# Spec: valuation selector

| | |
|---|---|
| **Author / product owner** | Jackson |
| **Date** | 2026-12-29 |
| **Status** | Draft. Written from a spec brainstorm on 2026-12-29. Accepted when merged. |
| **Intent** | None. Written straight from the brainstorm. The MVP and [improvement page](../improvement-page/spec.md) specs both left choosing a valuation to a later spec. |
| **Depends on** | The Civil OS read rule, [civil-os `docs/archive/valuation-read-rule/spec.md`](https://github.com/civil-labs/civil-os/blob/main/docs/archive/valuation-read-rule/spec.md), in a Civil OS release. |

People use Record Keeper to look up a property's current and historical
values. Today it shows none: the value fields are always empty, because the
app never tells Civil OS which valuation to read. This spec adds a selector
for the valuation, and shows its values on the parcel pane and the improvement
page.

## Decisions

| Question | Decision |
|---|---|
| What the selection changes | **Values only.** The owner, address, land use and buildings shown stay current. |
| Where the selector is | **At the top of the parcel pane and of the improvement page.** Both use one selection. |
| Its label and options | **"Valuation"**, with **"Latest"** first, then each valuation's date, newest first. The API has no name or period for a valuation. |
| Default | **The latest valuation dated now or earlier.** Future ones can still be chosen. |
| Where the choice is kept | **In the URL, as `?valuationId=…`**, and nowhere else. It isn't remembered in the browser, so nobody comes back later to old values without noticing. |
| Money | **US dollars, always with cents:** `$125,000.00`. The API doesn't provide a currency. |
| Totals | **On the parcel pane:** land plus improvements, for market and for assessed values. |

## The URL

- **Name:** `valuationId`, in camelCase like the path parameters, as the
  [MVP spec](../mvp/spec.md) planned. It's the app's first query parameter,
  and a trial for later showing whole records as of a date.
- **Scope:** every signed-in page accepts it, and navigation inside the app
  keeps it: links, map clicks, search picks and the navbar. A user can go from
  a parcel to its owner to another parcel without losing the selection. Pages
  with no values ignore it.
- **Without it,** the default applies, and the app doesn't add it. So a link
  without it can show a newer valuation later.
- **Choosing a dated option adds it,** which pins the link to that valuation,
  even when it's the one "Latest" stands for.
- **Choosing "Latest" removes it,** so the default applies again.
- **Choosing adds a history entry,** so Back returns to the previous
  selection.
- **Signing in** keeps it, as part of the return URL.

## Which valuation is read

The list comes from `ValuationsService.GetValuations`. The app loads it on
start, beside the neighborhood definitions, and keeps it for the session.

| Situation | Selected | Selector shows |
|---|---|---|
| The URL names a valuation in the list | That one | Its date |
| No `valuationId` | The latest with `valuation_timestamp` at or before now | "Latest", with its date |
| No `valuationId`, and every valuation is in the future | None | "Choose a valuation" |
| The URL names anything else, malformed or unknown | None | "Choose a valuation", and "This link's valuation wasn't found. Choose another to see values." |
| There are no valuations | None | "No valuations", in place of the selector |
| The list is loading | None yet | A disabled "Loading…" |
| The list failed to load | None | The error |

- **"Latest" names its valuation,** as in "Latest (2025-01-01)", so the date
  behind the values is always visible. That valuation is also in the list under
  its own date. With no valuation dated now or earlier, there's no "Latest"
  option.
- **No fallback for an unknown valuation.** Showing the latest values under a
  link that asked for others would be misleading.
- **With none selected,** records are read without a `valuationId`, and values
  show as `—`. The rest of the page works as usual.
- **An ID that isn't in the list is never sent** to Civil OS.
- **Order and ties:** newest first, then by ID, so the default is always the
  same one.

**Dates** are shown as `2025-01-01`, in UTC. The browser's time zone could
show the day before. If two valuations have the same date, each option also
shows its ID. A valuation with no date shows its ID, comes last, and is never
the default.

## Parcel pane

The selector goes under the neighborhood definition selector, and like it
stays in place when the selected parcel changes.

A new **Values** section, directly under the selector and above the parcel's
heading, replaces the four value fields in the lists below. There, a change of
valuation shows without scrolling:

| | Market | Assessed |
|---|---|---|
| Land | `marketLandValue` | `assessedLandValue` |
| Improvements | `totalMarketImprovementValue` | `totalAssessedImprovementValue` |
| **Total** | Land + improvements | Land + improvements |

- **A total needs both parts.** If either is unset, the total is `—`. A partial
  sum would look like a real total. Civil OS returns zero improvements value
  for a parcel that had no buildings, so vacant land still gets a total.
- **A note under the table,** when a valuation is selected: "Improvement values
  are for the buildings on the parcel at the valuation's date. Everything else
  on this page is current." A demolished building's value can be in the total
  while the building isn't in the list below.

## Improvement page

- The selector goes at the top of the page.
- **Two new fields,** "Market value" and "Assessed value", go after "Effective
  year built" and before "Properties".
- A note, when a valuation is selected: "Values are from the selected
  valuation. Everything else on this page is current."

This replaces the improvement page spec's decision not to show values.

## Changing the selection

- The map, the selected parcel and the scroll position stay as they are.
- **Old values never appear under a new date.** Until the new read arrives,
  every value shows "Loading…" and the other fields keep their contents.
- If the read fails, the page shows the error, as it does for any record.
- Each valuation's read is cached separately, so switching back is immediate.

The loaders wait for the valuations list before reading a parcel or
improvement, so a page load reads the record once, not once without values and
again with them. Hovering a link preloads the record under the current
selection.

## Money

- Values arrive as decimal strings with up to 15 digits before the point and 4
  after. **They're added and formatted exactly,** never through a JavaScript
  number, which can't hold them all.
- Shown with a dollar sign, thousands separators and two decimals, rounded
  half away from zero. Negative values show as `-$1,250.00`.
- **The total is added before rounding,** so it can differ by a cent from the
  sum of the two rounded parts.
- Unset shows as `—`. A recorded zero shows as `$0.00`.

Sale prices and other amounts in the app aren't changed.

## Civil OS version and order of work

1. **Civil OS** releases the read rule. Without it, an older valuation can
   show improvement values with no land value, historical totals can leave out
   demolished buildings, and vacant parcels get no total.
2. **The Civil OS 0.11 update** (intent in PR #39) lands here. The read rule
   comes after 0.11, so this work builds on that update.
3. **This feature** ships, with the README and release notes giving the first
   Civil OS release that has the read rule as the minimum.

The API's fields don't change, so this feature needs no newer
`@civil-labs/civil-os-api` than that update brings.

## Areas of concern

- **The app can't detect an older Civil OS.** It would show the incomplete
  values above with no error, so the minimum version matters.
- **Valuations with no values yet.** Civil OS plans to let a valuation exist
  before its values are loaded. Once dated now or earlier, it would become the
  default, and values would show as `—`. When Civil OS adds a status, the
  default should skip those.
- **US dollars are an assumption.** A deployment elsewhere needs a currency
  setting first.

## Testing

**Fixtures:** the fake Civil OS serves `GetValuations`, with two past
valuations and a future one, and returns different values for each.

**Unit tests:**
- choosing the valuation: every row of the table above, a valuation dated
  exactly now, ties, and one with no date;
- dates in UTC under a US time zone;
- money: zero, negative, rounding, the largest value the API allows, and sums
  that a JavaScript number would get wrong.

**Page and router tests:**
- The parcel pane and improvement page read with the selected valuation, and
  show its values, totals and notes.
- A total is `—` when either part is unset, and is right when improvements are
  zero.
- Choosing a dated option adds it to the URL, including the one "Latest" stands
  for. Choosing "Latest" removes it. Back restores the previous one.
- The parameter survives a record link, a map click, a search pick, the navbar
  link, the redirect from `/`, and signing in.
- Malformed and unknown IDs show the message, and aren't sent to Civil OS.
- A failed list shows its error, and the record still loads.
- While a new selection loads, no old value is on the page.
- A page load reads the record once.
- The map isn't recreated when the selection changes.

**Smoke checklist** (`docs/valuation-selector/smoke.md`), against a Civil OS
local stack with the read rule. Its fixtures gain an earlier valuation, a
demolished building and a formerly vacant parcel. The checklist covers both
valuations on each of those, a shared link in a new browser session, and an
unknown ID.

**Docs that change:** the MVP spec's "No search params" rule, and the
improvement page's spec and smoke checklist, which say no values are shown.

## Success criteria

- A user can open a parcel, choose an older valuation and see its land,
  improvement and total values.
- Someone else who opens that URL sees the same valuation selected.
- No page shows a value without the valuation it came from being visible in
  the selector.

## Out of scope

- **Whole records as of a date,** including past owners and buildings.
- **Retired parcels and demolished improvements.** Their pages still say
  they're not found, even if an older valuation has values for them.
- Comparing valuations side by side.
- Values on the address, party and transfer pages, or on the map.
- A valuation's name, period or status, until the API has them.
- Editing values.
