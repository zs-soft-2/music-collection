# Contract: `youtubeLookup` album kinds after ADR-007 (#146)

Only `album-match` and `album-apply` change; `video-search` and the permissions (`updateAlbumEntity`) stay as in
`specs/138-youtube-kereses/contracts/youtube-lookup-callable.md`.

## The source of an album's YouTube Music

```ts
type YoutubeAlbumSource =
	| { kind: 'topic'; channelId: string; album: string } // the artist's Topic channel and the album line
	| { kind: 'playlist'; playlistId: string }; // a pasted OLAK5uy_ list (today's route)
```

- `channelId`: `/^UC[A-Za-z0-9_-]{22}$/`; `album`: 1–200 characters, the album line as the descriptions spell it.
- `playlistId`: as today.

## `album-match`

Request: `{ kind: 'album-match', artist, name, year, albumUid: string | null, source: YoutubeAlbumSource | null }`

- `source: null` → the Topic search (ADR-007): channel search, then per channel (at most 2) one page of the in-channel
  search plus `videos.list`; at most 3 `search.list` calls. A given `source` skips the search: the chosen candidate or the pasted list.
- The old `playlistId` field is still accepted and read as `{ kind: 'playlist', playlistId }`, so an older client keeps working.

Response:

```ts
{
  status: 'matched' | 'unsure' | 'none';
  source: YoutubeAlbumSource | null;          // set when matched
  playlistId: string | null;                  // set only for the playlist source (old clients read this)
  candidates: YoutubeAlbumSuggestion[];       // ≤ 5, best first; empty when matched
  songs: YoutubeSongPair[] | null;            // null without albumUid, or when the tracks could not be read
}

interface YoutubeAlbumSuggestion {           // one album line of a Topic channel, or a list
  source: YoutubeAlbumSource;
  playlistId: string | null;                  // the list for the playlist source, null for topic (old clients read it)
  title: string;                              // the album line (or the list title)
  channel: string;                            // e.g. "Xentrix - Topic"
  thumbnailUrl: string | null;                // of the first track
  itemCount: number | null;                   // tracks of this album line found in the channel
  url: string;                                // music.youtube.com/watch?v=<first track> (topic) or the list URL
  score: number;
}
```

## `album-apply`

Request: `{ kind: 'album-apply', albumUid, source: YoutubeAlbumSource, pairs: { trackUid, youtubeVideoId }[] }`
(the old `playlistId` field is read as a playlist source).

Server check per pair:

- the track belongs to the album, it has no `releaseUid`, and its target field is empty;
- `topic`: `videos.list` of the given ids, where `snippet.channelId === channelId` and the album line matches `album`;
- `playlist`: today's playable-items check.

Response unchanged: `{ written, skipped }`. Quota: `topic` 1 unit per 50 ids; `playlist` as today.

## Errors

Unchanged: `invalid-argument`, `permission-denied`, `resource-exhausted` (quota), `not-found` (pasted list gone, or the album line of a given `topic` source gone from the channel), `internal`.
