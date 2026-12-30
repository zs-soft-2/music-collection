# Implementation Plan: YouTube search on the album, track and artist forms

**Branch**: `138-youtube-kereses` | **Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/138-youtube-kereses/spec.md`

## Summary

One new callable, `youtubeLookup` (kinds `album-match`, `album-apply`, `video-search`), calls the YouTube Data API v3
with a server-side key (`YOUTUBE_API_KEY`, ADR-006). Album matching reuses the scoring of `spotify-match.ts` by
importing it; the YouTube playlist and its items are adapted to the Spotify candidate/track shapes. Song ids are
written in one transaction (`stamp` + `touchCatalog`). On the client a `YoutubeLookupClient` (libs/api) is reached
through every layer: album (form → state → data), track page (store → effect → repository), artist (form → state →
data). A shared video picker lives in `libs/ui`. The artist gains `youtubeVideoIds`. Tofu adds the secret and enables
the API in both projects.

## Technical Context

**Language/Version**: TypeScript 5.x; Angular 20 (zoneless, signals); Node 22 for `apps/functions`

**Primary Dependencies**: Firebase Functions v2 (`onCall`, `defineSecret`), Firebase Admin SDK, AngularFire
(`httpsCallable`), PrimeNG (`p-dialog`), Transloco, OpenTofu (Google provider)

**Storage**: Firestore — `artist/{uid}` (new `youtubeVideoIds`), `artist/{uid}/album/{uid}` (existing fields),
`track/{uid}` (`youtubeVideoId`); catalog bundles via `touchCatalog`

**Testing**: jest per Nx project (`unit`), `npx nx test functions` (`functions`), component tests with a stubbed
client; `tofu plan` for infra (manual). No e2e (callables cannot be stubbed there).

**Target Platform**: web admin (desktop and phone), Cloud Functions europe-west4

**Project Type**: Nx web application + Firebase functions + infra

**Performance Goals**: one search ≈ 101–103 quota units; a search answers within the callable's normal latency
(< 5 s for a 2-page playlist)

**Constraints**: 10 000 units/day/project; no new function beyond one (europe-west4 vCPU quota, 0.5 vCPU each);
`spotify-match.ts` stays import-free; functions never import from `libs/` (XIII)

**Scale/Scope**: one admin, ~100 searches/day at most; albums ≤ 50 tracks typical, playlists paged by 50

## Constitution Check

| Principle | Status | How |
|---|---|---|
| I. Approved ACs | ✅ | approved 2026-12-28 (`issue-sync.md`) |
| II. Root cause | ✅ | no workaround; the doc/code permission mismatch is fixed in the doc |
| III. A test proves the change | ✅ | every AC has a test file in `spec.md`; AC-9 manual `tofu plan` |
| IV. Ticket | ✅ | branch `138-…`, commits `(#138)` |
| V. Every layer | ✅ | abstract method in libs/api → state impl → data impl → form service → component; track: store → effect → repository |
| VI. No layer skipping | ✅ | the track page reaches the client through effect → repository, never directly |
| VII. Logic in the store | ✅ | match decisions, duplicate filter and permission checks in services/store; picker component is UI only |
| VIII. No deploy without the maintainer | ⚠️ | tofu apply, secret value, functions and hosting deploys are listed in quickstart and the PR; run only on go-ahead |
| IX/X. Library tags | ✅ | picker in `libs/ui` (`type:ui`) takes plain inputs, imports nothing from domain libs |
| XI. AC test level | ✅ | named per AC |
| XII. Checks pass | ✅ | lint, tsc (incl. `apps/functions/tsconfig.app.json`), jest, `verify:csp` |
| XIII. Functions own project | ✅ | all server code under `apps/functions/src`; types mirrored in libs/api |
| XIV. Rules with a test | ✅ | no rules change: the artist field goes through the existing catalog write |
| XV. CSP | ✅ | no new origin: server calls the API; `i.ytimg.com` already in `img-src` |
| XVI. Private data | ✅ | not touched |
| XVII. Writes through wrappers | ✅ | client saves through the existing form saves; server uses `stamp`/`touchCatalog` in a transaction |

Post-design re-check: unchanged, all ✅ (VIII stays ⚠️ by nature).

## Project Structure

### Documentation (this feature)

```text
specs/138-youtube-kereses/
├── spec.md
├── issue-sync.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/youtube-lookup-callable.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
docs/technikai/architektura/youtube.md              # Jogosultság (track → updateTrackEntity), A callable (import, no extraction)

infra/environments/{dev,prod}/
├── variables.tf                                    # + youtube.googleapis.com
└── main.tf                                         # + youtube_api_key secret, accessor, viewer

apps/functions/src/
├── functions-runtime.ts                            # + youtubeApiKey = defineSecret('YOUTUBE_API_KEY')
├── youtube-client.ts (+ .spec)                     # Data API calls, paging, YoutubeRequestError(status, reason)
├── youtube-match.ts (+ .spec)                      # adapters onto spotify-match.ts; rank, pair
├── youtube-lookup.ts (+ .spec)                     # pure handler: parse, per-kind permission, error map
├── youtube-track-writer.ts (+ .spec)               # transaction, stamp, touchCatalog(['track'])
├── youtube.functions.ts                            # onCall({ secrets }) wiring, tracksOfAlbum
├── request-schema.ts                               # ARTIST + youtubeVideoIds
└── index.ts                                        # export { youtubeLookup }

libs/api/src/lib/
├── domain/music/external/youtube-lookup.ts         # request/response types, YOUTUBE_LOOKUP_FUNCTION
├── core/youtube/youtube-lookup.client.ts (+ .spec) # match$, apply$, searchVideos$
├── domain/music/album/youtube-link.ts (+ .spec)    # + parseYoutubeVideoIdList (shared list parser)
├── domain/music/album/album-{state,data}.service.ts   # + matchYoutube$, applyYoutubeTrackIds$, searchYoutubeVideos$
└── domain/music/artist/
    ├── artist.ts                                   # + youtubeVideoIds
    └── artist-{state,data}.service.ts              # + searchYoutubeVideos$

libs/ui/src/lib/youtube-video-picker/               # mc-youtube-video-picker (single | multi) + spec

libs/domain/music/album/src/lib/
├── store/state/album-state.service.impl.ts
├── data/service/album-data.service.impl.ts (+ spec)
├── util/service/album-util.service.impl.ts         # list validator from the shared parser
└── form/component/
    ├── youtube/album-youtube.service.ts (+ spec)   # form-scoped: match, candidates, songs, videos
    ├── album-form.component.{ts,html,spec.ts}      # buttons and dialogs, delegate to the service
    └── album-form.service.ts                       # only hands over formGroup / album to the YouTube service

libs/domain/music/artist/src/lib/
├── util/service/artist-util.service.impl.ts (+ spec)   # field ↔ form control, null for old artists
├── store/state/artist-state.service.impl.ts
├── data/service/artist-data.service.impl.ts (+ spec)
└── form/component/artist-form.{service,component}.* # field, search, append without duplicates

apps/music-collection/src/app/
├── data/track-details/track-details.{effect,repository}.ts (+ spec)   # searchYoutubeVideos$
├── page/track/track-page.store.ts (+ spec)         # search, single choice, never replace, updateTrackEntity
├── page/track/track-page.component.{ts,html}       # button + picker
└── page/artist/artist.mapper.ts (+ spec)           # youtubeVideoIds ?? null (read side, for #139)

libs/core/i18n/assets/i18n/{hu,en,de}.json          # ui.albumForm.youtube-*, ui.youtubeVideoPicker.*, page.track.youtube-*, ui.artistForm.youtube-*
```

**Structure Decision**: the existing Nx layout. Server logic in `apps/functions/src` as pure modules with a thin
`*.functions.ts` wrapper (the `spotifyAlbum` pattern); client layers as in the Spotify pairing; the YouTube part of
the album form in its own form-scoped service so the 760-line `AlbumFormService` only delegates.

## Complexity Tracking

No violations.
