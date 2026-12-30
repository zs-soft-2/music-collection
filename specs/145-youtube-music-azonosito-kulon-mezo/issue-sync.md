## Issue sync: #145 "A szám YouTube Music-azonosítója külön mezőben" — dev @ 58762c9e

**Summary**: 3 ✅ · 6 ⚠️ · 0 ❌ · baseline green

Approved by the maintainer on 2026-12-30.

### Current-state claims

| #   | Claim                                                      | Status | Evidence / correction                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ---------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | The track has one YouTube field                            | ⚠️     | `libs/api/src/lib/domain/music/track/track.ts:47` `youtubeVideoId`; schema `apps/functions/src/request-schema.ts:221` (TRACK, `maxLength: 60`). No mapper copies it (`track.mapper.ts` has no YouTube field). The bundles add whole documents (`catalog-bundles.ts:603-629`, `guest-bundle.ts`), so a new field rides along. Beware: `grep youtubeVideoId` also hits the album and artist `youtubeVideoIds`                |
| C2  | `album-apply` writes `youtubeVideoId`, only into empty     | ✅     | `youtube-lookup.ts:705-712` (own album, no `releaseUid`, empty `youtubeVideoId`, in source); `youtube-track-writer.ts:36-47` re-checks inside the transaction                                                                                                                                                                                                                                                              |
| C3  | The track-page search fills `youtubeVideoId`, no overwrite | ✅     | `track-page.store.ts:742` (`searchYoutubeVideos`), `:823-826` (`chooseYoutubeVideo` guard on the edited link, `youtube-already-filled`); saved by `track-page.component.ts:147`                                                                                                                                                                                                                                            |
| C4  | The client marks filled rows by `youtubeVideoId`           | ⚠️     | The server marks them: `youtube-match.ts:79/94-96` (`existingId`, `selectable`), track records from `youtube.functions.ts:50`. The pair travels as `{trackUid, youtubeVideoId}` (`youtube-lookup.ts:432-444`, `album-youtube.service.ts:304-314`). Re-read after save reads whole documents (`album-data.service.impl.ts:203-235`)                                                                                         |
| C5  | A backfill template exists                                 | ✅     | `tools/sync/backfill-spotify-ids.mjs` (dry run, `--confirm`, bundle reader, batches of 400); wrapper `tools/sync/catalog-sync.mjs`                                                                                                                                                                                                                                                                                         |
| C6  | The script can reuse the description parser                | ⚠️     | `albumOfDescription` (`youtube-match.ts:149`) and `trackDetails` (`youtube-client.ts:364`) exist, but tools load functions TS with Node type stripping (`backfill-spotify-ids.mjs:104-122`), which only works for import-free files. `youtube-match.ts:17` and `youtube-client.ts:16` import `./spotify-match` without extension: `ERR_MODULE_NOT_FOUND` on Node 22.23. The parser must move to an import-free file (plan) |
| C7  | Readers of the track field                                 | ⚠️     | Player (`player-request.ts:47/131/214-221`, `player.store.ts:171/311/824`), track page (`track-page.store.ts:270/895`, `track-page.component.ts:96-97/147`), admin stats (`track-stats.effect.ts:27`, `admin-dashboard.mapper.ts:174`), `track-details.repository.ts:37`. Radio, album page, artist page read only album/artist `youtubeVideoIds`                                                                          |

### Tasks

| #   | Task                                                                 | Status | Evidence                     |
| --- | -------------------------------------------------------------------- | ------ | ---------------------------- |
| T1  | New field `youtubeMusicVideoId` on the track (model, schema, bundle) | ⬜     | only in docs and other specs |
| T2  | `album-apply` writes it, checks only it                              | ⬜     | C2                           |
| T3  | Backfill script                                                      | ⬜     | C5, C6                       |
| T4  | Pairing dialog marks by the new field (server) and sends it          | ⬜     | C4                           |
| T5  | Admin statistics: two counts (decision 2026-12-30)                   | ⬜     | C7                           |

### Docs

| Requirement / screen / architecture | Change                                                                                                             | File                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| REQ-YT-003                          | the deviation line naming #145 goes when done                                                                      | `docs/felhasznaloi/youtube.md:59`                            |
| REQ-YT-005                          | text already states the target; no change                                                                          | `docs/felhasznaloi/youtube.md:72-77`                         |
| Architecture „Ami ma megvan”        | line 12 is stale (the track field splits)                                                                          | `docs/technikai/architektura/youtube.md:12`                  |
| Architecture „Adatmodell”           | the backfill rule says „in the album's YouTube Music list”; ADR-007 and the issue say the description's album line | `docs/technikai/architektura/youtube.md:107-110`             |
| Architecture „Az írás”              | still names `youtubeVideoId` and the list items; after #146 a Topic source checks channel and album line           | `docs/technikai/architektura/youtube.md` „Az írás”           |
| Admin dashboard statistics          | the second count is new                                                                                            | the admin docs section that lists the counts (plan finds it) |
| Screens                             | the songs dialog does not change visually                                                                          | —                                                            |
| ADR                                 | none new: ADR-007 already covers the backfill rule                                                                 | —                                                            |

### Testing plan

Test levels from `.specify/project/verify.md`: `functions` (writer, lookup, match, schema, bundles, the new description
parser), `unit` (album lib: service and data; app: track-page store, track-stats effect, admin dashboard mapper),
`manual` (backfill dry run on dev). No `track.mapper.spec.ts` exists and the mapper does not copy the field, so the
reading of old tracks as `null` is proven on the model / read path the plan names.

### Constitution

- VIII: deploys and the backfill with `--confirm` only with the maintainer's go-ahead, one step at a time.
- XVII: the backfill writes through `tools/sync/catalog-sync.mjs` (`stamp`, `touchCatalog`).
- XIII: the functions do not see `libs/`: the API type mirror is updated by hand.
- XIX: the YouTube key is piped from Secret Manager and never shown.
- ⚠️ Client/function version drift: renaming the pair field needs functions first, hosting right after.

### Baseline tests

| Command                                                                            | Result             | Failing |
| ---------------------------------------------------------------------------------- | ------------------ | ------- |
| `npx jest -c apps/functions/jest.config.ts youtube spotify-match catalog`          | 9 suites, 209/209  | —       |
| `npx jest -c libs/domain/music/album/jest.config.ts`                               | 20 suites, 146/146 | —       |
| `npx jest -c libs/domain/music/artist/jest.config.ts`                              | 20 suites, 103/103 | —       |
| `npx jest -c apps/music-collection/jest.config.ts player artist.mapper track-page` | 15 suites, 130/130 | —       |

### Approved acceptance criteria

| AC   | Given / When / Then                                                                                                                                                                                                                                                                                                                                         | REQ                    | Source                | Tasks | Verification       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------- | ----- | ------------------ |
| AC-1 | Az `album-apply` a számok `youtubeMusicVideoId` mezőjébe ír, csak üres mezőbe, és a `youtubeVideoId`-hoz nem nyúl.                                                                                                                                                                                                                                          | REQ-YT-003             | issue                 | T2    | functions          |
| AC-2 | A szám modellje, mappere és a kérés-sémája ismeri a `youtubeMusicVideoId`-t, validálva. A régi számokon `null`-ként olvasódik, és a mező a katalógus-bundle-be kerül.                                                                                                                                                                                       | REQ-YT-003             | issue                 | T1    | unit + functions   |
| AC-3 | A számlap videókeresése továbbra is a `youtubeVideoId`-t tölti, és nem írja felül a kitöltöttet.                                                                                                                                                                                                                                                            | REQ-YT-005             | issue                 | T1    | unit               |
| AC-4 | A szerver a számpárosításnál a `youtubeMusicVideoId` alapján jelöli a kitöltött és a nem választható sorokat. A kliens a párokat `youtubeMusicVideoId` néven küldi, és a mentés után visszaolvassa a számokat.                                                                                                                                              | REQ-YT-003             | issue, reworded by C4 | T4    | functions + unit   |
| AC-5 | Egy visszatöltő script a `youtubeVideoId`-ból áthelyezi a `youtubeMusicVideoId`-ba azokat az értékeket, amelyek videójának leírása art track-albumsorként ennek az albumnak a nevét és előadóját hordozza (ADR-007), és a `youtubeVideoId`-t üríti. A többi érték nyilvános videóként marad. Alapból dry run, írni csak `--confirm`-mal ír, a wrapperen át. | REQ-YT-003             | issue                 | T3    | functions + manual |
| AC-6 | Az admin statisztika külön számolja a nyilvános videós (`youtubeVideoId`) és a YouTube Music-azonosítós (`youtubeMusicVideoId`) számokat.                                                                                                                                                                                                                   | REQ-YT-003, REQ-YT-005 | decision 2026-12-30   | T5    | unit               |

### Decisions (2026-12-30)

1. Playback in the meantime: accepted gap. The player keeps reading `youtubeVideoId` until #139.
2. The `album-apply` pair field is renamed to `youtubeMusicVideoId`; deploy functions, then hosting right after.
3. The admin statistics show two counts (AC-6).
4. The AC list above is approved.
