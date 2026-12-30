# Research: The track's YouTube Music id in a field of its own (#145)

All facts are from `dev` @ 58762c9e (`issue-sync.md`), checked again while planning.

## R1. How the backfill script reuses the functions' YouTube code

- **Decision**: a small resolve hook, `tools/sync/functions-source.mjs`. It lets a `tools/` script import
  `apps/functions/src/*.ts` files that import each other without an extension. The script then loads
  `youtube-client.ts` (`createYoutubeClient().trackDetails`) and `youtube-match.ts` (the new decision function) as they
  are.
- **Rationale**:
    - The tools already load functions TS with Node's type stripping (`backfill-spotify-ids.mjs:104-122`, Node ≥ 22.18).
      That works only for import-free files.
    - `youtube-match.ts:17` and `youtube-client.ts:16` import `./spotify-match` without an extension, which Node cannot
      resolve (`ERR_MODULE_NOT_FOUND`, Node 22.23).
    - The functions' `tsc` (`moduleResolution: node16`, CommonJS output) needs the extensionless form, so the sources stay
      as they are.
    - `node:module` `registerHooks` (sync, Node ≥ 22.15) retries a failed relative specifier from a `.ts` parent with
      `.ts`. This was prototyped on the scratchpad: both files load and `albumOfDescription` parses a Topic description.
    - Every other import in the two files is `import type`, which type stripping removes.
- **Alternatives considered**:
    - Moving `albumOfDescription` and `normalizeTitle` into a new import-free file. Rejected: it splits `spotify-match.ts`,
      and the script would still need its own `videos.list` call (a duplicate of `trackDetails`).
    - `allowImportingTsExtensions` with `rewriteRelativeImportExtensions` in the functions. Rejected: it touches every
      functions import for one script.
    - Calling the deployed callable from the script. Rejected: it needs an admin ID token, and the callable has no
      "describe these videos" kind.

## R2. The move rule

- **Decision**: a pure function in `youtube-match.ts`: `youtubeMusicMoves(tracks, albums, details)`. Per track with a
  `youtubeVideoId`, it returns `move` or `stay` with a reason:
    - **move**: the video's description parses with `albumOfDescription` (ADR-007), the album line equals the album name,
      and the credits name the album's artist. The album and artist names are compared with `normalizeTitle`, as
      `sameAlbumLine` does in `youtube-lookup.ts:539`.
    - **stay**, with one of these reasons:
        - `music-id-filled`: the track already has a `youtubeMusicVideoId`; nothing is touched;
        - `release-track`: the track is release-bound (`releaseUid`); its video is not read;
        - `video-unreadable`: `videos.list` did not return the video (deleted or private);
        - `not-a-music-track`: the description is not a Topic description (a clip, a live video, a fan upload);
        - `other-album`: the album line names another album (a single or a compilation);
        - `other-artist`: the credits do not name the album's artist;
        - `album-unknown`: the track's album is not in the catalog read.
- **Rationale**:
    - The issue and ADR-007 say the description's album line decides, not a list: YouTube does not give an album's list
      (#146).
    - The same normalization as the live `album-apply` check means that a pair the server accepted today is a pair the
      backfill moves.
    - It sits next to `topicTracksOf` and is unit-tested in `youtube-match.spec.ts`, as `backfillSpotifyIds` sits in
      `spotify-match.ts`.
- **Alternatives considered**:
    - Moving only the values written by `album-apply`. Rejected: a write is not marked, and the track page can also hold a
      Topic video by hand.
    - Also requiring the channel to be the artist's Topic channel. Rejected: it costs a `search` call (100 units) per
      artist, and the description's `Provided to YouTube by` already marks an art track.
- **Description only (decided 2026-12-30)**: the backfill does not check whether the video is embeddable or uploaded by
  the Topic channel, unlike `album-apply`.
    - A non-embeddable art track is still a YouTube Music track, and embed-blocked videos (error 150) are accepted.
    - The channel could only be checked with a `search` call at 100 units each.
    - A re-upload that copies a Topic description is rare and accepted.
    - Release-bound tracks (`releaseUid`) stay with the reason `release-track`, decided the same day; this is the same
      scope as `album-apply`.

## R3. The new field on reads and in the bundle

- **Decision**:
    - The track model gets `youtubeMusicVideoId?: string | null`.
    - The functions' track record for the pairing (`YoutubeTrackRecord`) carries `youtubeMusicVideoId` instead of
      `youtubeVideoId`. Its mapping moves out of `youtube.functions.ts:31-52` into an exported pure function,
      `youtubeTrackRecordOf(id, data)` in `youtube-lookup.ts`, so "old track reads as `null`" gets a functions test.
    - The request schema (`request-schema.ts`, TRACK) gets `youtubeMusicVideoId: { kind: 'string', maxLength: 60 }`.
    - Nothing changes in the bundles.
- **Rationale**:
    - `youtube.functions.ts` imports firebase and has no unit test. A pure mapper is the smallest testable seam.
    - The bundles add whole `DocumentSnapshot`s (`catalog-bundles.ts:603-629`, `guest-bundle.ts`), so the field rides
      along.
    - The client reads raw documents. An absent field is `undefined`, and every reader already treats it with `?? null` or
      `!!`.
- **Alternatives considered**: a unit test on `catalog-bundles.ts` for the new field. Rejected: no code there changes,
  and the test would assert Firestore's own bundle builder. The bundle is checked on dev after the rebuild (quickstart).

## R4. The pair's field name in the request

- **Decision**: the `album-apply` pair becomes `{ trackUid, youtubeMusicVideoId }` (decision of 2026-12-30). A pair
  without `youtubeMusicVideoId` is invalid (`Minden párnak kell videóazonosító.`), including one with the old name.
- **Rationale**: the same name end to end, and no silent mixing of the two fields.
- **Consequence**: clients and functions drift during a deploy, so functions go first and hosting right after. Between
  the two, the old client's save answers with the "nem sikerült" message, and a retry after the hosting deploy works.
- **Alternatives considered**: accepting both names. Rejected: the maintainer chose the clean rename, and the window is
  minutes.

## R5. The admin statistics

- **Decision**: `TrackStats` gains `withYoutubeMusic` (`!!track.youtubeMusicVideoId`). `trackCompleteness` lists it as
  a fourth check, `admin.field.youtubeMusicId` („YouTube Music-azonosító” / „YouTube Music id” / „YouTube-Music-ID”),
  after `admin.field.youtubeVideo`. The `withYoutube` count stays the public video.
- **Rationale**: decision 2026-12-30 (two counts). The existing row's meaning (public video) does not change.

## R6. Readers that keep `youtubeVideoId`

- **Decision**: these readers are unchanged:
    - the player (`player-request.ts`, `player.store.ts`);
    - the track page (`track-page.store.ts`, `track-page.component.ts`, `track-details.repository.ts`);
    - the radio, the album page and the artist page.
- **Rationale**: decision 2026-12-30. Playback of the YouTube Music id is #139. The gap is accepted and written in the
  spec's Assumptions.

## R7. Cost and key of the backfill

- **Decision**:
    - The key is in `YOUTUBE_API_KEY`, set from Secret Manager in the same command:
      `YOUTUBE_API_KEY="$(gcloud secrets versions access latest --secret=YOUTUBE_API_KEY --project <project>)" node …`.
      The key is never printed. This follows the Spotify backfill's environment variables.
    - Cost: `videos.list` at 1 unit per 50 videos. The script prints the call count.
    - A quota error stops the run before any write: the reads all come first, then the batches.
- **Rationale**: the same shape as `backfill-spotify-ids.mjs`, so its operator knows the run.
