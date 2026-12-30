# Contract: `youtubeLookup` callable (#138)

`onCall({ secrets: [YOUTUBE_API_KEY] })`, region europe-west4, App Check as every callable. Types are mirrored in
`libs/api/src/lib/domain/music/external/youtube-lookup.ts` and `apps/functions/src/youtube-lookup.ts`; keep both
copies in step.

## Permission (checked before parsing)

| kind | target | permission |
|---|---|---|
| `album-match` | — | `updateAlbumEntity` |
| `album-apply` | — | `updateAlbumEntity` |
| `video-search` | `album` | `updateAlbumEntity` |
| `video-search` | `track` | `updateTrackEntity` |
| `video-search` | `artist` | `updateArtistEntity` |

ADMIN passes all. Unauthenticated → `unauthenticated`; missing permission → `permission-denied`.

## `album-match`

Request: `{ kind: 'album-match', artist: string, name: string, year: number | null, albumUid: string | null,
playlistId: string | null }` — `playlistId` set when the admin already chose a candidate (no search then).

Response: `{ status: 'matched' | 'unsure' | 'none', playlistId: string | null,
candidates: YoutubeAlbumSuggestion[] /* ≤ 5, best first; empty when matched */,
songs: YoutubeSongPair[] | null /* null without albumUid or playlistId, or when the songs of a sure search match could not be read (the playlist is still returned) */ }`

## `album-apply`

Request: `{ kind: 'album-apply', albumUid: string, playlistId: string, pairs: { trackUid: string,
youtubeVideoId: string }[] /* 1…500 */ }`

Response: `{ written: number, skipped: number }`

## `video-search`

Request: `{ kind: 'video-search', target: 'album' | 'track' | 'artist', artist: string, album?: string | null,
track?: string | null }` — the query is `artist [album] [track]`.

Response: `{ videos: YoutubeVideoResult[] /* ≤ 10 */ }`

## Validation

- `playlistId`: `/^OLAK5uy_[A-Za-z0-9_-]{20,60}$/` for `album-apply`; `/^[A-Za-z0-9_-]{10,80}$/` accepted as a
  chosen candidate in `album-match`.
- `youtubeVideoId`: `/^[A-Za-z0-9_-]{11}$/`.
- Text fields trimmed, required ones non-empty, ≤ 200 characters.
- Anything else → `invalid-argument` with a fixed message.

## Errors

| Cause | Code | Client message key |
|---|---|---|
| `quotaExceeded`, `dailyLimitExceeded` | `resource-exhausted` | `…youtube-quota` |
| bad request shape | `invalid-argument` | `…youtube-error` |
| playlist gone at apply | `not-found` | `…youtube-error` |
| network, 5xx, other | `unavailable` | `…youtube-error` |

The API key and YouTube's own error text are never logged or returned; the log has the code and the error class.
