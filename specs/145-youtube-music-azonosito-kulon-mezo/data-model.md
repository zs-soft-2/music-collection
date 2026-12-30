# Data model: The track's YouTube Music id in a field of its own (#145)

## Track (`track/{uid}`)

| Field                 | Type             | New?    | Written by                                  | Read by (now)                                       |
| --------------------- | ---------------- | ------- | ------------------------------------------- | --------------------------------------------------- |
| `youtubeVideoId`      | `string \| null` | no      | the track page's save (REQ-YT-005), by hand | player, track page, admin stats (public video)      |
| `youtubeMusicVideoId` | `string \| null` | **yes** | `album-apply` (REQ-YT-003), the backfill    | the pairing (server), admin stats; the player: #139 |

- Validation: an 11-character video id (`VIDEO_ID` in `youtube-lookup.ts`) in `album-apply`; `maxLength: 60` in the
  request schema, like `youtubeVideoId`.
- An old track has no `youtubeMusicVideoId`: it reads as `null` (server: `youtubeTrackRecordOf`), and on the client it
  is `undefined`, which is falsy.
- Written only into an empty field, and never together with `youtubeVideoId`. The one exception is the backfill's move,
  which sets `youtubeMusicVideoId` and empties `youtubeVideoId` (`null`) in one update, with `stamp`.
- The catalog bundle carries it without a code change (whole documents).

## YoutubeTrackRecord (functions, pairing input)

`{ uid, albumUid, releaseUid, index, name, durationSec, youtubeMusicVideoId }`. It replaces `youtubeVideoId`, which the
pairing no longer reads.

## YoutubeSongWrite (functions and `libs/api` mirror)

`{ trackUid: string; youtubeMusicVideoId: string }` (was `youtubeVideoId`).

## TrackStats (client)

`{ total, albumUids, withLyrics, withSpotify, withYoutube, withYoutubeMusic }`.

## Backfill decision (functions, `youtube-match.ts`)

```text
YoutubeMusicMoveInput  { uid, albumUid, releaseUid, youtubeVideoId, youtubeMusicVideoId }
YoutubeMusicMoveAlbum  { uid, name, artist }
YoutubeMusicMove       { trackUid, videoId, decision: 'move' | 'stay', reason }
reason (stay) ∈ music-id-filled | release-track | video-unreadable | not-a-music-track | other-album | other-artist | album-unknown
reason (move) = music-track
```

Only tracks with a non-empty `youtubeVideoId` are inputs. The order of the checks is the order of the reasons above:
`release-track` (the track has a `releaseUid`) comes right after `music-id-filled` and before the video is read, so a
release-bound track needs no YouTube call. It stays because the pairing never pairs it either (decision 2026-12-30).
An album name or artist that normalizes to an empty string (non-Latin or blank) gives `other-album` / `other-artist`.
