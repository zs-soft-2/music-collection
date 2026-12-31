# Research: YouTube Music for subscribers, the artist's videos, videos in the radio (#139)

Paths are relative to `apps/music-collection/src/app/` unless they start with `docs/`, `libs/` or `specs/`.

## R1 — Where the subscription lives and how it reaches the player

- **Decision**: a `UserSetting<boolean>` called `YOUTUBE_MUSIC_SETTING` (`data/youtube/youtube-music.setting.ts`):
  `id: 'youtube-music'`, `featureKey: 'youtube-music-setting'`, `storageKey: 'mc-youtube-music'`, document
  `{ subscribed: boolean }`, and `toValue` gives `data['subscribed'] === true`. It is read and written through the
  existing `UserSettingsEffect` (`value$` / `save`). The player store gets a new feature,
  `withPlayerYoutubeMusic()` (`shared/player/player-youtube-music.feature.ts`). It holds `youtubeMusicSubscribed`, loads
  the setting in `onInit`, and exposes `setYoutubeMusicSubscribed(value)`. The profile component
  `mc-profile-youtube-music` injects `PlayerStore` only.
- **Rationale**: the Spotify account (`spotify-account.setting.ts` → `player-spotify-account.feature.ts` →
  `profile-spotify`) and the radio's shuffle (`radio-shuffle.setting.ts`, used from `player-queue.feature.ts`) follow the
  same chain. The setting doc is `user/{uid}/setting/youtube-music`, which the docs name and the existing
  `match /setting/{settingId}` rule (`firestore.rules:593-596`) already covers. That keeps principles V, VI and VII
  (every layer, no skipping, logic in the store), and no rules change is needed (XIV).
- **Alternatives considered**: a field on the user document. That would need a rules change, and the user document is
  synced to other places (XVI). A flag in `PlayerSourceSetting` (the gear menu). Q-YT-009 moved the switch out of the
  gear menu, into the profile.

## R2 — The subscriber gate on the YouTube source

- **Decision**: a new pure function `youtubeMusicPlayable(request, subscribed)` in `shared/player/player-sources.ts`. It
  is true only when `subscribed` holds, and the request has a valid `youtubePlaylistId`, or names a track
  (`trackId`) with a valid `youtubeMusicVideoId`. `availableFor` in `player.store.ts` uses it in place of today's
  playlist-or-any-video test, still ANDed with `youtube.controllable()`. `chooseSource` keeps its signature. Its unit
  tests gain the cases that prove AC-2 and AC-3 through `availableFor`'s inputs. `playableSourcesOf` gains a
  `subscribed` flag and counts only the playlist; the album's videos no longer count.
- **Rationale**: the gate sits at the one place that every play button, the stage and `start` read (the comment above
  `sourceFor`). Being a pure function, it is unit-testable without the store. A non-subscriber therefore gets no
  YouTube source, no red card button and (R3) no link, all from one condition.
- **Alternatives considered**: a `subscribed` argument on `chooseSource`. That spreads the condition: `chooseSource` would
  have to know what a request carries. Gating in the templates breaks principle VII.

## R3 — YouTube Music items, the embed host and the link

- **Decision**: `YoutubeItem` (`shared/youtube/youtube-playback.store.ts`) gets a third kind, `{ kind: 'track'; id }`:
  a YouTube Music track (the track's `youtubeMusicVideoId`). `playlist` and `track` are **YouTube Music** items, and
  `video` is a public video. A new pure module, `shared/youtube/youtube-embed.ts`, holds:
  - `youtubeEmbedUrl(item, params)`: `https://www.youtube.com/embed/…` for `playlist` / `track`,
    `https://www.youtube-nocookie.com/embed/…` for `video`. The dock's `srcs` calls it.
  - `youtubeMusicLink(item)`: `https://music.youtube.com/playlist?list=<id>` for a playlist,
    `https://music.youtube.com/watch?v=<id>` for a track, `null` for a video.
  - `isYoutubeMusicItem(item)`.

  `PlayRequest` gets `youtubeMusicVideoId: string | null`. The track page fills it from the track. `albumPlayRequest`
  sets it to `null`. `youtubeAlbumOf` puts the YouTube Music track first, then the playlist, then the videos, so the
  album page's panel keeps showing the videos until #143 changes its condition. `start()` plays a YouTube Music item
  only: the track when the request names one and it has a `youtubeMusicVideoId`, otherwise the playlist. It no longer
  starts a public video as the YouTube source. The link is shown in `mc-youtube-panel` when the selection is a YouTube
  Music item.
- **Rationale**: only the regular host sees the browser's YouTube sign-in, so only there does a subscription play
  without ads (docs, Lejátszás). The CSP `frame-src` already allows both hosts (`firebase.json:44`), so no CSP change is
  needed (XV). Deciding the host by the item's kind keeps public videos on the privacy-enhanced host.
- **Alternatives considered**: a host flag on the album. One album holds both kinds of item.

## R4 — Embedding errors and the video's title

- **Decision**:
  - `YtPlayerOptions.events` gets `onError`, and `YtPlayer` gets `getVideoData(): { video_id: string; title: string }`
    (`data/youtube/youtube-iframe.types.ts`). `YoutubePlayerEvents` gets `failed(code: number)`.
    `YoutubePlaybackEffect.attach` maps `onError` to it.
  - `stateChanged` also carries the title. The effect reads `getVideoData().title` on every state change, empty while
    the player does not know it yet.
  - The store gets three state fields. `failure: { item: YoutubeItem; code: number } | null` is set on any error and
    cleared on the next load. `unplayable` is a computed: the failure has code 101 or 150 and its item is a YouTube Music
    item. `videoTitle: string | null` is the latest non-empty title.
  - On an `unplayable` YouTube Music item the store does **not** select a video. The panel shows the
    "not playable here" message (i18n) and the `youtubeMusicLink`.
- **Test fake**: `data/youtube/testing/fake-youtube-playback.effect.ts` gives a `FakeYoutubePlaybackEffect`. Its `attach`
  records the event callbacks and returns a `FakeYtPlayer` that records calls. The test fires `ready`, `stateChanged` and
  `failed` by hand. It is provided in place of `YoutubePlaybackEffect` in `youtube-playback.store.spec.ts` (new).
- **Rationale**: 101 and 150 are the IFrame API's "embedding not allowed" codes. The API does not reveal them in advance
  (memory note of 2026-12-30), so they can only be handled on the event. Faking the effect rather than `window.YT` keeps
  the test at the store's own boundary.
- **Alternatives considered**: checking `embeddable` through the Data API in advance. It lets such videos through, and it
  costs quota.

## R5 — Typed queue items

- **Decision**: `QueueItem = { kind: 'album'; uid: string } | { kind: 'video'; videoId: string; artistUid: string }`
  (`data/radio/radio.model.ts`, re-exported). `PlayerQueueState.queue` becomes `QueueItem[]`.
  - The public methods keep their signatures. `playQueue(albumIds, label)` wraps the ids as album items.
    `startStation(station, label)` takes items from `RadioEffect.items$` (R7). `playQueuedAlbum(albumId)` stays.
    `playNextAlbum()` stays as the name the store's watcher calls, and it now plays whatever item is next.
  - New: `playQueuedItem(key)` for a click in the up-next list. The key is the item's `albumId` or `videoId`.
  - `queueRecords` becomes `QueuedEntry[]`. That is either the existing `QueuedRecord` with `kind: 'album'`, or a
    `QueuedVideo { kind: 'video'; videoId; artistName; thumbnailUrl }`, built by `queuedEntriesOf(queue, albums,
    artists)` in `player-sources.ts`.
- **Rationale**: the docs (Rádió) name this shape. With the signatures unchanged, the collection page, the collection
  detail page and the radio page keep working as they are (AC-5).
- **Alternatives considered**: a parallel `videos` array next to `queue`. Then the order between the two has to be
  rebuilt every time.

## R6 — Playing a video item and moving on

- **Decision**: the player store gets `playVideo(video: { videoId; artistName })`. It pauses Spotify if it plays (one
  call, local to this path), clears `session` and starts the YouTube store on a one-video album:
  `uid: 'video:<id>'`, `kind: 'video'`, nocookie host. The queue feature remembers the item that is on
  (`onAir: QueueItem | null`). The watcher that today calls `playNextOfQueue` when a record runs out gets a pure helper,
  `queueTurn({ onAir, youtubeEnded, youtubeFailure, recordFinished })` → `'next' | 'stay'`. It is unit-tested. A video
  that ends or fails (any error code) moves on. An album keeps today's rule.
  - A video starts no sitting and writes no play log. `listeningTo` needs a session with an album id, and the session is
    cleared.
  - The consent (`ExternalPlayerConsentService`) and `youtube.controllable()` still gate it. Without them a video item is
    passed over, as a record with no source is today.
  - The title while it plays is the YouTube store's `videoTitle`, falling back to "<Artist> – videó". It reaches
    `now().title` through `youtubeNow`.
- **Rationale**: clearing the session keeps the record-finished detector (`player.store.ts`, `ended()` path) from taking
  the video's end as the previous record's finish and moving on twice. A pure turn helper makes that testable without
  the whole store.
- **Alternatives considered**: a video `PlayRequest`. It would feed the sitting log and the verdict question, which are
  about records. The general "one source at a time" effect belongs to #143; here only the queue's own switch to a video
  pauses Spotify.

## R7 — The radio weave

- **Decision**: a new pure function in `data/radio/radio-picks.ts`:
  `weaveVideos(records: readonly { uid: string; artistUid: string | null }[], videosOf: (artistUid) => readonly string[], every = RADIO_VIDEO_EVERY, random = Math.random): QueueItem[]`.
  - At every `every`-th place of the output (5, 10, …), it puts a not-yet-used video of the **previous record's
    artist**, picked with `random`. If there is none, the record goes on and the next video turn comes at the next
    multiple.
  - `RADIO_VIDEO_EVERY = 5` goes in `radio.model.ts`.
  - `RadioEffect.items$(station, playable)` runs today's per-station album choice (the current `albums$` body, kept as a
    private step), then `weaveVideos`, for every station and every listener. The videos come from `artist.youtubeVideoIds`
    in the artist catalog (`ArtistStateService.selectEntities$()`, already loaded through the bundle). No query is run.
  - `isPlayable` (`radio.effect.ts:40-43`) drops the album-videos clause. It becomes
    `isSpotifyAlbumId || isYoutubePlaylistId`, and the subscriber gate comes from the player's `playableAlbumIds` (R2).
- **Rationale**: Q-YT-011 says the radio weaves videos for everyone, whatever the source. The docs' "Rádió" line "csak
  akkor sző, ha a lejátszó forrása a YouTube" contradicts it and is corrected in the docs task (D2). The gate decision of
  2026-12-30 says an album needs a source to be a record. The existing `weave` takes two independent lists. The video
  turn depends on the previous record, so it needs its own function; `weave` stays for the albums.
- **Alternatives considered**:
  - Generalising `weave` to items: its guest list cannot depend on the record before.
  - Taking the album's videos into the radio as well. The docs (Rádió → Az adat) name the artists' videos, and track
    videos would need queries.

## R8 — The artist page's "Videók" section and where its tracks come from

- **Decision**:
  - A pure `bandVideoIds(artist, discography, tracksByAlbum)` (`page/artist/artist-videos.ts`). It takes
    `artist.youtubeVideoIds`, then for each album in the page's discography order the album's `youtubeVideoIds`, then
    its tracks' `youtubeVideoId` in track order. It keeps valid ids only, each once, at its first place.
  - **The tracks** come from a new `AlbumDetailsEffect.trackVideoIdsOf$(albumUids)`, which combines
    `AlbumDetailsRepository.listTracks$` for each album. Each stream gets `startWith([])`, so one slow or failed album does
    not hold the section back (memory: a failed query never emits). The artist page store calls it once the discography
    is known. The repository's per-album query already goes through `FirestoreSyncService` with the cache key
    `track?albumUid=<uid>`, which the album page uses too.
  - The section is a shared component, `mc-videos-section` (`shared/youtube/videos-section.component.ts`). Its inputs
    are `videoIds: string[]` and `label` (the artist name, for alt texts). It shows thumbnails from
    `i.ytimg.com/vi/<id>/mqdefault.jpg` (already in the CSP `img-src`). A click calls `YoutubePlaybackStore.playVideos(ids,
    index, label)` when `embedAllowed()` (the consent), otherwise it links to `youtube.com/watch?v=<id>`.
    It plays on the app's one YouTube player (the dock floats over the page). With an empty list it renders nothing.
- **Read cost**: the first visit to an artist reads that artist's track documents once (about 10–15 per album). Later
  visits are served from the local cache with a delta check (1 + changes per album), and an album page opened later
  reuses the same cache. Fetching the whole track bundle (7786 documents, the largest bundle) for every visitor to show
  a few videos is rejected. So is a chunked `albumUid in […]` query: it would have new cache keys that the album page
  cannot reuse, and the 30-value limit applies.
- **Rationale**: REQ-YT-013 sets the order, and the gate left the track source to this plan.

## R9 — Translations and the hardcoded English titles

- **Decision**: new keys in `libs/core/i18n/assets/i18n/{hu,en,de}.json`:
  - the profile section (heading, intro, switch label);
  - the panel's "not playable here" message and the "Megnyitás a YouTube Musicban" link;
  - the queue's "<Artist> – videó" label and the "videó" badge;
  - the "Videók" heading and the thumbnail alt text.

  The up-next lists' English `'Play ' + title + ' now'` titles that the changed rows touch move to a key. The store's
  error string is left as it is (out of scope).
- **Rationale**: FR-016.

## Docs tasks (docs first, before the code)

- **D1** `docs/technikai/architektura/youtube.md` → Lejátszás: name the `track` item kind, `youtubeEmbedUrl` /
  `youtubeMusicLink`, and the `failure` / `unplayable` state.
- **D2** the same file → Rádió:
  - replace "A `RadioEffect` csak akkor sző, ha a lejátszó forrása a YouTube" with "mindenkinek, a forrástól függetlenül
    (Q-YT-011)";
  - add the `isPlayable` rule (a source is needed);
  - add that a video item clears the session and starts no sitting.
- **D3** the same file → Egy lejátszó: settle the track source of the artist's "Videók" section (R8), and mark what #139
  does and what #143 still does.
- **D4** after the manual check: the Safari result of AC-4b in Lejátszás.
- **D5** `docs/ux/web/youtube.md`: replace the drafted states with real captures after the implementation.
