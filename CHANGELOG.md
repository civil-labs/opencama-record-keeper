# Changelog

## [0.5.0](https://github.com/civil-labs/opencama-record-keeper/compare/v0.4.0...v0.5.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* needs Civil OS v0.11.1 or later, not only v0.11.0. On v0.11.0, older valuations can show missing or incomplete values with no error. Upgrade Civil OS first, then Record Keeper. config.json doesn't change.
* needs Civil OS v0.11.0 or later. Upgrade Civil OS first, then Record Keeper. config.json doesn't change.

### Features

* choose which valuation's values to show ([8170dd0](https://github.com/civil-labs/opencama-record-keeper/commit/8170dd0e1a77db2bf1791169fbdba82fcbc3d52f))
* support Civil OS 0.11 ([5bcf680](https://github.com/civil-labs/opencama-record-keeper/commit/5bcf6809db507afc648a35e1c1f33180174f78a6))

## [0.4.0](https://github.com/civil-labs/opencama-record-keeper/compare/v0.3.1...v0.4.0) (2026-12-02)


### ⚠ BREAKING CHANGES

* config.json needs "scope", the full scope string the app signs in with; it must include openid and should include offline_access. The app now sends the access token to Civil OS, not the ID token. For Civil OS v0.9.0 with Dex, use "openid profile email offline_access audience:server:client_id:<audience>". Upgrade in this order: create the audience client in Dex with this app's client ID in its trustedPeers (until then, Dex refuses sign-in for that scope); then deploy this release with the new config.json (it works with Civil OS v0.8.0); then upgrade Civil OS to v0.9.0.

### Features

* call Civil OS with access tokens for its audience ([66d771e](https://github.com/civil-labs/opencama-record-keeper/commit/66d771e8fdd56c2413d3d1147a7f53030e5b7c00))

## [0.3.1](https://github.com/civil-labs/opencama-record-keeper/compare/v0.3.0...v0.3.1) (2026-11-26)


### Features

* add the improvement page ([#31](https://github.com/civil-labs/opencama-record-keeper/issues/31)) ([47246ea](https://github.com/civil-labs/opencama-record-keeper/commit/47246ea939d6ecd65593cb802254dcd212926875))

## [0.3.0](https://github.com/civil-labs/opencama-record-keeper/compare/v0.2.0...v0.3.0) (2026-11-24)


### ⚠ BREAKING CHANGES

* show bathrooms as full and half counts ([#27](https://github.com/civil-labs/opencama-record-keeper/issues/27))

### Features

* show bathrooms as full and half counts ([#27](https://github.com/civil-labs/opencama-record-keeper/issues/27)) ([ff9550d](https://github.com/civil-labs/opencama-record-keeper/commit/ff9550d55a141aabc58e7e7edcdaa176cee06b3d))

## [0.2.0](https://github.com/civil-labs/opencama-record-keeper/compare/v0.1.1...v0.2.0) (2026-11-22)


### ⚠ BREAKING CHANGES

* run against civil-os 0.6 and public API 0.5 ([#25](https://github.com/civil-labs/opencama-record-keeper/issues/25))

### Features

* run against civil-os 0.6 and public API 0.5 ([#25](https://github.com/civil-labs/opencama-record-keeper/issues/25)) ([64c190a](https://github.com/civil-labs/opencama-record-keeper/commit/64c190a0e4e1109d742c470afc13c03ab25e78a0))

## [0.1.1](https://github.com/civil-labs/opencama-record-keeper/compare/v0.1.0...v0.1.1) (2026-11-21)


### Features

* search parcels by address from the navbar ([#21](https://github.com/civil-labs/opencama-record-keeper/issues/21)) ([24b903b](https://github.com/civil-labs/opencama-record-keeper/commit/24b903b05380dd24369757b96faebef2e46b1f25))

## 0.1.0 (2026-11-20)


### Features

* serve the app from a container image ([#12](https://github.com/civil-labs/opencama-record-keeper/issues/12)) ([3087e4f](https://github.com/civil-labs/opencama-record-keeper/commit/3087e4f8fbdad277e3a2eaef4d50f4bd079c4b58))
