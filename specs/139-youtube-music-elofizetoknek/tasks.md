---

description: "Tasks for #139: YouTube Music for subscribers, the artist's videos, videos in the radio"
---

# Tasks: YouTube Music for subscribers, the artist's videos, videos in the radio

**Input**: Design documents from `specs/139-youtube-music-elofizetoknek/`

**Prerequisites**: plan.md, spec.md, research.md (R1–R9, D1–D5), data-model.md, contracts/ui-and-store.md, quickstart.md

**Tests**: requested. Every AC in the spec names a test level (constitution III, XI), so each story has its test tasks.

**Organization**: one phase per user story of spec.md, in priority order.

**State on 2026-12-31**: some of the work is already done on `dev`. The tasks below are marked `[X]`:

- `1695823b`: the card's YouTube button counts only a saved YouTube Music list (AC-3, card part, without the subscriber
  gate);
- `91f187ba`: the artist page's "Videók" section (AC-8 code and unit tests);
- `61afadb7`: the album search fills `youtubePlaylistId` from YouTube Music's own search (the ADR-007 amendment). Gating
  YouTube Music on `youtubePlaylistId` (R2) is therefore valid: a paired album gets its list.

## Format: `[ID] [P?] [Story] [Model] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story of spec.md (US1–US5)
- **[AC/FR]**: the acceptance criterion or requirement of spec.md the task serves
- **[Model]**: `[opus]` or `[sonnet]`, the model that implements the task in `/speckit-implement`. `[sonnet]` tasks go to
  a subagent and are self-contained.
- Paths are relative to the repository root; `app/` means `apps/music-collection/src/app/`.

Run one test file with `npx nx test music-collection --testFile=<path>`. Type-check the app, templates included, with
`npx tsc -p apps/music-collection/tsconfig.app.json --noEmit`.

---

## Phase 0: Docs first

**Purpose**: the docs describe the change before the code does (`.specify/kit/docs-first.md`, `.specify/project/docs.md`)

- [X] T001 [sonnet] [AC-2, AC-4] In `docs/technikai/architektura/youtube.md`, section "Lejátszás", per `specs/139-youtube-music-elofizetoknek/research.md` R3 and R4, add:
  - the third `YoutubeItem` kind `{ kind: 'track'; id }` (the track's `youtubeMusicVideoId`);
  - `shared/youtube/youtube-embed.ts` with `youtubeEmbedUrl` (`www.youtube.com` for playlist/track, `www.youtube-nocookie.com` for video) and `youtubeMusicLink` (`music.youtube.com/playlist?list=<id>` / `music.youtube.com/watch?v=<id>`);
  - the `failure` / `unplayable` / `videoTitle` state of `YoutubePlaybackStore`.

  Done when the section names all three and says that 101/150 on a YouTube Music item shows the message and the link without a video fallback.
- [X] T002 [P] [sonnet] [AC-6, FR-017] In `docs/technikai/architektura/youtube.md`, section "Rádió", per research.md R6 and R7:
  - replace the sentence "A `RadioEffect` csak akkor sző, ha a lejátszó forrása a YouTube. A Spotify-forrásnál a lista változatlan." with "A rádió mindenkinek sző, a forrástól függetlenül (Q-YT-011).";
  - add that an album counts as a radio record only if it has a Spotify album or a YouTube Music list (`isPlayable`, the sync gate decision of 2026-12-30);
  - add that a video item clears the player's session and starts no sitting.

  Done when `grep -n "csak akkor sző" docs/technikai/architektura/youtube.md` finds nothing.
- [X] T003 [P] [sonnet] [AC-8] In `docs/technikai/architektura/youtube.md`, section "Egy lejátszó", bullet "A „Videók” szakasz (REQ-YT-013)", replace the sentence that starts "A számokat a lap ma nem tölti be" with: the artist page reads the tracks album by album through `AlbumDetailsEffect.trackVideoIdsOf$`, from the same cached `track?albumUid=` query as the album page (#139, research.md R8). Also mark in that list:
  - done in #139: the card condition (`playableSourcesOf` counts only the list), the "Videók" section on the artist page;
  - left for #143: the panel condition, `nowPlayingTitle`, the one-source effect.

  Done when the open question about the track source is gone from the section.

---

## Phase 1: Setup

No setup: no new dependency, project or config. The CSP already allows `www.youtube.com`, `www.youtube-nocookie.com`
and `i.ytimg.com` (plan.md, Constraints).

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the pieces several stories read. Each comes with its unit test.

- [X] T004 [P] [opus] [AC-1] Create `app/data/youtube/youtube-music.setting.ts` with `YOUTUBE_MUSIC_SETTING: UserSetting<boolean>`:
  - `id: 'youtube-music'`, `featureKey: 'youtube-music-setting'`, `storageKey: 'mc-youtube-music'`;
  - `toValue: (data) => data['subscribed'] === true`, `toDocument: (subscribed) => ({ subscribed })`.

  Follow `app/data/radio/radio-shuffle.setting.ts`, and export it from `app/data/youtube/index.ts`. Add `app/data/youtube/youtube-music.setting.spec.ts` (missing doc → false, `{ subscribed: true }` → true, the document shape), modelled on `app/data/spotify/spotify-account.setting.spec.ts`. (data-model.md "Stored")
- [X] T005 [P] [opus] [AC-2] Create `app/shared/youtube/youtube-embed.ts` with `youtubeEmbedUrl(item, params)`, `youtubeMusicLink(item)` and `isYoutubeMusicItem(item)`, exactly per contracts/ui-and-store.md "Embed URLs":
  - playlist → `https://www.youtube.com/embed/videoseries?list=…&index=…`;
  - track → `https://www.youtube.com/embed/<id>`;
  - video → `https://www.youtube-nocookie.com/embed/<id>`.

  Add `{ kind: 'track'; id: string }` to `YoutubeItem` in `app/shared/youtube/youtube-playback.store.ts`. Add `app/shared/youtube/youtube-embed.spec.ts` covering the three hosts, the two links and `null` for a video.
- [X] T006 [P] [opus] [AC-4, AC-7] Extend the IFrame layer per research.md R4:
  - in `app/data/youtube/youtube-iframe.types.ts`: add `onError?: (event: YtPlayerEvent) => void` to `YtPlayerOptions.events`, and `getVideoData(): { video_id: string; title: string }` to `YtPlayer`;
  - in `app/data/youtube/youtube-playback.effect.ts`: add `failed(code: number)` to `YoutubePlayerEvents`, map `onError` to it, and add `title: string` (from `getVideoData().title`, `''` when unknown) to `YoutubePlayerState`.

  Create the test fake `app/data/youtube/testing/fake-youtube-playback.effect.ts` (`FakeYoutubePlaybackEffect`, whose `attach` records the callbacks and resolves a `FakeYtPlayer` that records calls). Add `app/data/youtube/youtube-playback.effect.spec.ts` for the `onError` → `failed` and title mapping, with a fake `YoutubeIframeRepository`.
- [X] T007 [P] [opus] [AC-5] Add `QueueItem = { kind: 'album'; uid: string } | { kind: 'video'; videoId: string; artistUid: string }` and `RADIO_VIDEO_EVERY = 5` to `app/data/radio/radio.model.ts`, exported through `app/data/radio/index.ts`. (data-model.md "QueueItem")
- [X] T008 [P] [opus] [AC-6] Add `weaveVideos(records, videosOf, every = RADIO_VIDEO_EVERY, random = Math.random): QueueItem[]` to `app/data/radio/radio-picks.ts`, per research.md R7. At every `every`-th output place, put one not-yet-used video of the previous record's artist. A video appears once per station. With none, the record goes on. Add cases to `app/data/radio/radio-picks.spec.ts`:
  - the 5th, 10th place;
  - no video → no slot;
  - no repeat;
  - a seeded `random`.

**Checkpoint**: T004–T008 green. `npx tsc -p apps/music-collection/tsconfig.app.json --noEmit` is clean.

---

## Phase 3: User Story 1 — a subscriber turns YouTube Music on in the profile (P1) 🎯 MVP

**Goal**: AC-1. The switch exists, is off by default, and is saved to the account.

**Independent test**: turn it on, reload; it is still on (quickstart.md step 1).

- [X] T009 [US1] [opus] [AC-1] Create `app/shared/player/player-youtube-music.feature.ts` (`withPlayerYoutubeMusic()`):
  - state `youtubeMusicSubscribed: false`;
  - `loadYoutubeMusic` (rxMethod over `UserSettingsEffect.value$(YOUTUBE_MUSIC_SETTING)`), started in `onInit`;
  - `setYoutubeMusicSubscribed(value)`, which patches and saves through `UserSettingsEffect.save`, logging a failure.

  Follow `app/shared/player/player-spotify-account.feature.ts` and the shuffle in `player-queue.feature.ts`. Mount it in `app/shared/player/player.store.ts` before the features that read it. Add `app/shared/player/player-youtube-music.feature.spec.ts` with a fake `UserSettingsEffect`: default false, it follows the loaded value, and the save is called.
- [X] T010 [US1] [opus] [AC-1] Create `app/page/profile/component/profile-youtube-music/profile-youtube-music.component.ts`: a PrimeNG toggle labelled `page.profile.youtube-music-subscribed`, reading `PlayerStore.youtubeMusicSubscribed()` (a signal, not a form value: see the memory note on zoneless PrimeNG) and calling `setYoutubeMusicSubscribed`. Mount it in `app/page/profile/profile-page.component.html` in the `playback` tab, in an `mc-profile-section` with `heading="page.profile.youtube-music"` and `intro="page.profile.youtube-music-intro"`, directly after the Spotify section (line ~113). Add the component spec: off by default, a click calls the store.
- [X] T011 [P] [US1] [sonnet] [AC-1] Add the keys `page.profile.youtube-music` ("YouTube Music" / "YouTube Music" / "YouTube Music"), `page.profile.youtube-music-intro` (hu: "Ha van YouTube Music-előfizetésed, a YouTube Music is forrás lesz a Spotify mellett.", en: "If you subscribe to YouTube Music, it becomes a source next to Spotify.", de: "Wenn du YouTube Music abonniert hast, wird es neben Spotify zur Quelle.") and `page.profile.youtube-music-subscribed` (hu: "Van YouTube Music-előfizetésem", en: "I have a YouTube Music subscription", de: "Ich habe ein YouTube-Music-Abo") to `libs/core/i18n/assets/i18n/{hu,en,de}.json`, next to the existing `page.profile.spotify` key. Keep the files' tab indentation. Done when all three files parse and contain the three keys.

**Checkpoint**: US1 works on its own. The switch is saved, but nothing reads it yet.

---

## Phase 4: User Story 2 — a subscriber plays the YouTube Music list (P1)

**Goal**: AC-2, AC-4, AC-4b.

**Independent test**: quickstart.md steps 2, 4 and 5.

- [X] T012 [US2] [opus] [AC-2] In `app/shared/player/player-request.ts`:
  - add `youtubeMusicVideoId: string | null` to `PlayRequest`, set to `null` in `albumPlayRequest`;
  - change `youtubeAlbumOf` to put `{ kind: 'track', id: youtubeMusicVideoId }` first (when the request names a track and has the id), then the playlist, then the videos.

  In `app/page/track/track-page.store.ts`, fill the request's `youtubeMusicVideoId` from the track (only a valid id, `isYoutubeVideoId`). Update `app/shared/player/player-request.spec.ts` and `app/page/track/track-page.store.spec.ts`.
- [X] T013 [US2] [opus] [AC-2, AC-3] Add `youtubeMusicPlayable(request, subscribed)` to `app/shared/player/player-sources.ts`: true only when subscribed **and** there is a valid `youtubePlaylistId`, or a `trackId` with a valid `youtubeMusicVideoId`. In `app/shared/player/player.store.ts`:
  - `availableFor.youtube` becomes `youtube.controllable() && youtubeMusicPlayable(request, store.youtubeMusicSubscribed())`;
  - `start()`'s YouTube branch plays the `track` item when the request names one, otherwise the playlist, and never a public video.

  Add `chooseSource` / `youtubeMusicPlayable` cases to `app/shared/player/player-sources.spec.ts`: subscriber + list → youtube offered; videos only → not; non-subscriber → not (AC-2, AC-3).
- [X] T014 [US2] [opus] [AC-2] In `app/shared/youtube/youtube-dock.component.ts`, `srcs` builds the URL with `youtubeEmbedUrl` (T005), so YouTube Music items load from `www.youtube.com` and videos stay on nocookie. Keep the id validation before `bypassSecurityTrustResourceUrl`. Add `app/shared/youtube/youtube-dock.component.spec.ts`: a playlist selection gives a `https://www.youtube.com/embed/videoseries` src, a video selection a `youtube-nocookie.com` src.
- [X] T015 [US2] [opus] [AC-4, AC-7] In `app/shared/youtube/youtube-playback.store.ts`, per data-model.md "YoutubePlaybackState additions":
  - add `failure: { item: YoutubeItem; code: number } | null` and `videoTitle: string | null`, cleared by every new load (`open`, `switchTo`, `playAlbum`, `playVideos`, `select`, `close`);
  - add the computeds `unplayable` (code 101 or 150 **and** `isYoutubeMusicItem(failure.item)`) and `musicLink` (`youtubeMusicLink(selection())`);
  - feed `failed` and the title from `attach`'s events;
  - never switch to a video on failure.

  Create `app/shared/youtube/youtube-playback.store.spec.ts` with `FakeYoutubePlaybackEffect` (T006): 150 on a playlist → `unplayable` true and the selection unchanged; 150 on a video → `unplayable` false; the title is kept; a new load clears both.
- [X] T016 [US2] [opus] [AC-2, AC-4] In `app/shared/youtube/youtube-panel.component.ts`:
  - show the "Megnyitás a YouTube Musicban" link (`youtube.musicLink()`, `target="_blank" rel="noopener"`) when the selection is a YouTube Music item;
  - when `youtube.unplayable()`, show `ui.youtubePanel.unplayable` with the link.

  Add the keys `ui.youtubePanel.unplayable` (hu "Ez az album itt nem játszható.", en "This album cannot be played here.", de "Dieses Album kann hier nicht abgespielt werden.") and `ui.youtubePanel.openInYoutubeMusic` (hu "Megnyitás a YouTube Musicban", en "Open in YouTube Music", de "In YouTube Music öffnen") to `libs/core/i18n/assets/i18n/{hu,en,de}.json`. Add a component spec: the link for a playlist, none for a video, and the message on `unplayable`.

**Checkpoint**: a subscriber hears the list from `www.youtube.com` with the link, and a blocked list shows the message.

---

## Phase 5: User Story 3 — no YouTube Music without a subscription (P1)

**Goal**: AC-3.

**Independent test**: quickstart.md step 3.

- [X] T017 [US3] [opus] [AC-3] `playableSourcesOf` in `app/shared/player/player-sources.ts` counts a YouTube album only by its saved YouTube Music list, never by its videos. Its spec case is in `app/shared/player/player-sources.spec.ts`. (`1695823b`)
- [X] T018 [US3] [opus] [AC-3] Add the subscriber gate to the card: `playableSourcesOf(albums, { ownApp, canDriveYoutube, subscribed })` counts YouTube only when `subscribed`, and `app/shared/player/player-catalog.feature.ts` passes `store.youtubeMusicSubscribed()` (the feature must read it: place `withPlayerYoutubeMusic()` before `withPlayerCatalog()` in `player.store.ts`). Add the spec case "a non-subscriber gets no YouTube album" to `app/shared/player/player-sources.spec.ts`.
- [X] T019 [US3] [opus] [AC-3, FR-017] In `app/data/radio/radio.effect.ts`, change `isPlayable` to `isSpotifyAlbumId(...) || isYoutubePlaylistId(...)` (drop the album-videos clause; research.md R7, spec FR-017). Create `app/data/radio/radio.effect.spec.ts` with fake `AlbumStateService` / `CollectionItemStateService` / `ArtistStateService`: a video-only album is no record.

**Checkpoint**: with the switch off, no source, no link and no red button anywhere.

---

## Phase 6: User Story 4 — videos woven into the radio (P2)

**Goal**: AC-5, AC-6, AC-7.

**Independent test**: quickstart.md step 6.

- [X] T020 [US4] [opus] [AC-5] In `app/shared/player/player-queue.feature.ts`, per research.md R5 and contracts "PlayerStore":
  - make `queue: QueueItem[]`, and add `onAir: QueueItem | null`;
  - `playQueue(albumIds, label)` wraps the ids as album items;
  - `playNextAlbum()` plays the next item of either kind;
  - keep `playQueuedAlbum(albumId)`, and add `playQueuedItem(key)` (key = `albumId` or `videoId`);
  - export the pure helper `queueTurn({ onAir, youtubeEnded, youtubeFailure, recordFinished }) → 'next' | 'stay'`.

  Create `app/shared/player/player-queue.feature.spec.ts`:
  - the existing callers' album behaviour is unchanged (AC-5);
  - a video item is held;
  - `queueTurn` says `next` on a video's end or failure, and `stay` on an album's own end path.
- [X] T021 [US4] [opus] [AC-6] Add `items$(station, playable)` to `app/data/radio/radio.effect.ts`. It runs today's per-station album choice (kept as a private step), then `weaveVideos` (T008) with `videosOf` = the artist's `youtubeVideoIds` from `ArtistStateService.selectEntities$()`, for every station and every listener. `startStation` in `player-queue.feature.ts` reads `items$`. Extend `app/data/radio/radio.effect.spec.ts`: every 5th item is a video of the previous record's artist, with no repeat (AC-6).
- [X] T022 [US4] [opus] [AC-7] Add `playVideo({ videoId, artistName })` to `app/shared/player/player.store.ts`:
  - it is gated by consent and `youtube.controllable()`;
  - it pauses Spotify if it plays, clears `session`, and starts `YoutubePlaybackStore` on a one-video album (`uid: 'video:<id>'`, nocookie).

  Wire the watcher that today calls `playNextOfQueue` to `queueTurn` (T020), so that a video's end or failure moves on once and the previous record is not "finished" again. `youtubeNow`'s title is `videoTitle` (T015), falling back to `player.queue.video`. Add `player.store.spec.ts` cases (both mandatory): `playVideo` clears the session, and `youtubeNow`'s title is the `videoTitle` of the playing video, falling back to `player.queue.video` when the player gives none (AC-7).
- [X] T023 [US4] [opus] [AC-7] Show video entries in both up-next lists, `app/shared/player/player-station.component.ts` and `app/page/radio/radio-page.component.html` (+ `radio-page.store.ts`):
  - `queueRecords` becomes `QueuedEntry[]` (built by `queuedEntriesOf` in `player-sources.ts`, data-model.md "QueuedEntry");
  - a video row shows the `i.ytimg.com` thumbnail, the label `player.queue.video` ("{{artist}} – videó") and a `player.queue.videoBadge` badge ("videó");
  - a click calls `playQueuedItem`;
  - the hardcoded `'Play ' + … + ' now'` title moves to `player.queue.playNow`.

  Add the keys to `libs/core/i18n/assets/i18n/{hu,en,de}.json`. Create `app/shared/player/player-station.component.spec.ts`: a video row with its label and badge (AC-7). Add a `queuedEntriesOf` case to `player-sources.spec.ts`.

**As built**: the keys follow the file's existing group, `ui.playerStation.video` / `videoBadge` / `playNow` (not
`player.queue.*`). T022's two store cases are in `app/shared/player/player.store.video.spec.ts`, and the title rule is
the pure `youtubeNowTitle` (`player-request.spec.ts`).

**Checkpoint**: a station plays a video at every fifth place. It is labelled, skippable, and moves on by itself when blocked.

---

## Phase 7: User Story 5 — the band's videos on the artist page (P2)

**Goal**: AC-8.

**Independent test**: quickstart.md step 7.

- [X] T024 [P] [US5] [opus] [AC-8] `bandVideoIds` in `app/page/artist/artist-videos.ts`, with `artist-videos.spec.ts`. (`91f187ba`)
- [X] T025 [P] [US5] [opus] [AC-8] `AlbumDetailsEffect.trackVideoIdsOf$` in `app/data/album-details/album-details.effect.ts`, with spec cases. (`91f187ba`)
- [X] T026 [US5] [opus] [AC-8] Artist page store: `albumVideoIds`, `trackVideoIds`, `loadTrackVideos`, the `videoIds` computed (`app/page/artist/artist-page.store.ts`). (`91f187ba`)
- [X] T027 [US5] [opus] [AC-8] Shared `mc-videos-section` (`app/shared/youtube/videos-section.component.ts` + spec); `YoutubePlaybackStore.playVideos` / `embedAllowed`. (`91f187ba`)
- [X] T028 [US5] [opus] [AC-8] Mounted on the artist page after the discography, with the `videos` entry in the section navigation; `section.videos` and `ui.videosSection.*` in hu/en/de. (`91f187ba`)
- [ ] T029 [US5] [sonnet] [AC-8] Manual check on dev per `specs/139-youtube-music-elofizetoknek/quickstart.md` step 7 (`npm start`, `http://127.0.0.1:4200`, App Check debug token in place):
  - open an artist with own, album and track videos, check the order and that a click plays it;
  - open an artist with no video, where the section must be absent;
  - check the hu/en/de labels.

  Record the result with the URLs in `specs/139-youtube-music-elofizetoknek/verification.md` under "AC-8 manual".

---

## Phase 8: Polish and cross-cutting

- [X] T030 [sonnet] [SC-003] Run the checks before review (constitution XII) and paste their summaries into `specs/139-youtube-music-elofizetoknek/verification.md` under "Checks":
  - `npx nx test music-collection`;
  - `npx tsc -p apps/music-collection/tsconfig.app.json --noEmit`;
  - `npm run lint`;
  - `npx nx build music-collection && npm run verify:csp`;
  - `npm run test:rules` (unchanged rules, still run).

  Done when every command is green, or its failure is listed against the dev @ aa60b44e baseline (171 suites / 1802 tests).
- [ ] T031 [sonnet] [AC-4b] AC-4b manual check: as a subscriber signed in to YouTube in the same browser, play a list on dev in Chrome and in Safari (quickstart.md step 5). Write the Safari result (ads or not) as one sentence into `docs/technikai/architektura/youtube.md`, section "Lejátszás", bullet "A bejelentkezés a böngészőé" (research.md D4).
- [ ] T032 [sonnet] [AC-2, AC-3, AC-7] Manual checks AC-2/AC-3/AC-7 per quickstart.md steps 2, 3 and 6. Record them in `specs/139-youtube-music-elofizetoknek/verification.md`.
- [X] T033 [sonnet] [AC-1, AC-8] Replace the drafted states in `docs/ux/web/youtube.md` (Profil: YouTube Music; YouTube Music előfizetőnek; Rádió; Videók szakasz; Előadó lap) with real captures from the implemented app, made with headless Chrome and CDP viewport emulation (research.md D5).

---

## Dependencies and execution order

- **Phase 0** (T001–T003) first; T002 and T003 can run in parallel with T001.
- **Phase 2** (T004–T008): independent of each other, all [P]. They block the stories:
  - T004 blocks US1 and US3;
  - T005 and T006 block US2;
  - T007 and T008 block US4.
- **US1** (T009–T011) comes before US3 (T018 reads the switch) and US2's T013.
- **US2** (T012–T016): T012 → T013, T005 → T014, T006 → T015 → T016.
- **US3**: T018 after T009; T019 is independent.
- **US4**: T020 → T021 and T022 → T023. T022 needs T015 (`videoTitle`, failure).
- **US5**: code done; T029 manual.
- **Polish** last.

## Parallel examples

- Phase 2: T004, T005, T006, T007 and T008 together (separate files).
- After T009: T010 and T011 in parallel. T014 and T015 in parallel after T005 and T006.
- US3's T019 alongside US2.

## Implementation strategy

1. **MVP = US1 + US3**: the switch, plus no YouTube Music for non-subscribers. This closes today's visible fault (YouTube offered to everyone).
2. **Then US2**: the subscriber's list, link and error handling.
3. **Then US4**: the radio videos (the largest change: the typed queue).
4. **US5** is coded; only its manual check is left.
5. **Polish**: checks, AC-4b in Safari, captures.
