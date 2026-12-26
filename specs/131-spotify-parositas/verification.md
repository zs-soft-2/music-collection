# Verification: Spotify-párosítás gomb az album űrlapján — issue #131 — 131-spotify-parositas @ 0762c2b2 — 2026-12-26

**Result**: READY FOR PR  (15 ✅ · 1 ⚠️ · 0 ❌)

The one ⚠️ is waived by the maintainer: the screens were not captured again (T033 dropped, "képek nem kellenek").
Five non-blocking review nits are listed under Open items.

## Acceptance criteria

| AC | criterion | verdict | evidence |
|---|---|---|---|
| AC-1 | Button next to the Spotify field; an exact match fills the field, nothing is written until Save | ✅ | `album-form.service.spec.ts` ("fills the Spotify field … (AC-1)"), `spotify-album.spec.ts` (match → matched); code `album-form.service.ts` `findOnSpotify`, `fillSpotifyLink`; observed on dev by the maintainer |
| AC-2 | Only the same title by the same artist is exact; a near match never fills | ✅ | `spotify-album.spec.ts` (`rankAlbumCandidates`, "matched … unsure" tests), `spotify-match.spec.ts`; code `spotify-album.ts` `matchSpotifyAlbum` |
| AC-3 | A filled Spotify field is never replaced | ✅ | `album-form.service.spec.ts` ("already filled"), `album-form.component.spec.ts`; code `findOnSpotify` guard |
| AC-4 | Near matches are listed with links; a choice fills the field, closing leaves it | ✅ | `album-form.service.spec.ts` ("Spotify candidates": lists, chooses, closes, ignores unknown id); dialog in `album-form.component.html` |
| AC-5 | Song comparison; after confirmation `spotifyTrackId` is written to `track` documents (`stamp` + `touchCatalog('track')`), never overwriting | ✅ | `spotify-album.spec.ts` (`pairSongs`, `apply` rules), `spotify-track-writer.spec.ts` (stamp, one touch, no overwrite), `album-form.service.spec.ts` ("Spotify songs"), `album-data.service.impl.spec.ts` (cache read-back); checked on dev in Firestore: `spotifyTrackId` set, `updatedAt` equals `sync/catalog` track version |
| AC-6 | Both kinds of the callable and the button need `updateAlbumEntity`; server `permission-denied`, button hidden | ✅ | `spotify-album.spec.ts` ("jogosultság (AC-6)", it.each match/apply; permission first, nothing touched when denied), `album-form.component.spec.ts` ("Spotify button (AC-6)": hidden / admin / permission); code `spotify-album.ts` `handleSpotifyAlbum`, `album-form.service.ts` `canMatchSpotify` |
| AC-7 | No match / error gives an understandable message; the button is usable again | ✅ | `album-form.service.spec.ts` (not-found, rate-limited, error, "button can be used again after a missing connection") |
| AC-8 | The search uses the token of the Spotify connection already made in the profile; nothing asked twice; no shared secret; the server neither stores nor logs the token; clear message without a connection or when Spotify rejects it | ✅ | `spotify-album.spec.ts` ("saját Spotify-tokenje": factory gets the token, malformed token rejected, read after permission, 400/401 → `failed-precondition`, no leak), `spotify-client.spec.ts` (user token, no refresh on 401), `spotify-album.client.spec.ts`, `spotify-access-token.provider.spec.ts`, `album-form.service.spec.ts` ("Spotify connection"); no `defineSecret`/secret in `functions-runtime.ts`; observed on dev (connect in the profile, then search works) |
| AC-9 | Every new label exists in `en`, `hu`, `de` | ✅ | `libs/core/i18n` `dictionaries.spec.ts` ("has exactly the keys English has" for hu and de) green; 17 new `ui.albumForm.spotify-*` keys in all three files |

## Docs

| requirement | evidence | verdict |
|---|---|---|
| REQ-SPOT-001 (button, search, messages) | AC-1, AC-7, AC-8 | ✅ |
| REQ-SPOT-002 (exact match only) | AC-2 | ✅ |
| REQ-SPOT-003 (no overwrite of a filled link) | AC-3 | ✅ |
| REQ-SPOT-004 (permission, server and button) | AC-6 | ✅ |
| REQ-SPOT-005 (song pairing with confirmation) | AC-5 | ✅ |
| REQ-SPOT-006 (candidate list) | AC-4 | ✅ |
| Deviation lines of this issue | none left, none added | ✅ |
| Docs on the branch | `git diff dev...HEAD -- docs/`: user, technical and UX docs + README row | ✅ |
| Screens captured again from the implemented app | not done: the maintainer dropped T033 ("képek nem kellenek"); the hand-made wireframes stay | ⚠️ waived |

## Regressions

| test | baseline | now |
|---|---|---|
| `nx test functions` (Spotify specs) | 67 tests green | whole project 48 suites / 831 tests green |
| `nx test domain-album` | 18 suites / 59 tests green | 19 suites / 86 tests green |
| `nx run-many -t test --exclude=firestore-rules,functions` | — | 35 projects green |
| `npm run test:rules` | — | 21 suites / 388 tests green |
| `tsc -p apps/functions/tsconfig.app.json` | — | clean |
| `npm run lint` (api, domain-album, album-admin, music-collection, core-i18n) | — | 0 errors |
| `npm run build` + `npm run verify:csp` | — | green (budget warnings in other pages' SCSS, not this work) |

## Constitution

| principle | check | result |
|---|---|---|
| I. Approved ACs first | AC-8 was reworded twice on the maintainer's decision (shared secret → own keys → profile token); recorded in `spec.md`, `issue-sync.md`, `tasks.md`; the issue body was updated with the maintainer's go-ahead | ✅ |
| III. A test proves the change | every AC has green tests (above); tests were written first for each story | ✅ |
| IV. No change without a ticket | all 19 commit subjects end with `(#131)` or `(#130)` (the two #130 commits are the base of this branch) | ✅ |
| V, VI, VII. Layers | component → `AlbumFormService` → `AlbumStateService` → `AlbumDataService` → `SpotifyAlbumClient`; `matchSpotify$`/`applySpotifyTrackIds$` in every layer; business logic in the form service | ✅ |
| VIII, XIX. Deploy/dev | the dev `tofu apply` (create, later destroy) and `firebase deploy --only functions:security:spotifyAlbum` ran with the maintainer's explicit go-ahead; no secret values handled | ✅ |
| IX, X. Library boundaries | lint green; the app provides the token (`provideSpotifyAccessToken`), the lib only defines `SPOTIFY_ACCESS_TOKEN` | ✅ |
| XII. Checks before review | `npm test` suites, `test:rules`, lint, `verify:csp` green | ✅ |
| XIII. Functions are a project of their own | `apps/functions` imports nothing from `libs/` (tsc app config clean) | ✅ |
| XV. CSP | no new origin (Spotify is called from the server only); `verify:csp` green | ✅ |
| XVII. Writes through wrappers | server write via `catalog-sync.ts` `stamp` + `touchCatalog` in one transaction; the client only reads (`readFromServer`) | ✅ |

## Code review

`/code-review medium dev...HEAD`: no blocking finding, five nits:

1. `spotify-album.ts:209` — a 403 (not allowlisted account / missing scope) and a 404 both become `unavailable` ("A Spotify most nem érhető el."), so the form suggests a retry that cannot succeed.
2. `spotify-album.ts:537` — `apply` does not deduplicate pairs: two entries with one `trackUid`, or two tracks with one `spotifyTrackId`, are all accepted (wrong `written` count, a shared Spotify id). Needs a tampered or buggy client.
3. `tools/sync/backfill-spotify-ids.mjs:244` — the new "no album matches" guard exits 1 even with `--collector`, and its "check the spelling" hint is misleading when the collector scope is the cause.
4. `album-form.service.ts:1478` — a later lookup that answers `unsure`/`none` leaves the old `spotifyAlbumId`, song list and ticks in place; a confirm could send pairs for a stale album.
5. `album-form.service.ts:1411` — `canMatchSpotify` is a plain boolean read at construction; if the permissions arrive later the button stays hidden for that form instance.

## Open items

- Tasks: none unticked (T033 is ticked as DROPPED by the maintainer).
- Changed since the spec: the issue body was edited at this step (AC-8/AC-9 added, secret and `FirestoreSyncService` wording corrected), with the maintainer's go-ahead; no comments on the issue.
- The manual halves of AC-5 and AC-6 (no-permission user has no button; the near-match dialog and the comparison with the script's dry run) rest on the maintainer's "minden ok" on dev; there are no screenshots.
- Songs saved before the cache read-back fix show on the client only after one bundle rebuild (data, not code).
- The five review nits above, for the maintainer to take or leave.

## PR summary

**Spotify-párosítás gomb az album űrlapján** (#131)

The admin album form has a "Keresés a Spotifyon" button next to the Spotify link field. It asks one new callable, `spotifyAlbum` (`kind: 'match' | 'apply'`), which pairs the album with Spotify using the existing `spotify-match.ts` logic and the access token of the user's own Spotify connection from the profile (no shared secret, nothing asked twice). An exact match fills the field (saving stays with the admin); near matches open a candidate list; for a saved album the songs are compared and, after confirmation, their `spotifyTrackId`s are written to the `track` documents in one server transaction (`stamp` + `touchCatalog('track')`), never overwriting, and the client cache is refreshed. Only users with `updateAlbumEntity` (and admins) see the button; the server checks it too. Also: `--album` for `tools/sync/backfill-spotify-ids.mjs` and the `/spotify-match-album` skill (#130).

| AC | verdict |
|---|---|
| AC-1 … AC-9 | ✅ (unit + functions tests, dev check) |

`Closes #131`
