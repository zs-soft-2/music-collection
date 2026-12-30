# Verification: The track's YouTube Music id in a field of its own — issue #145 — 145-youtube-music-azonosito-kulon-mezo @ f3cf97ca — 2026-12-30 (third run, after the second convergence)

**Result**: READY FOR PR (6 ✅ · 2 ⚠️ · 0 ❌)

Every acceptance criterion is met, on dev too. The findings of the first two runs are closed (T023–T027). The gaps
left were accepted by the maintainer on 2026-12-30: one code-review finding on the re-check's scope (the album's own
name and artist are not re-read, see finding 6; the contract now says so), and the screens, which the maintainer
checked by hand but which were not captured.

## Acceptance criteria

| AC   | Criterion                                                                                                                                                             | Verdict | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | `album-apply` writes `youtubeMusicVideoId`, only into an empty field, and leaves `youtubeVideoId` alone                                                               | ✅      | `youtube-track-writer.spec.ts` „a nyilvános videó nem akadály, és ahhoz nem nyúl (#145, AC-1)” ✅, the „közben azonosítót kapott számot nem írja felül” case ✅; `youtube-lookup.spec.ts` „a nyilvános videó nem akadály: csak a YouTube Music-azonosító számít (#145, AC-1)” ✅. Code: `youtube-track-writer.ts:36-47`, `youtube-lookup.ts` `applyYoutubeTrackIds` (`!track.youtubeMusicVideoId`). Deployed to dev on 2026-12-30                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| AC-2 | The model, mapper and request schema know `youtubeMusicVideoId`, validated; it reads as `null` on old tracks; the field reaches the bundle                            | ✅      | `request-schema.spec.ts` „the track youtubeMusicVideoId (#145, AC-2)” ✅; `youtube-lookup.spec.ts` „youtubeTrackRecordOf (#145, AC-2)” ✅ (absent or blank → `null`, the public video is not read). Code: `libs/api/…/track/track.ts:47-50`, `request-schema.ts:222`, `youtube-lookup.ts` `youtubeTrackRecordOf`, `youtube.functions.ts` `tracksOfAlbum`. Dev: the track bundle was rebuilt (`bundles/track/1798659505.bundle`), and reading it back shows the 10 moved tracks with `youtubeMusicVideoId`                                                                                                                                                                                                                                                                                                                                                                                |
| AC-3 | The track page's video search still fills `youtubeVideoId` and does not replace a filled one                                                                          | ✅      | `track-page.store.spec.ts` „a mentés csak a nyilvános videót viszi, a YouTube Music-azonosítóhoz nem nyúl (AC-3)” ✅, plus the two `chooseYoutubeVideo` tests tagged AC-3 ✅. The code is unchanged (`track-page.store.ts:823-826`, `track-page.component.ts:147`). Manual on dev: confirmed by the maintainer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| AC-4 | The server marks filled and unselectable rows by `youtubeMusicVideoId`; the client sends the pairs under that name and re-reads the tracks                            | ✅      | `youtube-lookup.spec.ts` „a pár a youtubeMusicVideoId nevet viszi; a régi youtubeVideoId érvénytelen (#145, AC-4)” ✅; `youtube-match.spec.ts` „a kitöltött YouTube Music-azonosítójú sor nem választható … (#145, AC-4)” ✅; `album-youtube.service.spec.ts`, both pair tests tagged „(#145, AC-4)” ✅; `album-data.service.impl.spec.ts` (re-read) ✅. Code: `youtube-match.ts` `pairSongs`, `album-youtube.service.ts:304-314`, `libs/api/…/external/youtube-lookup.ts`. Manual on dev: confirmed by the maintainer (the 10 paired rows are filled and not selectable)                                                                                                                                                                                                                                                                                                                |
| AC-5 | A backfill moves the values whose description's album line names this album and artist, empties `youtubeVideoId`; dry run by default, `--confirm` through the wrapper | ✅      | `youtube-match.spec.ts` „youtubeMusicMoves (#145, AC-5)”: 6 tests, every move and stay reason, the empty normalized name and `release-track` ✅. The write-time re-check `stillMovable` (`tools/sync/youtube-music-recheck.mjs`): a `node -e` assert of 8 cases ✅ (same video, video changed, music id filled, gone, blanks, bound to a release since, moved to another album since, missing album field). Code: `youtube-match.ts` `youtubeMusicMoves`, `tools/sync/backfill-youtube-music-ids.mjs`, `tools/sync/functions-source.mjs`. Dev on 2026-12-30: the dry run gave 10 moves (Xentrix – Allied With the Enemy, all `music-track`, 1 unit); `--confirm` wrote 10/10 and touched `track`; a second dry run had nothing to do; Firestore read back `bab2sCEOjd6w5WIiWJnh_002` with `youtubeMusicVideoId = 1DqYtjsVoUE`, `youtubeVideoId = null`. See the review findings for prod |
| AC-6 | The admin statistics count the public video and the YouTube Music id apart                                                                                            | ✅      | `track-stats.effect.spec.ts` (new), 2 tests „(#145, AC-6)” ✅; `admin-dashboard.mapper.spec.ts` „… the YouTube Music id on its own row (#145, AC-6)” ✅. Code: `track-stats.effect.ts` `withYoutubeMusic`, `admin-dashboard.mapper.ts` `trackCompleteness`, i18n `admin.field.youtubeMusicId` (hu/en/de). Manual on dev: confirmed by the maintainer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

`npx jest -c apps/functions/jest.config.ts -t "#145"`: 15 passed.

## Docs

| Requirement / doc                                                   | Change on the branch                                                                           | Evidence                                                           | Verdict |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------- |
| REQ-YT-003                                                          | the #145 deviation line removed (`cecc9c44`)                                                   | AC-1, AC-4, AC-5                                                   | ✅      |
| REQ-YT-005                                                          | text unchanged (it already stated the target)                                                  | AC-3                                                               | ✅      |
| Architecture „Ami ma megvan”, „A callable”, „Adatmodell”, „Az írás” | updated before the code (`b46aa70d`)                                                           | matches `youtube-lookup.ts`, `youtube-track-writer.ts`, the script | ✅      |
| Architecture: admin statistics line                                 | added (`b46aa70d`)                                                                             | AC-6                                                               | ✅      |
| Architecture „A visszatöltés”                                       | release-bound tracks stay; the write is one transaction per chunk with a re-check (`cdf8b178`) | matches `youtubeMusicMoves` and the script                         | ✅      |
| Screens captured again                                              | the songs dialog does not change visually; the admin dashboard has a new row but no UX doc     | checked by hand by the maintainer on dev, not captured             | ⚠️      |

- Deviation lines naming #145: none left (`grep -rn "#145" docs/felhasznaloi`).
- Undocumented behaviour: none. The resolve hook and the script are in the architecture doc.

## Regressions

| Test                                                                                                                 | Baseline (`issue-sync.md`) | Now                           |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------- |
| `npx jest -c apps/functions/jest.config.ts youtube spotify-match catalog` (+ `request-schema`)                       | 9 suites, 209/209 ✅       | 10 suites, 227/227 ✅         |
| `npx jest -c libs/domain/music/album/jest.config.ts`                                                                 | 146/146 ✅                 | 146/146 ✅                    |
| `npx jest -c libs/domain/music/artist/jest.config.ts`                                                                | 103/103 ✅                 | 103/103 ✅                    |
| `npx jest -c apps/music-collection/jest.config.ts player artist.mapper track-page` (+ `track-stats admin-dashboard`) | 15 suites, 130/130 ✅      | 17 suites, 143/143 ✅         |
| `npx jest -c libs/api/jest.config.ts`                                                                                | —                          | 147/147 ✅                    |
| `npx jest -c apps/functions/jest.config.ts` (full)                                                                   | —                          | 956/956 ✅                    |
| `npx nx run-many -t test --exclude=firestore-rules,functions`                                                        | —                          | 35 projects ✅                |
| `npx tsc -p apps/functions/tsconfig.app.json --noEmit`                                                               | —                          | ✅                            |
| `npx nx lint domain-album`                                                                                           | —                          | 0 errors (7 old warnings)     |
| `npx nx build music-collection` + `npm run verify:csp`                                                               | —                          | ✅ (old SCSS budget warnings) |

No regression. Since the first run only `apps/functions/src/youtube-match*`, `tools/sync/` and docs changed, so the
client suites, the lint, the build and `verify:csp` were not run again; their first-run results stand. `npx tsc -p apps/music-collection/tsconfig.spec.json` reports 42 errors, all on lines this branch did not
change (for example `collectionGrowth` in `admin-dashboard.mapper.spec.ts:16,20,34`). They are pre-existing, and jest
does not see them.

## Constitution

| Principle                     | Result | Note                                                                                                                                              |
| ----------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Approved ACs               | ✅     | approved 2026-12-30 (`issue-sync.md`); the wording is unchanged                                                                                   |
| II. Root cause                | ✅     | one field with two meanings is split, and the old values are moved; the readers are not patched                                                   |
| III. A test proves the change | ✅     | every AC has a passing test; AC-5 also has the recorded dev runs                                                                                  |
| IV. Ticket                    | ✅     | all 26 commits end with `(#145)`                                                                                                                  |
| V–VII. Layers, chain, store   | ✅     | `libs/api` → album data (pass-through) → `AlbumYoutubeService`; stats effect → mapper                                                             |
| VIII. Deploy only on go-ahead | ✅     | functions, hosting, the dry run, `--confirm` and the bundle rebuild each ran after a separate go-ahead                                            |
| XII. Checks pass              | ✅     | see Regressions                                                                                                                                   |
| XIII. Functions own project   | ✅     | no `libs/` import in `apps/functions`; the type mirror was edited by hand                                                                         |
| XIV, XV. Rules, CSP           | ✅     | no rules change; `verify:csp` green                                                                                                               |
| XVII. Writes via wrappers     | ✅     | `album-apply` keeps its transaction; the script writes `stamp`ed updates in one transaction per chunk and one `touchCatalog` (`catalog-sync.mjs`) |
| XIX. Dev verification         | ✅     | the key came from Secret Manager inside the command and was never shown; 2 YouTube units; reads counted                                           |

### Functions and their tests

| Function                                                 | Test                                                            | Result      |
| -------------------------------------------------------- | --------------------------------------------------------------- | ----------- |
| `parseYoutubeLookupRequest` (`album-apply` pairs)        | `youtube-lookup.spec.ts` (AC-4)                                 | ✅          |
| `applyYoutubeTrackIds`, `videosOfTopicAlbum`             | `youtube-lookup.spec.ts` (AC-1, Topic source)                   | ✅          |
| `youtubeTrackRecordOf` (new)                             | `youtube-lookup.spec.ts` (AC-2)                                 | ✅          |
| `writeYoutubeTrackIds`                                   | `youtube-track-writer.spec.ts` (AC-1)                           | ✅          |
| `pairSongs` (via `pairYoutubeSongs`, `pairTopicSongs`)   | `youtube-match.spec.ts` (AC-4)                                  | ✅          |
| `youtubeMusicMoves` (new)                                | `youtube-match.spec.ts` (AC-5)                                  | ✅          |
| `stillMovable` (new, `youtube-music-recheck.mjs`)        | `node --input-type=module -e` assert, 8 cases                   | ✅ (manual) |
| TRACK request schema                                     | `request-schema.spec.ts` (AC-2)                                 | ✅          |
| `AlbumYoutubeService.confirmYoutubeSongs`                | `album-youtube.service.spec.ts` (AC-4)                          | ✅          |
| `TrackPageStore.save`                                    | `track-page.store.spec.ts` (AC-3)                               | ✅          |
| `toStats` (through `TrackStatsEffect.load$`)             | `track-stats.effect.spec.ts` (AC-6)                             | ✅          |
| `trackCompleteness`                                      | `admin-dashboard.mapper.spec.ts` (AC-6)                         | ✅          |
| `functions-source.mjs` resolve hook, the backfill script | manual: the T012 proof command, the dev dry run and `--confirm` | ✅ (manual) |

## Code review

First run (`/code-review medium` on `dev...HEAD` @ cecc9c44), four findings, all closed by the convergence:

1. Names without Latin letters normalized to `''` and matched. **Fixed** (T023, `c5b066d0`): an empty normalized album
   or artist is `other-album` / `other-artist`; test „az üresre normalizálódó név nem egyezés …” ✅.
2. The rule ignores `embeddable` and the channel. **Decided** on 2026-12-30: description only (T026, `research.md` R2).
3. Release-bound tracks were not skipped. **Decided and fixed** (T025, `cdf8b178`): they stay as `release-track`, and
   their video is not read; test „a kiadáshoz kötött szám marad …” ✅.
4. The writes did not re-check the document. **Fixed** (T024, `cdf8b178`): one transaction per chunk; a track is moved
   only if it still has the same public video and no YouTube Music id, otherwise it is printed as `changed since`.

Second run (`/code-review medium` on `e974e184..HEAD`), one finding:

5. **The re-check does not look at `releaseUid` and `albumUid` again** (`tools/sync/youtube-music-recheck.mjs:20`).
   The decision used both, but `stillMovable` compares only the two video fields. A track bound to a release, or moved
   to another album, between the bundle read and `--confirm` would still be moved, against the 2026-12-30 decision.
   Fix: `stillMovable` also requires an empty `releaseUid` and the decision's `albumUid` (the move carries it, or the
   script looks it up from `inputs`), with the two cases added to the assert. **Fixed** (T027, `f3cf97ca`): the
   re-check also requires an empty `releaseUid` and the decision's `albumUid`; the assert has 8 cases ✅.

Third run (`/code-review medium` on `34e56236..HEAD`), one finding:

6. **The re-check does not re-read the album** (`tools/sync/youtube-music-recheck.mjs:29`). The decision compared the
   description with the album's name and artist from the bundle; the write checks only that the track still points at
   the same album uid. If the album is renamed or its artist changed between the run and the write, the move is still
   written. Judged not blocking: a rename or an artist fix does not make the video another album's track, and the
   bundle-reader already reads the delta after the bundle, so the names are current at the start of the run. If
   accepted, the contract should say in one sentence that only the track document is re-checked. ⚠️ **accepted** on
   2026-12-30; the sentence is in `contracts/backfill-youtube-music-ids.md`.

## Open items

1. Review finding 6: accepted (2026-12-30), the scope is written in the contract.
2. Screens: not captured; accepted. The maintainer checked the songs dialog, the track page and the admin dashboard on
   dev.
3. The genre bundles were not rebuilt. Clients get the 10 moved tracks as changes after the bundle, so this is not
   needed now.
4. As decided: the 10 moved tracks do not play from YouTube until #139.
5. No unticked task; the issue has not changed since the spec.

## PR summary

**feat(youtube): a szám YouTube Music-azonosítója külön mezőben (#145)**

A szám eddig egy YouTube-mezőt ismert (`youtubeVideoId`), és ebbe a párosítás YouTube Music-számot, a számlap
nyilvános videót írt. A Q-YT-010 szerint a kettő külön mező:

- a szám megkapta a `youtubeMusicVideoId`-t; a régi számokon `null`;
- az `album-apply` és a párosítás csak ezt olvassa és írja; a kérés pármezője átnevezve;
- a számlap továbbra is a nyilvános videót tölti;
- a `tools/sync/backfill-youtube-music-ids.mjs` áthelyezi a régi értékeket, ha a videó leírásának albumsora a szám
  saját albumát és előadóját nevezi meg (ADR-007); a kiadáshoz kötött szám marad, és az írás tranzakcióban
  újraellenőrzi a számot (videó, kiadás, album); devben 10 szám került át;
- az admin statisztika külön sorban mutatja a YouTube Music-azonosítót.

| AC   | Eredmény | Bizonyíték                                                |
| ---- | -------- | --------------------------------------------------------- |
| AC-1 | ✅       | író- és lookup-tesztek; deploy devben                     |
| AC-2 | ✅       | séma- és rekordteszt; a track bundle-ben ott az új mező   |
| AC-3 | ✅       | számlap-teszt; kézi próba devben                          |
| AC-4 | ✅       | szerver- és klienstesztek; kézi próba devben              |
| AC-5 | ✅       | döntéstesztek; dry run, `--confirm`, újabb dry run devben |
| AC-6 | ✅       | statisztika-tesztek; kézi próba devben                    |

Devben kint van: a `youtubeLookup` function, a hosting, a visszatöltés és a track bundle (2026-12-30). A lejátszó a
#139-ig nem olvassa az új mezőt.

Closes #145
