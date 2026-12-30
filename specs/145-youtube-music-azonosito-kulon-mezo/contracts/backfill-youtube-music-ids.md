# Contract: `tools/sync/backfill-youtube-music-ids.mjs`

```text
YOUTUBE_API_KEY=… node tools/sync/backfill-youtube-music-ids.mjs [--env dev|prod]
  [--artist <name>] [--album <title>] [--report <file.json>] [--read-all] [--catch-up] [--confirm]
```

- **Reads**: the `track` and `album` features through `bundle-reader.mjs` (1 read + the delta; the artist name is the
  album's `artist.name`), and `videos.list` for every distinct `youtubeVideoId` (1 unit per 50).
- **Decides**: `youtubeMusicMoves` (`apps/functions/src/youtube-match.ts`), loaded through
  `tools/sync/functions-source.mjs`. A release-bound track (`releaseUid`) stays as `release-track`, and its video is
  not read.
- **Prints**:
    - per album, the tracks with their decision and reason;
    - the totals per reason;
    - the YouTube calls and units used.
    - `--report` writes the same as JSON.
- **Without `--confirm`**: writes nothing, and ends with `DRY RUN — add --confirm to write`.
- **With `--confirm`**:
    - the moves are written in one transaction per chunk of at most 400. The transaction reads each track again, and a
      `move` becomes `update(track/{uid}, stamp({ youtubeMusicVideoId: id, youtubeVideoId: null }))` only if the track
      still has `youtubeVideoId === id`, an empty `youtubeMusicVideoId`, no `releaseUid`, and the `albumUid` the
      decision was made on (`stillMovable`, `tools/sync/youtube-music-recheck.mjs`; blank strings count as empty). Only
      the track document is re-checked: the album's name and artist are the ones read at the start of the run
      (bundle + delta), because a rename or an artist fix does not make the video another album's track (accepted
      2026-12-30);
    - a track that changed since the run (or is gone) is left alone, printed as `changed since`, and listed under
      `changedSince` in the `--report` file;
    - then one `touchCatalog(db, ['track'])` (`catalog-sync.mjs`), if anything was written.
- **Fails before writing** when the key is missing, the bundle cannot be read, or YouTube answers with an error such as
  `quotaExceeded`. The message names the cause and never the key.
- **Idempotent**: a moved track has an empty `youtubeVideoId`, so a second run has nothing to move.
