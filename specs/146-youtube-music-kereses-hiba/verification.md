# Verification: A YouTube Music-keresés nem találja meg az albumot — issue #146 — 146-youtube-music-kereses-hiba @ 2184c382 — 2026-12-30

**Result**: GAPS (4 ✅ · 4 ⚠️ · 0 ❌)

Every acceptance criterion is met. The gaps are on the docs-first side: two album-form states the code shows are not in
the UX table, the changed screens are captured only in part, and two review findings are left for the maintainer to
decide.

## Acceptance criteria

| AC   | Criterion                                                                    | Verdict | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---- | ---------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | A gyökérok le van írva a ticketben, mérési adattal                           | ✅      | Issue comment [#issuecomment-8219927981](https://github.com/zs-soft-2/music-collection/issues/146#issuecomment-8219927981): `type=playlist` never returns `OLAK5uy_`, with the measured table; `research.md` R1 (probes A–F2); fixture `apps/functions/src/youtube-topic.fixture.ts` holds the measured answers                                                                                                                                                   |
| AC-2 | A Xentrix – Allied with the Enemy albumra a gomb biztos találatot vagy jelöltet ad | ✅      | `youtube-lookup.spec.ts:413` „a mért válaszra egyértelmű találat, 201 egységből” ✅; `youtube-match.spec.ts:319` ✅; `youtube-client.spec.ts` „a Topic-útvonal (#146)” ✅ (`-t "AC-2\|#146"`: 50/50). Code: `youtube-lookup.ts:545` (`matchYoutubeAlbumRequest`), `youtube-match.ts:149,288,320`, `youtube-client.ts:312,338,364`, `spotify-match.ts:400`, `album-youtube.service.ts:211,475`. Manual on dev after deploy: the songs dialog with 10 of 11 tracks paired, field untouched — `verification/ac2-xentrix-szamok-parositasa-dev.png` |
| AC-3 | Néhány további album találati aránya előtte és utána a ticketben szerepel     | ✅      | `verification-notes.md` „Találati arány”: 10 catalog albums, before 0 / 10, after 8 / 10 sure + 1 candidate, misses explained (Vendetta: four same-named Topic channels); posted in the issue comment above                                                                                                                                                                                                                                                       |
| AC-4 | Az új API-hívás kvóta-költsége a doksiban szerepel                          | ✅      | `docs/technikai/architektura/youtube.md:32` (callable table) and `:75` (Kvóta: 201, with a second channel or page 301–302); the call count is asserted in `youtube-lookup.spec.ts:413` (one channel search, one in-channel search, one `videos.list`) and the cap in „második oldalt csak mentett albumnál kér” ✅                                                                                                                                                 |

## Docs

| Requirement / doc                        | Change on the branch                                              | Evidence                                                                         | Verdict |
| ---------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------- |
| REQ-YT-001 (Topic route, no field fill)  | rewritten before the code (`75d7b72e`)                            | AC-2 tests + `album-youtube.service.spec.ts` „a Topic-csatorna albuma (#146)” ✅ | ✅      |
| REQ-YT-002 (candidates as album lines)   | rewritten (`75d7b72e`)                                            | `youtube-match.spec.ts` deluxe / candidate cases, `album-form.component.spec.ts` ✅ | ✅      |
| REQ-YT-009 (quota)                       | unchanged text; quota in the architecture doc                     | quota test, `quotaExceeded` at every step → `resource-exhausted` ✅              | ✅      |
| ADR-007, ADR-006 status                  | new / updated                                                     | `docs/technikai/adr/`                                                            | ✅      |
| Architecture „A callable”, „Kvóta”       | updated before and after the code (T001, T019)                    | matches `youtube-lookup.ts`                                                      | ✅      |
| UX „Album űrlap” state table             | Topic states added (`75d7b72e`)                                   | two states of the code are missing — see Open items 1                            | ⚠️      |
| Screens captured again                   | only the songs dialog (saved album, sure match) was captured       | the unsaved-album message and the Topic candidates were not captured — Open items 2 | ⚠️      |

- Deviation lines: none names #146. The `**Eltérés:** … — #145` line (pairing writes `youtubeVideoId`) stays, as
  planned: #146 writes `youtubeVideoId` until #145.
- Undocumented behaviour: the removal of the old `type=playlist` search (`searchPlaylists`, `matchYoutubeAlbum`,
  `rankYoutubeCandidates`) was not a task. It is the root-cause fix (constitution II): no code used it after the Topic
  route. The docs no longer describe it as current.

## Regressions

| Test                                                              | Baseline             | Now                    |
| ----------------------------------------------------------------- | -------------------- | ---------------------- |
| `npx jest -c apps/functions/jest.config.ts youtube spotify-match` | 5 suites, 119/119 ✅ | 5 suites, 144/144 ✅   |
| `npx jest -c apps/functions/jest.config.ts` (full)                | —                    | 941/941 ✅             |
| `npx nx run-many -t test --exclude=firestore-rules,functions`     | —                    | 35 projects ✅         |
| `npx tsc -p apps/functions/tsconfig.app.json --noEmit`            | —                    | ✅                     |
| `npx nx lint domain-album`, eslint on the four functions files    | —                    | ✅ (7 old warnings)    |
| `npx nx build music-collection` + `npm run verify:csp`            | —                    | ✅                     |

No regression. The old `searchPlaylists` / `matchYoutubeAlbum` / `rankYoutubeCandidates` tests were removed with their
code; the given-playlist tests stayed and pass.

## Constitution

| Principle                    | Result | Note                                                                                                       |
| ---------------------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| I. Approved ACs              | ✅     | approved 2026-12-30 (`issue-sync.md`), unchanged                                                           |
| II. Root cause               | ✅     | the route that could not work is replaced and removed; no manual copying                                   |
| III. A test proves the change | ✅    | the AC-2 tests run on the measured Xentrix answers (fixture), written before the code (T002–T008), green now           |
| IV. Ticket                   | ✅     | all 13 commits end with `(#146)`                                                                           |
| V–VII. Layers, chain, store  | ✅     | `libs/api` types → album state/data (pass-through) → `AlbumYoutubeService` → form; logic in the service    |
| VIII. Deploy only on go-ahead | ✅    | functions and hosting deployed to dev on 2026-12-30 with the maintainer's go-ahead; measurement approved   |
| XII. Checks pass             | ✅     | see Regressions                                                                                            |
| XIII. Functions own project  | ✅     | no `libs/` import in `apps/functions`; the types are mirrored                                              |
| XIV, XV. Rules, CSP          | ✅     | no rules change, no new origin (`verify:csp` green)                                                        |
| XVII. Writes via wrappers    | ✅     | `album-apply` keeps `writeYoutubeTrackIds` (transaction, stamp, touchCatalog)                               |
| XIX. Dev verification        | ✅     | read-only measurement, key piped from Secret Manager, never shown; units counted (~4,200 on 2026-12-30)     |

### Functions and their tests

| Function                                                     | Test                                                                                   | Result |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ------ |
| `matchTracks` (`positional`)                                 | `spotify-match.spec.ts` „sorrend nélkül (#146)”                                         | ✅     |
| `topicChannels`, `searchTopicTracks`, `trackDetails`         | `youtube-client.spec.ts` „a Topic-útvonal (#146)”                                       | ✅     |
| `albumOfDescription`, `topicTracksOf`, `groupTopicAlbums`    | `youtube-match.spec.ts` „a Topic-album (#146)”                                          | ✅     |
| `matchTopicAlbum`, `rankTopicAlbums`, `youtubeMusicTrackUrl` | `youtube-match.spec.ts` (match, candidates, ≤ 5 sorted, candidate URL)                  | ✅     |
| `pairTopicSongs`, `pairYoutubeSongs` (shared `pairSongs`)    | `youtube-match.spec.ts` „pairTopicSongs”, „pairYoutubeSongs (AC-3)”                     | ✅     |
| `parseYoutubeLookupRequest` / `albumSource`                  | `youtube-lookup.spec.ts` „a forrás értelmezése”, `parseYoutubeLookupRequest`            | ✅     |
| `matchYoutubeAlbumRequest`, `readTopicPage`                  | `youtube-lookup.spec.ts` „a Topic-útvonal (#146, AC-2, AC-4)”                           | ✅     |
| `applyYoutubeTrackIds`, `videosOfTopicAlbum`, `playableOfPlaylist` | „album-apply Topic-forrással”, „handleYoutubeLookup, album-apply (AC-3)”          | ✅     |
| `AlbumYoutubeService`: `findOnYoutubeMusic`, `chooseYoutubeCandidate`, `candidateKey`, `confirmYoutubeSongs`, `showTopicMatch` | `album-youtube.service.spec.ts` „a Topic-csatorna albuma (#146, AC-2)” | ✅ |
| `album-form.component.html` candidate row                    | `album-form.component.spec.ts` „lists the near matches and takes the chosen one”       | ✅     |

## Code review

`/code-review medium` on `git diff dev...HEAD`. Three findings, each checked against the code:

1. **The second page is read only after a sure match** (`youtube-lookup.ts:624`). The plan says „the best group”, the
   code checks `match.album`, which is set only on `matched`. Effect is small: with the title and artist equal, the
   score is ≥ 0.88 even when the track-count term is 0, so a split album still matches on page one. It matters only
   for an album that is already `unsure` for another reason (an edition word), where the candidate then shows fewer
   tracks. ⚠️ not blocking.
2. **The budget skips the second channel after a second page** (`youtube-lookup.ts:615`). Not a real failure: the
   second page is read only after a sure match on the first channel, and that match is returned, so the second
   channel is not needed. No change.
3. **A chosen Topic candidate is re-read from one page, with the album line as the query** (`youtube-lookup.ts:571`).
   Possible: a generic title on a large channel could give fewer tracks, or `not-found`, on the re-read. Not seen in
   the 10-album measurement. ⚠️ not blocking.

## Open items

1. **UX table gaps** (`docs/ux/web/youtube.md`, „Album űrlap”) — fixed after the verification, in the „hiba”,
   „mentett album, nincs saját szám” and „közelítő találat” rows; the maintainer accepted items 2 and 3:
   - a sure Topic match on a saved album whose songs could not be read shows „A YouTube-keresés nem sikerült. Próbáld
     újra.” (`album-youtube.service.ts:475`); the table has this row only for a filled list;
   - the row „mentett album, nincs saját szám” says „(a lista ettől még kitöltődik)”, which is not true for a Topic
     match (nothing is filled);
   - choosing a Topic candidate on an unsaved album shows the save-first message; the table does not say so.
2. **Screens captured again**: only the songs dialog was captured (from the maintainer's dev screenshot). The
   save-first message and the Topic candidates list were not captured: the album form needs an admin login on dev,
   which this session cannot do.
3. **Review findings 1 and 3**: the maintainer decides whether they belong here or in a follow-up.
4. **Follow-ups seen during the work** (not part of #146): unpaired songs whose album version is missing from the
   first page (Xentrix „Nil by Mouth”), and same-named Topic channels beyond the first two (Vendetta). A targeted
   search per unpaired song or per extra channel would cost 100 units each.
5. No unticked task; the issue has no change newer than the spec except the root-cause comment of this work.

## PR summary

**fix(youtube): az album YouTube Musicja a Topic-csatornából (#146)**

A „Keresés a YouTube Musicban” gomb soha nem talált albumot, mert a YouTube `search.list` `type=playlist` keresése
YouTube Music-albumlistát (`OLAK5uy_`) nem ad vissza (mérve). A javítás (ADR-007) az előadó Topic-csatornájából rakja
össze az albumot: csatornakeresés, keresés a csatornán belül, a videók leírásának album sora, cím szerinti párosítás
(`matchTracks` `positional: false`). Az `album-apply` a csatornát és az album sorát ellenőrzi. A kliens Topic-találatnál
a mezőhöz nem nyúl: mentett albumnál a számok összevetése nyílik meg, mentetlennél menteni kér. A régi listakeresés
kikerült; a bemásolt `OLAK5uy_` lista útja marad. Egy keresés 201 egység, legfeljebb 301–302.

| AC   | Eredmény | Bizonyíték                                                                  |
| ---- | -------- | --------------------------------------------------------------------------- |
| AC-1 | ✅       | gyökérok a ticketben, mérési táblával                                       |
| AC-2 | ✅       | a mért Xentrix-válaszra épülő tesztek; kézi próba devben (10 / 11 szám)    |
| AC-3 | ✅       | 10 album: előtte 0 / 10, utána 8 / 10 biztos + 1 jelölt                     |
| AC-4 | ✅       | a kvóta a műszaki doksiban, a hívásszám tesztelve                           |

Deploy: a `youtubeLookup` function és a hosting devben kint van (2026-12-30).

Closes #146
