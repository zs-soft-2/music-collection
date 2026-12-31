# Implementation Plan: YouTube Music for subscribers, the artist's videos, videos in the radio

**Branch**: `139-youtube-music-elofizetoknek` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/139-youtube-music-elofizetoknek/spec.md`

## Summary

YouTube Music becomes a source only for a collector who says they subscribe. A new account setting
(`user/{uid}/setting/youtube-music`) is shown as a switch in the profile and read by the player store. The YouTube source,
the red card button and the YouTube Music link all hang on one pure gate: subscriber **and** a YouTube Music playlist
(or, on a track page, the track's `youtubeMusicVideoId`).

YouTube Music items load from `www.youtube.com/embed`, so the browser's YouTube sign-in counts. Public videos stay on
`youtube-nocookie.com`. The player handles the IFrame `onError` (101/150 → "not playable here" + link, no video
fallback) and reads the video's title.

The play queue becomes typed (`album` | `video`). The radio weaves a video from the previous record's artist into every
fifth place, for every listener. The artist page gets a shared "Videók" section with all of the band's videos, the
artist's first, then album by album. The tracks are loaded per album from the cached sync query.

The technical choices are in [research.md](./research.md) (R1–R9).

## Technical Context

**Language/Version**: TypeScript 5.x, Angular (zoneless, standalone, signals), `@ngrx/signals` signal stores

**Primary Dependencies**: `@angular/fire` (Firestore through `FirestoreSyncService`), the YouTube IFrame Player API (loaded
by `YoutubeIframeRepository`), PrimeNG for the profile switch, `@music-collection/core/i18n` (ngx-translate JSON:
hu/en/de)

**Storage**: Firestore. A new setting document `user/{uid}/setting/youtube-music` (existing rule). The catalog fields
are read only (`album.youtubePlaylistId`, `album.youtubeVideoIds`, `artist.youtubeVideoIds`, `track.youtubeVideoId`,
`track.youtubeMusicVideoId`).

**Testing**: Jest (`npx nx test music-collection --testFile=…`), Angular TestBed for components, and a new fake
YouTube playback effect and player (R4). Manual checks on dev for AC-4b, AC-7 and AC-8.

**Target Platform**: web (desktop and mobile browsers; Chrome and Safari for AC-4b)

**Project Type**: Nx monorepo, web app `apps/music-collection`. Everything here is in the app; no library, function,
rules or index change.

**Performance Goals**: the radio's tuning stays in memory (artists and albums come from the bundles). The artist page
section costs, on the first visit, one cached per-album track query per album (R8), and 1 + delta afterwards.

**Constraints**:

- no new origin (the CSP already has `www.youtube.com`, `www.youtube-nocookie.com` and `i.ytimg.com`);
- the external-player consent still gates every frame;
- the `libs/api` barrel is not given new runtime exports (bundle size).

**Scale/Scope**:

- about 25 files changed or added in `apps/music-collection/src/app`;
- 3 i18n files;
- 3 docs files.

## Constitution Check

*GATE: must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | How |
|---|---|---|
| I. Approved ACs before implementation | ✅ | AC-1…AC-8 and AC-4b approved on 2026-12-30 (`issue-sync.md`) |
| II. Root cause over workaround | ✅ | the gate goes where every button reads the source (`availableFor`), not into the templates |
| III. A test proves the change | ✅ | every AC has a unit/component test or a recorded manual check (spec AC table); a fake YouTube player is planned |
| IV. No change without a ticket | ✅ | #139; commits end with `(#139)` |
| V. A new capability reaches every layer | ✅ | setting → `UserSettingsEffect` → `withPlayerYoutubeMusic` in `PlayerStore` → profile component; tracks for the artist section → `AlbumDetailsRepository` → `AlbumDetailsEffect.trackVideoIdsOf$` → artist page store |
| VI. Layer chain without skipping | ✅ | the new components inject `PlayerStore` only, except `mc-videos-section`, which injects `YoutubePlaybackStore` (the player it drives); `RadioEffect` reads `ArtistStateService` (its existing data-access pattern) |
| VII. Business logic in the store | ✅ | the gate, the queue turn and the video ordering are pure functions called by the stores and effects |
| VIII. No deploy without the maintainer | ✅ | nothing to deploy (no function, rules or index change); hosting goes out only with the maintainer's go-ahead |
| IX / X. Library boundaries | ✅ | no library changes; the app imports only what it already does |
| XI. Every AC names its test level | ✅ | spec AC table |
| XII. The checks pass before review | ✅ | `npm test`, `npm run test:rules` (unchanged, still run), `npm run lint`, `npm run verify:csp` after a build |
| XIII. Functions apart | ✅ (n/a) | no function change |
| XIV. Rules change with a test | ✅ (n/a) | no rules change: `match /setting/{settingId}` already covers the doc |
| XV. New origins through the CSP | ✅ | no new origin (checked in `firebase.json:44` and `img-src`) |
| XVI. Private data only as a sum | ✅ | the subscription is the collector's own setting, read only by them |
| XVII. Firestore writes through the wrappers | ✅ | `UserSettingsRepository` writes through `FirestoreSyncService` |
| XVIII–XXI | ✅ (n/a) | no App Check, model call or catalog delete |

Re-check after Phase 1: unchanged. The design adds no layer jump and no new origin, and the contracts
(`contracts/ui-and-store.md`) keep the components on `PlayerStore`.

## Project Structure

### Documentation (this feature)

```text
specs/139-youtube-music-elofizetoknek/
├── spec.md
├── issue-sync.md
├── plan.md              # this file
├── research.md          # R1–R9, docs tasks D1–D5
├── data-model.md
├── quickstart.md
├── contracts/
│   └── ui-and-store.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
docs/
├── technikai/architektura/youtube.md      # D1–D4 (Lejátszás, Rádió, Egy lejátszó)
└── ux/web/youtube.md                      # D5 (captures after the implementation)

libs/core/i18n/assets/i18n/{hu,en,de}.json # new keys (contracts → Translations)

apps/music-collection/src/app/
├── data/
│   ├── youtube/
│   │   ├── youtube-music.setting.ts               # new: YOUTUBE_MUSIC_SETTING (+ spec)
│   │   ├── youtube-iframe.types.ts                # onError, getVideoData
│   │   ├── youtube-playback.effect.ts             # failed(code), title on stateChanged
│   │   └── testing/fake-youtube-playback.effect.ts # new: FakeYoutubePlaybackEffect, FakeYtPlayer
│   ├── radio/
│   │   ├── radio.model.ts                         # QueueItem, RADIO_VIDEO_EVERY
│   │   ├── radio-picks.ts                         # weaveVideos (+ spec cases)
│   │   └── radio.effect.ts                        # items$, isPlayable without album videos (+ new spec)
│   └── album-details/album-details.effect.ts      # trackVideoIdsOf$ (+ spec case)
├── shared/
│   ├── player/
│   │   ├── player-sources.ts                      # youtubeMusicPlayable, playableSourcesOf(subscribed), queuedEntriesOf
│   │   ├── player-request.ts                      # PlayRequest.youtubeMusicVideoId, QueuedEntry, youtubeAlbumOf with track item
│   │   ├── player-youtube-music.feature.ts        # new: withPlayerYoutubeMusic
│   │   ├── player-queue.feature.ts                # QueueItem[], onAir, playQueuedItem, queueTurn (+ new spec)
│   │   ├── player-catalog.feature.ts              # passes `subscribed` to playableSourcesOf
│   │   ├── player.store.ts                        # availableFor gate, start() YouTube Music only, playVideo, turn watcher
│   │   └── player-station.component.ts            # video row + badge (+ new spec)
│   └── youtube/
│       ├── youtube-embed.ts                       # new: youtubeEmbedUrl, youtubeMusicLink, isYoutubeMusicItem (+ spec)
│       ├── youtube-playback.store.ts              # track kind, failure, unplayable, videoTitle, musicLink (+ new spec)
│       ├── youtube-dock.component.ts              # srcs through youtubeEmbedUrl
│       ├── youtube-panel.component.ts             # link + "not playable here"
│       └── videos-section.component.ts            # new: mc-videos-section (+ spec)
└── page/
    ├── profile/
    │   ├── profile-page.component.html            # mounts the new section after Spotify
    │   └── component/profile-youtube-music/       # new component (+ spec)
    ├── track/track-page.store.ts                  # request carries youtubeMusicVideoId (+ spec case)
    ├── radio/radio-page.component.html, radio-page.store.ts   # video row, playQueuedItem
    └── artist/
        ├── artist-videos.ts                       # new: bandVideoIds (+ spec)
        ├── artist-page.store.ts                   # tracks per album, bandVideoIds computed
        └── artist-page.component.ts               # mounts mc-videos-section
```

**Structure Decision**: everything stays in the app (`type:app`), in the existing `data/` → `shared/` → `page/` layout.
The shared "Videók" section goes to `shared/youtube/`, as the docs say, so #143 can mount it on the album and track
pages.

## Order of work

1. **Docs first**: D1–D3 in `docs/technikai/architektura/youtube.md`. This includes the Rádió correction: weave for
   everyone (Q-YT-011), and the `isPlayable` rule.
2. **Foundations, each with its tests**:
   - the setting and `withPlayerYoutubeMusic`;
   - `youtube-embed.ts`;
   - the iframe types and effect, plus the fake;
   - `QueueItem` and `weaveVideos`.
3. **Gate** (AC-2, AC-3): `youtubeMusicPlayable`, `availableFor`, `playableSourcesOf`, the `PlayRequest` field, the
   track page, `start()`.
4. **Player store and panel** (AC-2, AC-4): `failure` / `unplayable` / `videoTitle`, the dock host, the panel link and
   message.
5. **Profile section** (AC-1).
6. **Queue and radio** (AC-5, AC-6, AC-7): typed queue, `items$`, `playVideo`, `queueTurn`, the up-next rows in both
   lists.
7. **Artist page** (AC-8): `trackVideoIdsOf$`, `bandVideoIds`, `mc-videos-section`.
8. **i18n** hu/en/de, then the full suite, lint, build and `verify:csp`.
9. **Manual on dev**: AC-4b in Chrome and Safari (D4), AC-7 and AC-8, then captures (D5).

## Risks

- **Double advance**: when a video ends, the record-finished detector could take it as the end of the previous record.
  The fix is that `playVideo` clears the session (R6), and a unit test on `queueTurn` proves it.
- **Track page regression**: the public video no longer starts as the "YouTube source". It still plays in the page's
  panel, because the panel's condition is #143's and stays as it is. Check this manually on a track with a video.
- **Safari third-party cookies**: AC-4b may show ads in Safari. That is acceptable, but the result must be recorded
  (D4).
- **Up-next markup in two places** (`player-station`, radio page): both get the video row, from the same `QueuedEntry`.

## Complexity Tracking

No constitution violation to justify.
