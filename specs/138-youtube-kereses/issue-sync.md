# Issue sync: #138 "YouTube-keresés az album, a szám és az előadó űrlapján" — dev @ 48407264

**Summary**: 6 ✅ · 7 ⚠️ · 0 ❌ · baseline green · ACs approved 2026-12-28

## Current-state claims

| # | Claim | Status | Evidence / correction |
|---|-------|--------|-----------------------|
| C1 | Album `youtubePlaylistId` / `youtubeVideoIds`, track `youtubeVideoId` exist | ✅ | `libs/api/src/lib/domain/music/album/album.ts:52,54`, `track/track.ts:47`; server whitelist `apps/functions/src/request-schema.ts:138-139,219` |
| C2 | `youtube-link.ts` parses and validates | ✅ | `album/youtube-link.ts:23,56`; album validators `album-util.service.impl.ts:44-70`; track page `youtubeInvalid` computed `track-page.component.ts:80,128` |
| C3 | Artist has no video field | ✅ | `artist/artist.ts:36-58`; `request-schema.ts:83-101` |
| C4 | No server-side YouTube call | ✅ | secrets pattern `functions-runtime.ts:26,32` |
| C5 | Matching to be extracted from `spotify-match.ts` | ⚠️ | file is import-free on purpose (`spotify-match.ts:11-13`), loaded by `tools/sync/backfill-spotify-ids.mjs` without compiling. **Decision:** the YouTube matcher imports from it; no extraction |
| C6 | `requireCaller`, `stamp`, `touchCatalog` | ⚠️ | `callable-caller.ts:28`, `catalog-sync.ts:23,29`. Spotify uses the user's OAuth token, no secret: the secret-callable pattern is `discogs.functions.ts:430-431` |
| C7 | Client chain like Spotify | ⚠️ | no `matchSpotify$` on the form service: `findOnSpotify:318`, `chooseSpotifyCandidate:376`, `toggleSpotifySong:419`, `confirmSpotifySongs:438` + signals; abstract `album-state.service.ts:46,50`, `album-data.service.ts:43,47` |
| C8 | Shared dialog in `libs/ui` or `shared/youtube` | ⚠️ | only `libs/ui` works: forms are libs. Spotify dialogs are inline `<p-dialog>` in `album-form.component.html:504-614` |
| C9 | Track page store via effect → repository | ✅ | `track-page.store.ts:704` → `track-details.effect.ts:33` → `track-details.repository.ts:152` |
| C10 | Artist new field, bundle rebuild | ⚠️ | bundles carry whole docs (`catalog-bundles.ts:456,606`); field goes to `artist.ts`, `artist-util.service.impl.ts:101-222`, `artist.mapper.ts:94`, `request-schema.ts` ARTIST |
| C11 | Track search on `updateAlbumEntity` | ⚠️ | track page edits with `updateTrackEntity` (`track-page.store.ts:65`). **Decision:** `updateTrackEntity`; doc corrected. Spotify button hidden by `canMatchSpotify()` (`album-form.service.ts:147`), not ngxPermissions |
| C12 | Tofu secret + API enable | ✅ | pattern `infra/environments/{dev,prod}/main.tf:92-118`; `youtube.googleapis.com` missing from `var.services` |
| C13 | i18n | ✅ | `ui.albumForm.spotify-*` (`hu.json:1852-1869`), `page.track.*`, `ui.artistForm` |

## Tasks

T1 callable · T2 matcher · T3 writer · T4 client + album layers · T5 shared dialog (`libs/ui`) · T6 track page ·
T7 artist field · T8 tofu — all ⬜. No overlapping branch/spec; #137 (docs) merged.

## Docs

| Requirement / architecture | Change | File |
|---|---|---|
| REQ-YT-001…005, 008, 009 | realised | `docs/felhasznaloi/youtube.md` |
| REQ-YT-006 | form field + search realised here; the artist page "Videos" section moves to #139 | `docs/felhasznaloi/youtube.md` |
| Jogosultság: track → `updateTrackEntity` | update | `docs/technikai/architektura/youtube.md` |
| A callable: matcher imports `spotify-match.ts` instead of extraction | update | `docs/technikai/architektura/youtube.md` |

No deviation line names #138. No new ADR needed.

## Testing plan

- Mirror: `apps/functions/src/spotify-album.spec.ts`, `spotify-match.spec.ts`, `spotify-track-writer.spec.ts`,
  `spotify-client.spec.ts`, `discogs-lookup.spec.ts`; libs: `spotify-album.client.spec.ts`,
  `album-form.service.spec.ts`, `album-form.component.spec.ts`, `album-data.service.impl.spec.ts`, artist specs.
- E2E cannot stub callables (no functions emulator in `npm run e2e`): AC-1 is proven by a component test instead.
- Without unit tests today: `spotify.functions.ts`, `functions-runtime.ts`, `album-state.service.impl.ts`,
  `artist-state.service.impl.ts`, `track-page.store.ts`, `track-details.effect.ts`, `artist.mapper.ts`.

## Constitution

V/VI ✅ (every layer, no skipping) · VIII ⚠️ tofu apply, secret value and deploys need the maintainer ·
XIII ⚠️ matcher stays under `apps/functions` · XVII ✅ client through the existing save, server in a transaction.

## Baseline tests

| Command | Result | Failing |
|---|---|---|
| `npx nx test functions` | 847/847 | — |
| `npx jest -c libs/domain/music/album/jest.config.ts` | 91/91 | — |
| `npx jest -c libs/domain/music/artist/jest.config.ts` | 88/88 | — |
| `npx jest -c apps/music-collection/jest.config.ts src/app/page/track` | 7/7 | — |
| `npx jest -c apps/music-collection/jest.config.ts src/app/shared` | 265/265 | — |

## Approved acceptance criteria

The issue's AC-1…AC-9, with two changes approved on 2026-12-28:

- AC-1: verification is a component test with a stubbed `YoutubeLookupClient` instead of e2e.
- AC-7: the track asks for `updateTrackEntity`.

The final table is in `spec.md` → Acceptance Criteria (issue #138).

## Decisions (2026-12-28)

1. Matcher: import from `spotify-match.ts`, no extraction.
2. Track permission: `updateTrackEntity`.
3. Artist page "Videos" section: goes to #139 (a new AC to propose there).
4. ACs approved with the two changes above.
