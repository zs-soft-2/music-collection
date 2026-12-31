# Data model: #139

No new Firestore collection, no new catalog field, no rules change. Paths are relative to `apps/music-collection/src/app/`.

## Stored

### `user/{uid}/setting/youtube-music` (new document, existing rule)

| field | type | default | notes |
|---|---|---|---|
| `subscribed` | boolean | `false` (no document = not a subscriber) | written only by the collector (`isSelf(uid)`, `firestore.rules:593-596`); written through `UserSettingsEffect.save` → `UserSettingsRepository` |

The setting object is `YOUTUBE_MUSIC_SETTING: UserSetting<boolean>` in `data/youtube/youtube-music.setting.ts`.
`toValue` gives `data['subscribed'] === true`, and `toDocument` gives `{ subscribed }`. A guest has no user document, so
the value is `false`.

### Catalog fields read (unchanged)

| entity | field | meaning here |
|---|---|---|
| album | `youtubePlaylistId` | the YouTube Music playlist: the only thing that makes an album playable on YouTube Music |
| album | `youtubeVideoIds` | public videos: the artist page's section (and the album page's panel until #143) |
| artist | `youtubeVideoIds` | public videos: the artist page's section, and the radio's woven videos |
| track | `youtubeVideoId` | public video: the artist page's section |
| track | `youtubeMusicVideoId` (#145) | the YouTube Music track: the track page's YouTube Music source |

## In memory (client)

### `PlayRequest` (`shared/player/player-request.ts`)

New field `youtubeMusicVideoId: string | null`. The track page sets it, only to a valid id. `albumPlayRequest` sets it
to `null`.

### `YoutubeItem` (`shared/youtube/youtube-playback.store.ts`)

```text
{ kind: 'playlist'; id }   YouTube Music, www.youtube.com
{ kind: 'track'; id }      YouTube Music, www.youtube.com   (new)
{ kind: 'video'; id }      public video,  www.youtube-nocookie.com
```

### `YoutubePlaybackState` additions

| field | type | rule |
|---|---|---|
| `failure` | `{ item: YoutubeItem; code: number } \| null` | set by `onError`; cleared by every new load (`open`, `switchTo`, `playAlbum`, `select`, `close`) |
| `videoTitle` | `string \| null` | the last non-empty `getVideoData().title`; cleared by a new load |
| `unplayable` (computed) | boolean | `failure?.code` is 101 or 150 **and** `failure.item` is a YouTube Music item |

### `QueueItem` (`data/radio/radio.model.ts`)

```text
{ kind: 'album'; uid }
{ kind: 'video'; videoId; artistUid }
```

`PlayerQueueState.queue: QueueItem[]` (was `string[]`). New `onAir: QueueItem | null` holds the item the queue put on
last.

### `QueuedEntry` (`shared/player/player-request.ts`)

```text
QueuedRecord & { kind: 'album' }                      (albumId, albumTitle, artistName, coverUrl)
QueuedVideo { kind: 'video'; videoId; artistName; thumbnailUrl }
```

The list key is `albumId` or `videoId`. An item that the catalog cannot name (an unknown album, or a video whose artist
is not known) is left out of the list, as today.

## Derivations (pure, unit-tested)

| function | file | input → output |
|---|---|---|
| `youtubeMusicPlayable(request, subscribed)` | `shared/player/player-sources.ts` | → boolean (R2) |
| `playableSourcesOf(albums, { ownApp, canDriveYoutube, subscribed })` | same | → `{ spotify, youtube }`; youtube only by playlist and only for a subscriber |
| `queuedEntriesOf(queue, albums, artists)` | same | → `QueuedEntry[]` |
| `youtubeEmbedUrl(item, params)`, `youtubeMusicLink(item)`, `isYoutubeMusicItem(item)` | `shared/youtube/youtube-embed.ts` | host by kind; link or null |
| `weaveVideos(records, videosOf, every, random)` | `data/radio/radio-picks.ts` | → `QueueItem[]`; a video at every 5th place from the previous record's artist, each once |
| `queueTurn({ onAir, youtubeEnded, youtubeFailure, recordFinished })` | `shared/player/player-queue.feature.ts` (exported helper) | → `'next' \| 'stay'` |
| `bandVideoIds(artist, discography, tracksByAlbum)` | `page/artist/artist-videos.ts` | → `string[]`, ordered and unique (REQ-YT-013) |

## State transitions

```text
YouTube Music item loading ──onError 101/150──▶ unplayable (message + link, no video fallback)
                           ──onError other ───▶ failure kept, no message change
queue onAir = video ──ended──▶ next item
                    ──failure (any code)──▶ next item
                    ──skip──▶ next item
switch on  (profile) ─▶ youtubeMusicSubscribed = true  ─▶ sources/cards/links appear on the next read
switch off (profile) ─▶ youtubeMusicSubscribed = false ─▶ no longer offered; a playlist already playing plays on until the next start
```
