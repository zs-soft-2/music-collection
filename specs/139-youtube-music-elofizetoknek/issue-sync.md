## Issue sync: #139 "YouTube Music előfizetőknek a Spotify mintájára, az előadó videói, videók a rádióban" — dev @ aa60b44e

**Summary**: 4 ✅ · 5 ⚠️ · 1 ❌ · baseline green

Paths are relative to `apps/music-collection/src/app/` unless they start with `docs/`, `libs/` or `firestore.rules`.

### Current-state claims

| # | claim | status | evidence / correction |
|---|---|---|---|
| C1 | `chooseSource` has a YouTube branch | ✅ | `shared/player/player-sources.ts:27-48`; availability `shared/player/player.store.ts:157-174`. No subscriber gate today: any `youtubePlaylistId`, `youtubeVideoId` or `youtubeVideoIds` makes YouTube available |
| C2 | `playableSourcesOf` and the red card button | ✅ | `player-sources.ts:76-97`, `shared/player/play-album-button.component.ts:34,82-84`. Playlist **or** one video brings up the button; no subscriber gate |
| C3 | `youtube-playback.store` handles `onError`, reads `getVideoData`, fake `YtPlayer` | ❌ (rechecked) | No `onError` and no `getVideoData` anywhere. `YtPlayerOptions.events` has only `onReady` and `onStateChange` (`data/youtube/youtube-iframe.types.ts:2-32`). The `YtPlayer` interface exists, but there is no fake and no spec. The issue asks for all of it as work, so this is no conflict |
| C4 | Embed domain | ✅ | Every frame uses `youtube-nocookie.com` (`shared/youtube/youtube-dock.component.ts:231`). The CSP `frame-src` already allows `www.youtube.com` (`firebase.json:44`) |
| C5 | Track page plays the track's `youtubeMusicVideoId` | ⚠️ | `PlayRequest` (`shared/player/player-request.ts:19-52`) has no such field. The track page passes only the public `youtubeVideoId` (`page/track/track-page.store.ts:880-900`) |
| C6 | Typed queue items | ⚠️ | `queue: string[]`, album ids only (`shared/player/player-queue.feature.ts:44-55`); `QueuedRecord` (`player-request.ts:76-81`) |
| C7 | `weave` exists | ✅ | `data/radio/radio-picks.ts:191-215`, album uid lists only |
| C8 | User setting under `user/{uid}/setting/...` | ✅ | Generic `UserSetting<T>` chain (`data/user-settings/`), Spotify as the model (`data/spotify/spotify-account.setting.ts:42` → `page/profile/component/profile-spotify/`). Rules cover any setting (`firestore.rules:593-596`) |
| C9 | Artist videos / Videók section | ⚠️ | Data is there (`artist.youtubeVideoIds`, `album.youtubeVideoIds`, `track.youtubeVideoId`), the mapper passes it, but there is no section and no shared component. The artist page does not load tracks |
| C10 | Album panel `youtubeAlbum`, `nowPlayingTitle` | ✅ | `shared/player/player-panel.component.ts:157-159,288-298`; `youtube-playback.store.ts:114` hardcodes `` `Video ${n}` ``. Fixing them belongs to #143 |
| C11 | "Következik" list | ⚠️ | Two copies: `shared/player/player-station.component.ts:105-146`, `page/radio/radio-page.component.html:71-110`; English `title` hardcoded |

### Tasks

| # | task | status | evidence |
|---|---|---|---|
| T1 | Subscription setting + profile section | ⬜ | infra and rules ready; mount next to `mc-profile-spotify` (`page/profile/profile-page.component.html:113`) |
| T2 | `chooseSource` gate + link + track `youtubeMusicVideoId` | ⬜ | no subscriber input, no `music.youtube.com` link in code |
| T3 | YouTube Music from `www.youtube.com/embed` | ⬜ | dock hardcodes nocookie; `YoutubeItem` has no kind/host flag |
| T4 | `onError`, `getVideoData`, fake `YtPlayer` | ⬜ | C3 |
| T5 | Typed queue | ⬜ | C6 |
| T6 | Radio weaves videos | ⬜ | `weave` reusable; `RadioAlbum` has no video ids; `isPlayable` (`data/radio/radio.effect.ts:40-43`) counts album videos as playable |
| T7 | Up-next video item, i18n | ⬜ | no item kind, no badge, no keys |
| T8 | Shared Videók component on the artist page | ⬜ | C9 |

No overlap: the `139-*` docs branches, 138, 145, 146, 142, 144 are all merged into dev (0 commits ahead). #143 has not started in code.

### Docs

| requirement / screen / architecture | change | file |
|---|---|---|
| REQ-YT-006, REQ-YT-007, REQ-YT-010, REQ-YT-013 | already written and merged; `**Ticket:** #139` present, no `Eltérés` line | `docs/felhasznaloi/youtube.md` |
| Lejátszás, Rádió, Adatmodell, Egy lejátszó | already describe #139; "Egy lejátszó" mixes #139 and #143 items (panel condition and the single-source effect are #143) | `docs/technikai/architektura/youtube.md` |
| Profil: YouTube Music, YouTube Music előfizetőnek, Rádió, Videók szakasz, Előadó lap | screens drafted; real captures after the implementation | `docs/ux/web/youtube.md` |
| Safari result of AC-4b | to be added after the manual check | `docs/technikai/architektura/youtube.md` |
| `isPlayable` rule (gate decision) | add to the Rádió section | `docs/technikai/architektura/youtube.md` |

### Testing plan

Jest is in place. No unit tests today for: `withPlayerQueue` (`playNextAlbum`, `playQueuedAlbum`, `startStation`,
`playQueue`, `queueRecords`), `RadioEffect.albums$` / `isPlayable`, `YoutubePlaybackStore`, `YoutubePlaybackEffect.attach`,
the dock `srcs`, `player-panel` `youtubeAlbum`, `player.store` `availableFor` / `sourceFor` / `start`, `player-station`,
the radio page, the profile section, the artist page. Missing fakes: `YtPlayer` / `YoutubeIframeRepository`, and a fake
catalog / `RadioEffect` for the queue feature. Existing coverage: `player-sources.spec.ts`, `player-request.spec.ts`,
`player.store.spec.ts` (partial), `radio-picks.spec.ts`, `artist.mapper.spec.ts`, `spotify-account.setting.spec.ts`,
`user-settings.repository.spec.ts`.

### Constitution

- ✅ XIV: no rules change needed.
- ✅ XV: `www.youtube.com` is already in the CSP.
- ⚠️ V / VI / VII: the new setting goes through the setting → effect → store → component chain like Spotify. The
  subscriber gate lives in the store, not in components.
- ⚠️ III: every AC needs its test. AC-4 needs the new fake `YtPlayer` first.

### Baseline tests

| command | result | failing |
|---|---|---|
| `npx nx test music-collection` (the path filter was ignored, so the whole project ran) | 171 suites, 1802 tests passed | — |

### Approved acceptance criteria

Approved unchanged from the issue on 2026-12-30: AC-1, AC-2, AC-3, AC-4, AC-4b, AC-5, AC-6, AC-7, AC-8. The table with
the verification methods and test files is in `spec.md` → "Acceptance Criteria (issue #139)".

### Decisions at the gate

1. Radio `isPlayable`: **a source is needed**. An album with only public videos is not a radio record for a listener who
   has no source for it; its videos come in through the weave (spec FR-017).
2. Where the artist page's tracks come from (AC-8): **left to `/speckit-plan`**, weighing the catalogue's read cost.
