# Contract: `youtubeLookup` `album-apply` (changed by #145)

Only the pair's field changes. Everything else is as in #146 (`specs/146-youtube-music-kereses-hiba/contracts/`).

## Request

```ts
{
  kind: 'album-apply';
  albumUid: string;
  source: { kind: 'playlist'; playlistId: string } | { kind: 'topic'; channelId: string; album: string };
  pairs: { trackUid: string; youtubeMusicVideoId: string }[]; // 1–MAX_PAIRS; the id matches VIDEO_ID
}
```

- A pair without `youtubeMusicVideoId`, for example one with the old `youtubeVideoId`, is `invalid-argument`
  („Minden párnak kell videóazonosító.”).

## Server rule

A pair is written when:

- the track is the album's own (`albumUid`) and has no `releaseUid`;
- its `youtubeMusicVideoId` is empty, checked again inside the transaction;
- the id is in the source (the playlist's playable items, or the Topic channel's videos with this album line).

The write is `{ youtubeMusicVideoId }` with `stamp`, plus one `touchCatalog(['track'])`. `youtubeVideoId` is never read
or written here.

## Response

Unchanged: `{ written: number; skipped: number }`.

## Pairing answers (`album-match`, `album-songs`)

`songs[]` rows keep their shape. `existingId` is the track's `youtubeMusicVideoId`. `selectable` is `false` when that is
filled or when there is no pair.
