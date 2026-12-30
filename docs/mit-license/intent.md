# Intent: license Record Keeper under MIT

| | |
|---|---|
| **Author / product owner** | Jackson |
| **Date** | 2026-12-29 |
| **Status** | Draft, written at the owner's request without a brainstorm. Accepted when merged. |
| **Repo** | `github.com/civil-labs/opencama-record-keeper` |

## Problem

This repo is public but has no license. Anyone can read the code on GitHub, but
nothing says they may use, change or share it. By default, copyright law reserves
those rights:

- **Offices and their vendors can't safely adopt it.** Many won't run or adapt
  software without a license.
- **Contributors don't know the terms** their work would be shared under.
- **It doesn't match its siblings.** Civil OS and OpenCAMA Model Runner are both
  MIT.

## Proposed outcome

1. **A `LICENSE` file at the root** holds the MIT license, with the same text and
   copyright line as Civil OS and Model Runner: `Copyright (c) 2026 Civil Labs LLC`.
2. **The README says so,** in a License section that links to the file.
3. **`package.json` has `"license": "MIT"`.**
4. **GitHub recognises it** and shows MIT on the repo's page.

## Affected users and systems

- **Anyone using or adapting the code** gets clear permission. They must keep the
  copyright and license notice.
- **The app and its deployments:** no change in behaviour.

## Constraints

- **The standard MIT text, unedited,** so that GitHub and license scanners
  recognise it.
- **It covers only our own code.** Dependencies, fonts, map data and other
  third-party material keep their own licenses.
- **It can't be taken back** for copies people already have.

## Success criteria

- GitHub's license API reports `MIT` for the repo.
- `LICENSE` is identical to the one in Civil OS.
- Any code or assets copied from elsewhere allow this, and keep their notices.

## Questions for the spec

- **Is a spec needed?** This may be small enough to go straight to one PR.
- **Does Civil Labs own all of it?** Every commit so far is the owner's or the
  release bot's. The only copied code a quick search found is two scripts from
  Civil OS, which is also Civil Labs' and MIT.
- **Do the published images need the notices?** The image holds the built app,
  which includes third-party packages, and has no license file for our code.

## Out of scope

- A license header in each source file.
- A contributor agreement.
- Changing any other repo's license.
