# Data model: YouTube search (#138)

## Stored

| Path | Field | Type | New? | Written by |
|---|---|---|---|---|
| `artist/{uid}/album/{uid}` | `youtubePlaylistId` | `string \| null` | no | album form save (filled by `album-match`) |
| `artist/{uid}/album/{uid}` | `youtubeVideoIds` | `string[] \| null` | no | album form save (appended by `video-search`) |
| `track/{uid}` | `youtubeVideoId` | `string \| null` | no | `album-apply` (server, transaction) or the track page save |
| `artist/{uid}` | `youtubeVideoIds` | `string[] \| null` | **yes** | artist form save |

Validation: every id passes `parseYoutubeVideoId` / `parseYoutubePlaylistId` (`youtube-link.ts`); lists are
deduplicated, order kept. A missing artist field reads as `null`; no backfill.

`album-apply` accepts a pair only when: the track exists, `albumUid` matches, `releaseUid` is empty,
`youtubeVideoId` is empty (re-checked in the transaction), and the video is an item of the playlist. Otherwise it is
counted in `skipped`. A write gets `stamp()`; one `touchCatalog(['track'])` per transaction.

## Transient (callable / UI)

- **YoutubeAlbumSuggestion**: `playlistId`, `title`, `channel`, `thumbnailUrl | null`, `itemCount | null`, `url`
  (`https://music.youtube.com/playlist?list=<id>`), `score`.
- **YoutubeSongPair**: `trackUid`, `index`, `name`, `existingId | null`, `video: { id, title } | null`, `selectable`.
- **YoutubeVideoResult**: `id`, `title`, `channel`, `thumbnailUrl | null`, `durationSec | null`, `year | null`.
- **Picker row** (`libs/ui`): a video result + `alreadyIn: boolean`.

## State transitions (album form)

`idle` → (button) `searching` → `matched` (field filled; songs dialog if saved) | `candidates` (dialog) |
`message` (not found / quota / error / already filled) → `idle`. Songs dialog: `open` → (confirm) `saving` →
`saved` | `partly skipped` | `error` (ticks kept).
