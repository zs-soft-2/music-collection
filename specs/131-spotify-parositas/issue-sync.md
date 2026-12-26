# Issue sync: #131 "Spotify-párosítás gomb az album űrlapján"

`130-spotify-match-album` @ `9586cdee` (the feature branch `131-spotify-parositas` was started from it, as the
maintainer decided). 2026-12-24. Summary: 11 ✅ · 4 ⚠️ · 0 ❌ · baseline green.

## Current-state claims

| # | Claim | Status | Evidence / correction |
|---|---|---|---|
| 1 | Chain: component → store → effect → data service → callable | ⚠️ | The album form's chain is component → `AlbumFormService` → `AlbumStateService` → `AlbumDataService` → client (`album-form.service.ts:237`, `album-data.service.impl.ts:107`). Store/effect exist only for deletion (`deletion/`). |
| 2 | Writes go through `FirestoreSyncService` | ⚠️ | That is the client class. The server equivalent is `apps/functions/src/catalog-sync.ts` (`stamp`, `touchCatalog`, feature key `track`). |
| 3 | The candidate list comes from the existing logic | ⚠️ | `matchAlbum` returns only the best candidate; a list needs a new pure function over `scoreAlbumCandidate`. |
| 4 | New secrets `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | ⚠️ | No `defineSecret`, tf entry or CI setting exists. Needs `infra/environments/{dev,prod}/main.tf`, `tofu apply`, manual values; blocks the functions deploy until set. |
| 5 | Spotify link field and its validator exist | ✅ | `album-util.service.impl.ts:35-41`, `parseSpotifyAlbumId`. |
| 6 | A comparison dialog exists to mirror | ✅ | `album-form.component.html` ~323 (`externalComparison`). |
| 7 | The matching logic runs in a function | ✅ | `spotify-match.ts`, `spotify-client.ts` are script-free; only the bundle reader and the batch are `.mjs`-only. |
| 8 | Tracks live in `track/{uid}` | ✅ | `albumUid`, `releaseUid`, `index`, `spotifyTrackId`. |
| 9 | i18n in three languages | ✅ | `libs/core/i18n/assets/i18n/{en,hu,de}.json`, `ui.albumForm.*`. |
| 10 | No overlap with other branches | ✅ | No branch or `specs/` directory touches the album form or Spotify. |

## Docs

| Requirement / section | Change | File |
|---|---|---|
| Architecture: layers | Corrected to the form's real chain | `docs/technikai/architektura/spotify-parositas.md` |
| Architecture: writes | `catalog-sync.ts` instead of `FirestoreSyncService` | same |
| Architecture: permission | `updateAlbumEntity` | same |
| REQ-SPOT-001…006 | Unchanged | `docs/felhasznaloi/spotify-parositas.md` |

## Constitution

| Principle | Status |
|---|---|
| VI. Layer chain | ⚠️ The form is not store-based; the existing chain is followed (decision 1) |
| XIII. Functions are their own project | ✅ |
| XIX. Verification on dev, deploy only with the maintainer | ⚠️ the callables and secrets need the maintainer's go-ahead |
| III., XI. Tests and test levels | ⚠️ no spec mocks `httpsCallable` and callable specs test pure helpers: logic goes into pure functions |
| XVII. Writes through wrappers | ✅ server side through `catalog-sync.ts` |

## Baseline tests

| Command | Result | Failing |
|---|---|---|
| `npx nx test functions --testFile=spotify` | 2 suites, 67 tests passed | — |
| `npx nx test domain-album` | 18 suites, 59 tests passed | — |

The album form's external load has no test today.

## Approved acceptance criteria

Approved at the gate on 2026-12-24 (the same text as the table in `spec.md`; the `REQ` column and the AC-6 wording were
added later, with the analysis fixes).

| AC | Given / When / Then | REQ | Verification |
|---|---|---|---|
| AC-1 | The admin on the album form with a name and an artist and an empty Spotify field presses the button and Spotify has an exact match: the field is filled with the album's link, the form is changed, nothing is written | REQ-SPOT-001 | unit |
| AC-2 | The matching function marks only the same title by the same artist as exact, never a near match | REQ-SPOT-002 | functions |
| AC-3 | A filled Spotify field is not replaced by the button | REQ-SPOT-003 | unit |
| AC-4 | With near matches only, candidates are listed with links; a choice goes into the field, closing leaves it | REQ-SPOT-006 | unit |
| AC-5 | The song comparison is shown; after confirmation the `spotifyTrackId`s are written to the `track` documents (`stamp` + `touchCatalog('track')`), never overwriting | REQ-SPOT-005 | functions + manual |
| AC-6 | Both kinds of the callable and the button need `updateAlbumEntity`: the server answers `permission-denied`, the button is hidden | REQ-SPOT-004 | functions + unit |
| AC-7 | No match or an error gives a clear message and the button can be used again | REQ-SPOT-001 | unit |
| AC-8 | The search uses the token of the Spotify connection already made in the user's profile: nothing is asked a second time on the form, there is no shared server secret, the server neither stores nor logs the token; with no connection or a rejected token an understandable message appears (connect / sign in again in the profile) | REQ-SPOT-001, REQ-SPOT-005 | unit |
| AC-9 | Every new label exists in `en`, `hu`, `de` | REQ-SPOT-001 | unit |

## Decisions taken at the gate

1. Layer chain: the existing album form chain.
2. Permission: `updateAlbumEntity` (an admin passes it too).
3. The acceptance criteria AC-1…AC-9 approved as listed in `spec.md`.

## Change

AC-8 was reworded on the maintainer's decision, twice: shared server secret → every user's own keys → finally the access token of the Spotify connection already made in the profile (sent per request, nothing stored on the server). The row 4 finding above (new secrets, `tofu apply`) is withdrawn: no secret, no tofu entry, no deploy precondition. Verification changed from manual to unit.
