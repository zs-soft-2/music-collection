---
description: 'Task list for #145: the track YouTube Music id in a field of its own'
---

# Tasks: The track's YouTube Music id in a field of its own

**Input**: Design documents from `/specs/145-youtube-music-azonosito-kulon-mezo/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/youtube-lookup-album-apply.md,
contracts/backfill-youtube-music-ids.md, quickstart.md

**Tests**: requested. The constitution (III) asks for a test per changed function, and `spec.md` names the test files
of every AC. Tests come first and must fail for the right reason before the code is written.

**Organization**:

- The docs come first (docs-first).
- The track model's new field is foundational.
- US1 is the split on the server and in the album form. US2 pins the track page's behaviour. US3 is the backfill. US4
  is the admin statistics.
- The deploy and the dev runs come last, each on the maintainer's go-ahead.

## Format: `[ID] [P?] [Story] [Model] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task).
- **[Story]**: US1–US4, from spec.md.
- **[Model]**: `[opus]` or `[sonnet]`, the model that implements the task in `/speckit-implement`. `[sonnet]` tasks are
  delegated to a subagent and are self-contained.
- Paths are relative to the repository root.
- **Hard rules**:
    - no `firebase deploy`, `npm run deploy:*`, `tofu apply`, or `tools/` script with `--confirm` without the
      maintainer's go-ahead (constitution VIII);
    - the YouTube API key value never appears in output, files or commits. It is set inside the command:
      `YOUTUBE_API_KEY="$(gcloud secrets versions access latest --secret=YOUTUBE_API_KEY --project music-collection-16676)" node …`;
    - commits end with `(#145)` and the attribution trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
    - never `git add -A`: stage the task's files by name.
- The functions are their own npm project:
    - run their tests with `npx jest -c apps/functions/jest.config.ts <pattern>`;
    - type-check them with `npx tsc -p apps/functions/tsconfig.app.json --noEmit`;
    - they never import `libs/` (XIII), so the `libs/api` type mirror is edited by hand.
- In the web build, type-only imports use `import type`.
- `apps/functions/src/spotify-match.ts` stays import-free.
- Beware the grep trap: `youtubeVideoIds` (plural) is the album and artist field and is NOT part of this change. Use
  `grep -w youtubeVideoId`.

---

## Phase 0: Docs first

- [x] T001 [opus] [AC-1] [AC-4] [AC-5] [AC-6] Bring `docs/technikai/architektura/youtube.md` to the target state of
      plan.md before any code. Sections to change:
    - „Ami ma megvan”, line 12: the track has two fields, `youtubeVideoId` (public video, everyone) and
      `youtubeMusicVideoId` (YouTube Music, subscribers).
    - „Adatmodell”, the bullet „A szám két mezője (Q-YT-010)”:
        - the backfill is `tools/sync/backfill-youtube-music-ids.mjs`;
        - it moves a value when the video's description has a YouTube Music album line naming the track's own album
          and artist (ADR-007), not „ha az album listájában szerepel”;
        - it empties `youtubeVideoId`; dry run first, then `--confirm`;
        - it loads the functions' YouTube code through `tools/sync/functions-source.mjs` (research R1).
    - „A callable”, the `album-apply` row of the table (line ~33): the pair is `{ trackUid, youtubeMusicVideoId }`.
    - „Az írás”: the server accepts a pair only when the track is the album's own, has no `releaseUid`, has no
      `youtubeMusicVideoId` yet, and the id is in the source. The source is the playlist's playable items, or, for a
      Topic source, the channel's videos with this album line (#146). `youtubeVideoId` is never read or written on this
      path.
    - Add one line on the admin statistics: the track row counts the public video and the YouTube Music id separately
      (AC-6).

    Keep the Hungarian style of the file, and wrap at 120 columns (`npx prettier --check`). Done when
    `grep -n "listájában szerepelnek\|ma ide ír a párosítás" docs/technikai/architektura/youtube.md` prints nothing.
    Commit `docs(youtube): a szám két mezője, a visszatöltő szabálya az albumsor (#145)`.

---

## Phase 1: Foundational

- [x] T002 [sonnet] [AC-2] In `libs/api/src/lib/domain/music/track/track.ts`:
    - next to `youtubeVideoId?: string | null` (line ~47), add
      `youtubeMusicVideoId?: string | null` with the doc comment
      `/** YouTube Music id of the track (an art track of the album), written by the album form's pairing; for subscribers only (#145). */`;
    - change the comment of `youtubeVideoId` to `/** Public YouTube video of the track, set on the track page; for everyone. */`.

    Nothing else changes in that file. Done when `npx tsc -p libs/api/tsconfig.lib.json --noEmit` passes and `git diff --stat` shows only this file.

---

## Phase 2: User Story 1 — the pairing fills the YouTube Music id (P1) 🎯 MVP

**Goal**: `album-apply` and the pairing read and write only `youtubeMusicVideoId`; the album form sends the pair under
that name.

**Independent test**: the functions and album-lib suites below. On dev (after the deploy), pair an album and see that
the public videos are unchanged.

- [x] T003 [opus] [US1] [AC-1] [AC-2] [AC-4] Tests first in `apps/functions/src`. They must fail before T004, and the
      failure reason is checked:
    - `request-schema.spec.ts`: the TRACK schema accepts `youtubeMusicVideoId` as a string and rejects one longer than
      60 characters (data-model: „`maxLength: 60` in the request schema, like `youtubeVideoId`”).
    - `youtube-lookup.spec.ts`:
        - `parseYoutubeLookupRequest` `album-apply`: a pair `{ trackUid, youtubeMusicVideoId }` passes; a pair with only
          the old `youtubeVideoId` is `InvalidYoutubeRequest` („Minden párnak kell videóazonosító.”).
        - `handleYoutubeLookup` `album-apply`, playlist and Topic source:
            - a track with a filled `youtubeMusicVideoId` is skipped;
            - a track with only a filled `youtubeVideoId` is written;
            - the writer receives `youtubeMusicVideoId`.
        - The new `youtubeTrackRecordOf(id, data)`:
            - an absent `youtubeMusicVideoId` gives `null`;
            - a blank one gives `null`;
            - the record has no `youtubeVideoId` key.
    - `youtube-track-writer.spec.ts`:
        - writes `stamp({ youtubeMusicVideoId })`;
        - skips a document whose `youtubeMusicVideoId` is filled;
        - does not skip one with only `youtubeVideoId`;
        - never writes `youtubeVideoId`.
    - `youtube-match.spec.ts`: in `pairYoutubeSongs` and `pairTopicSongs`, `existingId` is the track's
      `youtubeMusicVideoId`, and `selectable` is false when it is filled.

    Name the new tests with `(AC-1)`, `(AC-2)` or `(AC-4)`, as in the existing suites. Run
    `npx jest -c apps/functions/jest.config.ts youtube request-schema` and record which tests fail and why.

- [x] T004 [opus] [US1] [AC-1] [AC-2] [AC-4] Implement on the server, following plan.md „Design notes / The split on
      the server” and `contracts/youtube-lookup-album-apply.md`:
    - `request-schema.ts`: TRACK `youtubeMusicVideoId: { kind: 'string', maxLength: 60 }`.
    - `youtube-lookup.ts`:
        - `YoutubeSongWrite.youtubeMusicVideoId` replaces `youtubeVideoId`;
        - `YoutubeTrackRecord.youtubeMusicVideoId` replaces `youtubeVideoId`;
        - the parse reads `record['youtubeMusicVideoId']` with `VIDEO_ID`;
        - `applyYoutubeTrackIds` checks `!track.youtubeMusicVideoId` and `inSource.has(pair.youtubeMusicVideoId)`;
        - `videosOfTopicAlbum` collects the new field;
        - add the exported pure `youtubeTrackRecordOf(id: string, data: Record<string, unknown>): YoutubeTrackRecord`,
          moved from `youtube.functions.ts:31-52`.
    - `youtube.functions.ts`: `tracksOfAlbum` maps with `youtubeTrackRecordOf`.
    - `youtube-match.ts` `pairSongs`: `existingId`, `selectable` and the `matchTracks` `spotifyTrackId` input use
      `track.youtubeMusicVideoId`.
    - `youtube-track-writer.ts`: reads and writes `youtubeMusicVideoId`, and its header comment says so.
    - Update the existing specs and fixtures that build pairs or records with the old name (`grep -w youtubeVideoId
apps/functions/src`). After this, the only remaining hits are the TRACK schema line and comments that name the
      public video.

    Done when `npx jest -c apps/functions/jest.config.ts` and `npx tsc -p apps/functions/tsconfig.app.json --noEmit` are
    green.

- [x] T005 [opus] [US1] Commit T003–T004 by name (`apps/functions/src/request-schema.ts`, `youtube-lookup.ts`,
      `youtube.functions.ts`, `youtube-match.ts`, `youtube-track-writer.ts` and their changed `*.spec.ts` /
      `*.fixture.ts`): `feat(youtube): a párosítás a youtubeMusicVideoId mezőt írja (#145)`.
- [x] T006 [opus] [US1] [AC-4] Tests first in the album lib. They must fail before T007:
    - `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.spec.ts`: `confirmYoutubeSongs`
      sends `pairs: [{ trackUid, youtubeMusicVideoId }]` for the ticked selectable rows, for both a playlist and a Topic
      source (`(AC-4)` in the test names).
    - `libs/domain/music/album/src/lib/data/service/album-data.service.impl.spec.ts`: the `applyYoutubeTrackIds$`
      fixture uses `youtubeMusicVideoId`; the existing "re-reads the written tracks" test stays green.

    Run `npx jest -c libs/domain/music/album/jest.config.ts youtube album-data`.

- [x] T007 [opus] [US1] [AC-4] Implement the client:
    - `libs/api/src/lib/domain/music/external/youtube-lookup.ts`: `YoutubeSongWrite.youtubeMusicVideoId` replaces
      `youtubeVideoId`; the doc comment of `existingId` says „the track's YouTube Music id”.
    - `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.ts` `confirmYoutubeSongs` (line
      ~304-314): builds `{ trackUid, youtubeMusicVideoId: song.video?.id ?? '' }` and filters on it.
    - Fix every other compile error the rename shows (`grep -rnw youtubeVideoId libs/domain/music/album libs/api`).

    Done when `npx jest -c libs/domain/music/album/jest.config.ts`, `npx jest -c libs/api/jest.config.ts` and
    `npx nx lint domain-album` are green. Commit the T002, T006 and T007 files by name:
    `feat(album): a számpárosítás a youtubeMusicVideoId néven küld (#145)`.

**Checkpoint**: US1 complete; the album form and the callable agree on the new name.

---

## Phase 3: User Story 2 — the track page still sets the public video (P1)

**Goal**: prove that the track page's search and save touch only `youtubeVideoId`.

**Independent test**: `npx jest -c apps/music-collection/jest.config.ts track-page`.

- [x] T008 [P] [US2] [sonnet] [AC-3] In `apps/music-collection/src/app/page/track/track-page.store.spec.ts`, add one
      test named `a mentés csak a nyilvános videót viszi, a YouTube Music-azonosítóhoz nem nyúl (AC-3)`. It follows the
      existing save tests in that file (find them with `grep -n "save(" …spec.ts`). It is a pin test: `store.save`
      passes the payload through as it is, so it does not have to fail first:
    - call `store.save({ spotifyTrackId: null, youtubeVideoId: 'aaaaaaaaaaa', writers: [], lyrics: { text: '', synced: '' } })`,
      or the shape the existing tests use;
    - assert that the payload the store hands to its effect or repository contains `youtubeVideoId: 'aaaaaaaaaaa'` and
      has no `youtubeMusicVideoId` key.

    Also add `(AC-3)` to the names of the two existing `chooseYoutubeVideo` "already filled" tests (lines ~172-194),
    without changing their bodies. Do not change `track-page.store.ts` or `track-page.component.ts`. Done when
    `npx jest -c apps/music-collection/jest.config.ts track-page` is green. Do not commit (T009 does).

- [x] T009 [US2] [opus] Review T008's diff, run its proof command, commit `track-page.store.spec.ts`:
      `test(track): a számlap mentése csak a nyilvános videót írja (#145)`.

---

## Phase 4: User Story 3 — the backfill moves the values written since #138 (P2)

**Goal**: `tools/sync/backfill-youtube-music-ids.mjs` per `contracts/backfill-youtube-music-ids.md` and research R1, R2,
R7.

**Independent test**: the `youtubeMusicMoves` tests, and the dev dry run (T019).

- [x] T010 [opus] [US3] [AC-5] Tests first in `apps/functions/src/youtube-match.spec.ts`,
      `describe('youtubeMusicMoves (#145, AC-5)')`. One case per decision of research R2:
    - `move` / `music-track`: a Topic description whose album line is the album name and whose credits name the album's
      artist; also with different case and punctuation, compared with `normalizeTitle`.
    - The `stay` reasons:
        - `music-id-filled`;
        - `video-unreadable` (the id is missing from `details`);
        - `not-a-music-track` (a clip description without `Provided to YouTube by`);
        - `other-album` (a single's album line);
        - `other-artist`;
        - `album-unknown`.
    - A track without `youtubeVideoId` is not an input.

    Use the measured Xentrix description of `youtube-topic.fixture.ts` for the `move` case. Signatures are in
    `data-model.md` „Backfill decision”. Must fail before T011.

- [x] T011 [opus] [US3] [AC-5] Implement `youtubeMusicMoves(tracks, albums, details)` in
      `apps/functions/src/youtube-match.ts`, using the existing `albumOfDescription` and `normalizeTitle` (already
      imported from `./spotify-match`). Export the input and output types named in data-model.md. Done when
      `npx jest -c apps/functions/jest.config.ts youtube-match` and the functions `tsc` are green. Commit:
      `feat(youtube): a visszatöltés döntése az albumsorból (#145)`.
- [x] T012 [opus] [US3] [AC-5] Create `tools/sync/functions-source.mjs` (research R1, plan „Resolve hook”):
    - It registers a sync `resolve` hook with `registerHooks` from `node:module`. When a relative specifier without an
      extension fails with `ERR_MODULE_NOT_FOUND` from a `.ts` parent, the hook retries it with `.ts`.
    - It exports `loadFunctionsSource(file)`, which imports `apps/functions/src/<file>`.
    - On `ERR_UNKNOWN_FILE_EXTENSION`, or when `registerHooks` is missing, it prints the "needs Node 22.18 or newer" line
      of `backfill-spotify-ids.mjs:104-122`, and exits 1.

    Prove it with
    `node --input-type=module -e "const {loadFunctionsSource}=await import('./tools/sync/functions-source.mjs'); const m=await loadFunctionsSource('youtube-match.ts'); const c=await loadFunctionsSource('youtube-client.ts'); console.log(typeof m.youtubeMusicMoves, typeof c.createYoutubeClient)"`,
    which must print `function function`.

- [x] T013 [opus] [US3] [AC-5] Create `tools/sync/backfill-youtube-music-ids.mjs` from the structure of
      `tools/sync/backfill-spotify-ids.mjs`. Copy its parts:
    - the header comment with usage;
    - `parseArgs` with `--env` / `--artist` / `--album` / `--report` / `--read-all` / `--catch-up` / `--confirm`;
    - `readEnvironment`;
    - the one `sync/catalog` read;
    - `readFeatureDocuments` for `track` and `album`;
    - batches of 400 with `stamp`;
    - one `touchCatalog(db, ['track'])`;
    - the `DRY RUN — add --confirm to write` ending.

    What it adds:
    - It requires `YOUTUBE_API_KEY` from the environment and never prints it.
    - It collects the tracks with a non-empty `youtubeVideoId`, narrowed by `--artist` / `--album` on the album's
      `artist.name` / `name`.
    - It calls `createYoutubeClient({ apiKey, fetch }).trackDetails(ids)` (50 per call).
    - It runs `youtubeMusicMoves` and prints per album the track name, the id, the decision and the reason, then the
      totals per reason and the calls and units used. `--report` writes the same as JSON.
    - With `--confirm`, it writes `stamp({ youtubeMusicVideoId: id, youtubeVideoId: null })` for each `move`. All reads
      and YouTube calls finish before the first write.
    - A YouTube error (for example `quotaExceeded`) stops the run before any write, with the reason and without the key
      or the URL.

    Done when `node tools/sync/backfill-youtube-music-ids.mjs --help` prints the usage and, with no `YOUTUBE_API_KEY`
    set, the script stops with its one-line message before reading Firestore. Do not run it against dev here (T019).
    Commit T012–T013: `feat(tools): a YouTube Music-azonosítók visszatöltő scriptje (#145)`.

---

## Phase 5: User Story 4 — the admin statistics count the two fields apart (P3)

**Goal**: a fourth check row, „YouTube Music-azonosító”, under the tracks (research R5).

**Independent test**: `npx jest -c apps/music-collection/jest.config.ts track-stats admin-dashboard`.

- [x] T014 [P] [US4] [opus] [AC-6] Tests first:
    - New `apps/music-collection/src/app/data/track-stats/track-stats.effect.spec.ts`:
        - `toStats` counts `withYoutube` from `youtubeVideoId` and `withYoutubeMusic` from `youtubeMusicVideoId`,
          separately;
        - a track with both counts in both;
        - an empty string counts in neither.
          Export `toStats` for the test if it is not exported, or test through `TrackStatsEffect.load$` with a stubbed
          repository, whichever matches the file's neighbours.
    - `apps/music-collection/src/app/page/admin/dashboard/admin-dashboard.mapper.spec.ts`: `trackCompleteness` has the
      check `admin.field.youtubeMusicId`, with `missing = total - withYoutubeMusic`, after `admin.field.youtubeVideo`;
      update the fixture at line ~58 with `withYoutubeMusic`.

    `(AC-6)` goes in the test names. Must fail before T015.

- [x] T015 [US4] [opus] [AC-6] Implement:
    - `track-stats.effect.ts`: `TrackStats.withYoutubeMusic: number`, `toStats` counts `!!track.youtubeMusicVideoId`.
    - `admin-dashboard.mapper.ts` `trackCompleteness`: the fourth check, `admin.field.youtubeMusicId`.
    - `libs/core/i18n/assets/i18n/hu.json`, `en.json`, `de.json`: next to `"youtubeVideo"` (line ~3348), add
      `"youtubeMusicId"`: „YouTube Music-azonosító” / „YouTube Music id” / „YouTube-Music-ID”.

    Done when `npx jest -c apps/music-collection/jest.config.ts track-stats admin-dashboard` and
    `npx jest -c libs/core/i18n/jest.config.ts` (if it has a key-parity test) are green. Commit by name:
    `feat(admin): a statisztika külön számolja a YouTube Music-azonosítót (#145)`.

---

## Phase 6: Polish and checks

- [x] T016 [sonnet] Run the full checks and collect the output:
    - `npx jest -c apps/functions/jest.config.ts`;
    - `npx tsc -p apps/functions/tsconfig.app.json --noEmit`;
    - `npx nx run-many -t test --exclude=firestore-rules,functions`;
    - `npx nx lint domain-album`;
    - `npx nx build music-collection`;
    - `npm run verify:csp` (after the build).

    Report each command with pass/fail counts and any failing test names. Do not fix anything, and do not commit.

- [x] T017 [opus] Review T016's output and fix what the change broke (pre-existing warnings stay). Then
      `grep -rnw youtubeVideoId apps/functions/src libs/domain/music/album libs/api/src/lib/domain/music/external` should
      show only the public-video uses named in `research.md` R6 and the TRACK schema. Commit fixes, if any, by name with
      `(#145)`.

---

## Phase 7: Deploy and dev verification (each step on the maintainer's go-ahead)

- [x] T018 [opus] Ask, and on go-ahead run in this order:
    1. `firebase deploy --only functions:security:youtubeLookup --project music-collection-16676` (with
       `export PATH="$HOME/.nvm/versions/node/v24.16.0/bin:$PATH"`);
    2. right after it, `npm run deploy:dev`.

    Report both results.

- [x] T019 [opus] [US3] [AC-5] On go-ahead, run the dry run of quickstart step 3, with the key set inside the command
      and the report written to the scratchpad. Report:
    - the move and stay counts per reason;
    - the Xentrix – Allied with the Enemy tracks' decisions;
    - the units used.

    Check by hand that no clip or live video is a `move`.

- [x] T020 [opus] [US3] [AC-5] On a separate go-ahead, run the same command with `--confirm`. Then:
    - run the dry run again and expect 0 to move;
    - read one moved track from dev Firestore (read only) and show its `youtubeMusicVideoId` set and its
      `youtubeVideoId` empty.
- [x] T021 [opus] [AC-2] On go-ahead, rebuild the catalog bundle (the admin Bundle page, or `tools/sync/build-bundles.mjs`
      per its usage). Confirm that a moved track in the new `track` bundle carries `youtubeMusicVideoId`: read the
      bundle with `tools/sync/bundle-reader.mjs`, read only.
- [x] T022 [opus] [AC-1] [AC-3] [AC-4] [AC-6] Ask the maintainer to check quickstart step 6 in the app on dev:
    - the songs dialog shows filled rows as not selectable;
    - the track-page search fills only the public video;
    - the admin dashboard shows the two counts.

    Then remove the `**Eltérés:** … — #145` line under REQ-YT-003 in `docs/felhasznaloi/youtube.md`. Commit:
    `docs(youtube): a REQ-YT-003 eltérése lezárva (#145)`.

---

## Dependencies & Execution Order

- T001 (docs) → everything.
- T002 → T006/T007 and T014/T015, because they use the model field.
- US1: T003 → T004 → T005; T006 → T007. The server half (T003–T005) and the client half (T006–T007) can be done in
  either order, but both must be done before T018.
- US2: T008 → T009, independent of US1 (it touches only the track page spec).
- US3: T010 → T011 → T012 → T013. T013 needs T004 (the `youtubeMusicVideoId` name) only for the written field name.
- US4: T014 → T015, after T002.
- T016 → T017 → T018 → T019 → T020 → T021 → T022.

## Parallel opportunities

- T008 [P] (track page spec) runs beside the US1 work.
- T014 [P] (stats tests) runs beside US1 and US3 once T002 is in.
- T010 can be written while T006/T007 run: they are different files and projects.

## Implementation strategy

1. **MVP = US1** (T001–T007). With US1 deployed, new pairings land in the right field.
2. US2 pins the track page (a test, no code).
3. US3 moves the old values. It is needed before #139 reads the new field.
4. US4 is the statistics.
5. Deploy and verify on dev in the T018–T022 order. Prod gets its own dry run later, outside this issue.

## Phase 8: Convergence

- [x] T023 [opus] [US3] [AC-5] Make `youtubeMusicMoves` in `apps/functions/src/youtube-match.ts` return a stay when the
  track's album name or the album artist normalizes to an empty string with `normalizeTitle` (a non-Latin or blank
  name). Today `'' === ''` lets such a track move on any description whose album line also normalizes to empty. Reuse
  the existing reasons (decided at analyze, 2026-12-30): an empty album name gives `other-album`, an empty artist gives
  `other-artist`, so no new reason and no docs change. Write the failing test first in `apps/functions/src/youtube-match.spec.ts`
  (`(#145, AC-5)`). Proof: `npx jest -c apps/functions/jest.config.ts youtube-match` and the functions tsc
  per FR-006 / AC-5 (contradicts)
- [x] T024 [opus] [US3] [AC-5] Move the `--confirm` writes of `tools/sync/backfill-youtube-music-ids.mjs` (the batch loop
  around line 307) into one transaction per chunk. Re-read each document and write only if `youtubeVideoId` still
  equals `move.videoId` and `youtubeMusicVideoId` is still empty. Count and print the tracks skipped on the re-check,
  and put them in the report. Update the contract's write section first. Keep the re-check decision in a small pure
  exported function (e.g. `stillMovable(data, move)`: true only if `data.youtubeVideoId === move.videoId` and
  `data.youtubeMusicVideoId` is empty), so it can be checked without Firestore. Proof: `node --check` on the script,
  `node tools/sync/backfill-youtube-music-ids.mjs --help`, and a `node --input-type=module -e` check that imports
  `stillMovable` and asserts the four cases (both match, video changed, music id filled, document gone); a dev run
  only on the maintainer's go-ahead
  per FR-007 / Constitution XVII (partial)
- [x] T025 [opus] [US3] [AC-5] Keep release-bound tracks (with a `releaseUid`) in place, with their own stay reason
  `release-track` (maintainer decision 2026-12-30, the same scope as album-apply). Docs first: `data-model.md`,
  `contracts/backfill-youtube-music-ids.md` and the backfill bullet in `docs/technikai/architektura/youtube.md`. Then
  add `releaseUid` to `YoutubeMusicMoveInput` and decide it in `youtubeMusicMoves` right after `music-id-filled` and
  before the video is read (so a release track needs no YouTube call), with a
  test in `youtube-match.spec.ts`. The script passes `releaseUid` from the track document
  per FR-006 / maintainer decision 2026-12-30 (partial)
- [x] T026 [sonnet] Record in `specs/145-youtube-music-azonosito-kulon-mezo/research.md` (a short note under the
  backfill-rule decision) that the rule stays description-only: no embeddable or channel check, decided by the
  maintainer on 2026-12-30, because a non-embeddable art track is still a YouTube Music track and error 150 is
  accepted. Done when the note is there and nothing else in the file changed
  per FR-006 / maintainer decision 2026-12-30 (partial)

## Phase 9: Convergence

- [ ] T027 [opus] [US3] [AC-5] Make the write-time re-check also hold the fields the decision used. In
  `tools/sync/youtube-music-recheck.mjs`, `stillMovable(data, move)` also requires an empty `data.releaseUid` and
  `data.albumUid === move.albumUid`; the script (`tools/sync/backfill-youtube-music-ids.mjs`, the transaction loop)
  passes the move with the decision's `albumUid` (from its `albumUidOf` map). A track that fails is printed as
  `changed since`, as today. Update the write bullet of `contracts/backfill-youtube-music-ids.md` and the „A
  visszatöltés” bullet of `docs/technikai/architektura/youtube.md` first. Proof: `node --check` on both files, and the
  `node --input-type=module -e` assert extended with two cases (bound to a release since, moved to another album
  since) next to the five existing ones
  per FR-006 / FR-007 / maintainer decision 2026-12-30 (partial)
