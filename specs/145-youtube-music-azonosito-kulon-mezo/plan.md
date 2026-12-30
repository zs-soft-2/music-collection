# Implementation Plan: The track's YouTube Music id in a field of its own

**Branch**: `145-youtube-music-azonosito-kulon-mezo` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/145-youtube-music-azonosito-kulon-mezo/spec.md`

## Summary

The track gets `youtubeMusicVideoId`, separate from its public video `youtubeVideoId` (Q-YT-010).

- `album-apply` and the pairing read and write only the new field. The pair in the request is renamed to
  `youtubeMusicVideoId` (decision 2026-12-30).
- The track page's video search keeps `youtubeVideoId`.
- A backfill script moves the values written since #138 that are YouTube Music tracks of their own album. The video
  description's album line decides (ADR-007). The script reuses the functions' YouTube code through a small resolve
  hook (research R1).
- The admin statistics count both fields.
- The player is not touched until #139 (accepted gap).

## Technical Context

**Language/Version**: TypeScript 6.0; Node 22 (`apps/functions`, and `tools/` with type stripping, Node ≥ 22.18);
Angular 20 (zoneless, signals) for the client

**Primary Dependencies**: Firebase Functions v2, firebase-admin (the script), YouTube Data API v3 (`videos.list` only, in
the script), Transloco

**Storage**: Firestore `track/{uid}`, with the new field `youtubeMusicVideoId`. Written by `album-apply` (transaction,
`stamp`, `touchCatalog`) and by the backfill (`tools/sync/catalog-sync.mjs` `stamp` + `touchCatalog`). The catalog
bundles carry whole documents.

**Testing**:

- `functions` (jest): writer, lookup parse, apply, the track record mapper, the pairing, the move rule, the schema;
- `unit` (jest):
    - album lib: service and data;
    - app: track-page store, track-stats effect, admin dashboard mapper;
- `manual`: dev dry run, `--confirm`, bundle check.

**Target Platform**: Cloud Functions europe-west4; web admin; a Node CLI run by the maintainer

**Project Type**: Nx web app + Firebase functions + `tools/sync` scripts

**Performance Goals**: the backfill reads the bundles (1 read + delta) and uses 1 YouTube unit per 50 tracks.
`album-apply` is unchanged in cost.

**Constraints**:

- no new function (europe-west4 vCPU quota);
- functions never import `libs/` (XIII);
- `spotify-match.ts` stays import-free;
- the key is never printed (XIX);
- functions deploy before hosting (the pair rename).

**Scale/Scope**: dev has a few dozen paired tracks (Xentrix and the #146 measurement albums); the script handles the
whole catalog.

## Constitution Check

| Principle                              | Status | How                                                                                                                          |
| -------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| I. Approved ACs                        | ✅     | approved 2026-12-30 (`issue-sync.md`)                                                                                        |
| II. Root cause                         | ✅     | one field held two meanings; it is split, not patched in the readers                                                         |
| III. A test proves the change          | ✅     | every changed or new function has a test (see "Functions and their tests")                                                   |
| IV. Ticket                             | ✅     | branch `145-…`, commits `(#145)`                                                                                             |
| V. Every layer                         | ✅     | `libs/api` model and types → album data/state (pass-through) → `AlbumYoutubeService`; server record → match → apply → writer |
| VI. No layer skipping                  | ✅     | unchanged chains; the stats go effect → mapper → page                                                                        |
| VII. Logic in the store                | ✅     | the pair building stays in `AlbumYoutubeService`; the stats in the effect and mapper                                         |
| VIII. No deploy without the maintainer | ⚠️     | functions, hosting, the dry run and `--confirm`, and the bundle rebuild each on go-ahead                                     |
| XI. Every AC names its level           | ✅     | spec AC table                                                                                                                |
| XII. Checks pass                       | ✅     | lint, `tsc -p apps/functions/tsconfig.app.json`, jest, build, `verify:csp`                                                   |
| XIII. Functions own project            | ✅     | the `libs/api` mirror is updated by hand; the script loads functions source, not `libs/`                                     |
| XIV/XV                                 | ✅     | no rules change (catalog writes are server-side); no new origin                                                              |
| XVII. Writes through wrappers          | ✅     | the `album-apply` transaction keeps `stamp`/`touchCatalog`; the script uses `catalog-sync.mjs`                               |
| XIX. Verification on dev, carefully    | ✅     | dry run first; the key comes from Secret Manager in the command and is never shown                                           |

Post-design re-check: unchanged (VIII stays ⚠️ by nature).

## Project Structure

### Documentation (this feature)

```text
specs/145-youtube-music-azonosito-kulon-mezo/
├── spec.md
├── issue-sync.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/youtube-lookup-album-apply.md
├── contracts/backfill-youtube-music-ids.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
docs/technikai/architektura/youtube.md   # first: „Ami ma megvan”, „Adatmodell”, „Az írás”, stats, the backfill
docs/felhasznaloi/youtube.md             # last: the REQ-YT-003 deviation line (#145) goes

apps/functions/src/
├── request-schema.ts        # TRACK + youtubeMusicVideoId (string, maxLength 60)
├── youtube-lookup.ts        # YoutubeSongWrite/YoutubeTrackRecord → youtubeMusicVideoId; parse; apply filter;
│                            #   + youtubeTrackRecordOf(id, data)
├── youtube.functions.ts     # tracksOfAlbum uses youtubeTrackRecordOf
├── youtube-match.ts         # pairSongs by youtubeMusicVideoId; + youtubeMusicMoves()
├── youtube-track-writer.ts  # reads/writes youtubeMusicVideoId
└── *.spec.ts

tools/sync/
├── functions-source.mjs           # new: resolve hook for extensionless imports in apps/functions/src
└── backfill-youtube-music-ids.mjs # new: dry run / --confirm

libs/api/src/lib/domain/music/track/track.ts              # + youtubeMusicVideoId
libs/api/src/lib/domain/music/external/youtube-lookup.ts  # YoutubeSongWrite.youtubeMusicVideoId
libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.ts   # pairs by the new name
libs/domain/music/album/src/lib/data/service/album-data.service.impl.spec.ts      # fixture → new name

apps/music-collection/src/app/data/track-stats/track-stats.effect.ts       # + withYoutubeMusic
apps/music-collection/src/app/page/admin/dashboard/admin-dashboard.mapper.ts   # + the fourth check
libs/core/i18n/assets/i18n/{hu,en,de}.json                                  # admin.field.youtubeMusicId
```

**Structure Decision**: no new function, library or route. The script is the one new runnable. It follows
`backfill-spotify-ids.mjs`.

## Design notes

- **The split on the server.**
    - `YoutubeTrackRecord.youtubeVideoId` becomes `youtubeMusicVideoId`. `pairSongs` uses it for `existingId`,
      `selectable` and the `matchTracks` "already has an id" input.
    - `applyYoutubeTrackIds` filters on `!track.youtubeMusicVideoId` and `inSource.has(pair.youtubeMusicVideoId)`.
    - `videosOfTopicAlbum` collects `pair.youtubeMusicVideoId`.
    - The writer re-checks and writes `youtubeMusicVideoId`. Nothing reads or writes `youtubeVideoId` on this path.
- **Old tracks.** `youtubeTrackRecordOf` reads with `textOrNull`, so an absent field is `null`. The client's readers are
  falsy-safe.
- **Track page (AC-3).**
    - No code change: the store and component already fill only `youtubeVideoId`, and the "already filled" guard stays.
    - A test asserts that the save payload holds only `youtubeVideoId` among the YouTube fields.
- **Backfill (AC-5).**
    - The script reads track and album through the bundles. It lists the tracks with a `youtubeVideoId`, calls
      `trackDetails` once per 50 ids, and runs `youtubeMusicMoves` (research R2).
    - It prints the report and, with `--confirm`, writes the moves in batches of 400, then touches the catalog once.
    - `--artist` and `--album` narrow the run, as in the Spotify backfill.
- **Resolve hook (R1).** `functions-source.mjs` registers a sync `resolve` hook. For a relative, extensionless
  specifier from a `.ts` parent under `apps/functions/src`, it retries with `.ts`. It exports `loadFunctionsSource(file)`,
  which also gives the "Node too old" message of the Spotify script.
- **Deploy order** (quickstart):
    1. functions `youtubeLookup`;
    2. hosting, right after;
    3. the dry run;
    4. `--confirm`;
    5. the bundle rebuild.

    Each step needs the maintainer's go-ahead.

## Functions and their tests

| Function                                            | Test                                                                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `parseYoutubeLookupRequest` (`album-apply` pairs)   | `youtube-lookup.spec.ts`: the new name passes, the old name is invalid                                           |
| `applyYoutubeTrackIds`                              | `youtube-lookup.spec.ts`: the filled `youtubeMusicVideoId` is skipped; a filled `youtubeVideoId` does not block  |
| `videosOfTopicAlbum`                                | `youtube-lookup.spec.ts` „album-apply Topic-forrással” (the new name)                                            |
| `youtubeTrackRecordOf` (new)                        | `youtube-lookup.spec.ts`: an absent field gives `null`; a public video is not read                               |
| `writeYoutubeTrackIds`                              | `youtube-track-writer.spec.ts`: writes only `youtubeMusicVideoId`, only into empty, leaves `youtubeVideoId`      |
| `pairSongs` / `pairYoutubeSongs` / `pairTopicSongs` | `youtube-match.spec.ts`: `existingId` and `selectable` by `youtubeMusicVideoId`                                  |
| `youtubeMusicMoves` (new)                           | `youtube-match.spec.ts`: every move and stay reason                                                              |
| TRACK schema                                        | `request-schema.spec.ts`: `youtubeMusicVideoId` accepted, too long rejected                                      |
| `AlbumYoutubeService.confirmYoutubeSongs`           | `album-youtube.service.spec.ts`: pairs carry `youtubeMusicVideoId`                                               |
| `AlbumDataServiceImpl.applyYoutubeTrackIds$`        | `album-data.service.impl.spec.ts`: forwards the pairs, re-reads the tracks                                       |
| `TrackPageStore` save / `chooseYoutubeVideo`        | `track-page.store.spec.ts`: only `youtubeVideoId`, no overwrite (AC-3)                                           |
| `toStats` (track-stats)                             | `track-stats.effect.spec.ts` (new): the two counts apart                                                         |
| `trackCompleteness`                                 | `admin-dashboard.mapper.spec.ts`: the fourth check                                                               |
| `functions-source.mjs`                              | manual: the script's dry run loads both files (it has no logic of its own to unit-test beyond the resolve retry) |

## Complexity Tracking

None. The resolve hook is the one new mechanism, and research R1 says why it beats the alternatives.
