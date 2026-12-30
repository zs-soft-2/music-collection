---
description: 'Task list for #146: the YouTube Music search does not find the album'
---

# Tasks: The YouTube Music search does not find the album

**Input**: Design documents from `/specs/146-youtube-music-kereses-hiba/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/youtube-lookup-album.md, quickstart.md

**Tests**: Requested: the constitution (III) asks a test per changed function, and `spec.md` names the test files of
AC-2. Tests come first and must fail for the right reason before the code is written. The fixtures are the measured
YouTube answers (research R1, probes C, F and F2), never invented ones.

**Organization**: the shared pieces (the optional `positional` of `matchTracks`, the three new client calls, the type
mirror) are foundational. US1 builds the Topic route through every layer. US2 is the measurement and the root-cause
record.

## Format: `[ID] [P?] [Story] [Model] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1, US2, from spec.md
- **[Model]**: `[opus]` or `[sonnet]`, the model that implements the task in `/speckit-implement` (`[sonnet]` tasks are
  delegated to a subagent and are self-contained)
- Paths are relative to the repository root.
- **Hard rules**:
    - no `tofu apply`, `firebase deploy`, `npm run deploy:*`, `gcloud secrets versions add` or write to dev/prod
      Firestore without the maintainer's go-ahead (constitution VIII);
    - the YouTube API key value never appears in output, files or commits: it is piped with
      `gcloud secrets versions access latest --secret=YOUTUBE_API_KEY --project music-collection-16676 | python3 -I <script>`
      (or `| node <script>`), and the script reads it from stdin and prints neither the key nor a request URL;
    - commits end with `(#146)` and the attribution trailer; never `git add -A`, stage the task's files by name.
- The functions are their own npm project: run their tests with `npx jest -c apps/functions/jest.config.ts <pattern>`
  (the `nx test functions --testFile` form prints nothing) and type-check them with
  `npx tsc -p apps/functions/tsconfig.app.json --noEmit`. Type-only imports in the web build use `import type`.
- `apps/functions/src/spotify-match.ts` stays import-free: `tools/sync/backfill-spotify-ids.mjs` loads it without
  compiling.

---

## Phase 0: Docs first

- [x] T001 [opus] [AC-4] ADR-007 (`docs/technikai/adr/ADR-007-youtube-music-album-a-topic-csatornabol.md`), REQ-YT-001
      and REQ-YT-002 in `docs/felhasznaloi/youtube.md`, and the sections "A callable" and "Kvóta" of
      `docs/technikai/architektura/youtube.md` describe the Topic route, the title-only pairing and the cost of one
      album search (≈ 201 units, at most ≈ 301). The Q-YT-002 decision (b route rejected, `docs/felhasznaloi/youtube.md` Döntések) is updated too. Done in
      `75d7b72e` and `1196ad11`, before the plan.

---

## Phase 1: Setup (the measured fixtures)

- [x] T002 [opus] [AC-2] Record the measured answers as test fixtures. Re-run probes C, F and F2 of research R1 for
      Xentrix – Allied with the Enemy (dev key, covered by the maintainer's approval of 2026-12-30, about 201 units):
      `search type=channel q="Xentrix - Topic" maxResults=5`; `search type=video channelId=UCNyfN_GOddzaxl50rXt14Yw
q="Allied with the Enemy" maxResults=50`; `videos.list part=snippet,contentDetails,status` of every id found.
      Base the script on `/private/tmp/claude-501/s/654957220557/scratchpad/yt/probe2.py` (key from stdin, no URL in
      the output); save the raw JSON in the scratchpad, not in the repo. From it write
      `apps/functions/src/youtube-topic.fixture.ts` with three exported constants, shaped exactly as the API answers
      (`items`, `nextPageToken`, `snippet`, `contentDetails`, `status`): `xentrixTopicChannels`,
      `xentrixAlliedSearch`, `xentrixAlliedVideos`. Keep the full descriptions of the album's tracks and of at least
      two tracks of other albums (the search mixes them in), and the `&#39;` entity in a search title. Add
      `"src/**/*.fixture.ts"` to `exclude` in `apps/functions/tsconfig.app.json`, so the fixture is not deployed.
      Write the units spent to `specs/146-youtube-music-kereses-hiba/verification-notes.md` (new file, section
      "Kvóta"). Done when `grep -c "AIza" apps/functions/src/youtube-topic.fixture.ts` prints 0, the album's tracks
      are in it with their `<album>` line, and `npx tsc -p apps/functions/tsconfig.app.json --noEmit` passes.
- [x] T003 [opus] Commit T002: `git add apps/functions/src/youtube-topic.fixture.ts apps/functions/tsconfig.app.json
specs/146-youtube-music-kereses-hiba/verification-notes.md`, message
      `test(functions): a Xentrix Topic-csatorna mért válaszai fixture-ként (#146)` + trailer.

---

## Phase 2: Foundational (shared by every story)

- [x] T004 [opus] [AC-2] Tests first in `apps/functions/src/spotify-match.spec.ts`, `describe('matchTracks')`:
      `matchTracks(tracks, spotifyTracks, { positional: false })` with two lists of equal length, where one track's
      title differs and the other titles match → the differing track has no pair (the positional pass did not run);
      the same call without the third argument → that track is paired by position, as today; a tie of two equal
      titles is still broken by the nearest index. Fail first (the third argument is ignored today).
- [x] T005 [opus] [AC-2] In `apps/functions/src/spotify-match.ts` `matchTracks` (line ~357): add
      `options: { positional?: boolean } = {}`; when `options.positional === false`, return after the name pass. The
      default (`true`) keeps today's behaviour, so `spotify-album.ts`, line ~604 of the same file and
      `youtube-match.ts` need no change. Update the doc comment (Hungarian). No import added. Done when
      `npx jest -c apps/functions/jest.config.ts spotify-match youtube spotify-album` and the tsc pass.
- [x] T006 [opus] [AC-2] Tests first in `apps/functions/src/youtube-client.spec.ts`, a new
      `describe('Topic route (#146)')`, with a fake `fetch` that answers from `youtube-topic.fixture.ts`:
    - `topicChannels('Xentrix')` asks `search` with `type=channel`, `q=Xentrix - Topic`, `maxResults=5`, and returns
      `{ id, title }[]` for the results whose title, normalized with `normalizeTitle` of `spotify-match.ts`, equals the
      normalized `<artist> - Topic`: at most 2, in the API's order (both Xentrix channels of research R4);
    - `searchTopicTracks(channelId, album, pageToken?)` asks `search` with `type=video`, `channelId`, `q=<album>`,
      `maxResults=50` and `pageToken` when given, and returns `{ ids: string[]; nextPageToken: string | null }`;
    - `trackDetails(ids)` asks `videos` with `part=snippet,contentDetails,status` in batches of 50, without
      `maxResults`, and returns `{ videoId, title, description, channelId, channel, thumbnailUrl, durationMs,
embeddable }[]`; the title comes from `videos.list`, so the `&#39;` of the search snippet never reaches it;
    - a 403 `quotaExceeded` in any of them throws `YoutubeRequestError` as the existing calls do, and the key is not in
      the message. Fail first.
- [x] T007 [opus] [AC-2] Implement the three calls of T006 in `apps/functions/src/youtube-client.ts`, beside
      `searchPlaylists`, reusing `get` and `chunks`; export the `TopicChannel` and `TopicVideoDetails` types
      (data-model.md). Add them to `YoutubeSearch` in `apps/functions/src/youtube-lookup.ts`, and give the fakes of
      `youtube-lookup.spec.ts` stubs that throw `new Error('not used')`. Done when
      `npx jest -c apps/functions/jest.config.ts youtube` and the tsc pass.
- [x] T008 [P] [opus] [AC-2] Type mirror, contract `contracts/youtube-lookup-album.md`: in
      `libs/api/src/lib/domain/music/external/youtube-lookup.ts` add `YoutubeAlbumSource`
      (`{ kind: 'topic'; channelId: string; album: string } | { kind: 'playlist'; playlistId: string }`); the
      album-match request gets `source?: YoutubeAlbumSource | null` (the optional `playlistId` stays for the playlist
      route); the response gets `source: YoutubeAlbumSource | null`; `YoutubeAlbumSuggestion` gets
      `source: YoutubeAlbumSource` and its `playlistId` becomes `string | null`; the album-apply request gets
      `source?: YoutubeAlbumSource` beside the optional `playlistId`. The album state and data layers only pass these
      objects through: check that they compile unchanged. Done when `npx jest -c libs/api/jest.config.ts youtube` and
      `npx jest -c libs/domain/music/album/jest.config.ts` pass (the album service is adapted in T014).
- [x] T009 [opus] Commit T004–T007 (`ce6643d9`; T008's `libs/api` mirror goes with T016, because it breaks the album
      service's types until T014) with their files by name, message
      `feat(youtube): Topic-csatorna hívások és párosítás sorrend nélkül (#146)` + trailer.

**Checkpoint**: the client can find the Topic channel, its tracks and their details; the types carry the source.

---

## Phase 3: User Story 1 — the admin finds the album that YouTube Music has (P1) 🎯 MVP

**Goal**: on Xentrix – Allied with the Enemy the button gives a sure match (the songs dialog) or candidates, never
"nincs ilyen album".

**Independent Test**: the fixture of T002 gives `matched` with the album's tracks paired by title
(`youtube-lookup.spec.ts`); on dev the songs dialog opens (T020).

- [x] T010 [US1] [opus] [AC-2] Tests first in `apps/functions/src/youtube-match.spec.ts`, a new
      `describe('Topic album (#146)')`, from the fixture:
    - `albumOfDescription(description)`: the blocks of plan.md "Album line" (`Provided to YouTube by <label>`, blank,
      `<track> · <artist>[ · <artist>…]`, blank, `<album>`, then `℗ …`) give `{ title, artists, album }`; a description
      without them (a fan upload, an official clip) gives `null`;
    - `topicTracksOf(details)`: builds `TopicTrack { videoId, title, artists, album, durationMs }` only from embeddable
      art tracks;
    - `groupTopicAlbums(channel, tracks)`: one `TopicAlbum { channelId, channel, album, tracks }` per album line;
    - `matchTopicAlbum({ artist, name, year, trackCount }, albums)`: scores every group with `scoreAlbumCandidate` and
      decides with `matchAlbum` of `spotify-match.ts`; returns `{ status, album, candidates }`, the candidates above
      `UNSURE_SCORE`, at most `MAX_SUGGESTIONS` (5), best first. Xentrix fixture → `matched`, album
      "Allied with the Enemy", only its tracks;
    - FR-003: albums of the channel that are not this one never become the match, and an artist whose name differs
      gives `none`; REQ-YT-002 (candidates only without a sure match): a "(Deluxe Edition)" album line next to the
      plain one → `matched` to the plain one (as `matchAlbum` ranks fewer edition words first); only a "(Deluxe
      Edition)" line in the channel → `unsure` with it as a candidate;
    - spelling: an album line "Rock & Roll" against our "Rock and Roll" scores as the same title (use the
      normalization of `spotify-match.ts`; if it does not equate them, the test shows it and the fix goes into
      `normalizeTitle`, with a `spotify-match.spec.ts` case);
    - `pairTopicSongs(ownTracks, album)`: `matchTracks(…, { positional: false })`; an own track whose title is not in
      the album line's tracks gets `video: null`, even when the two lists have the same length. Fail first.
- [x] T011 [US1] [opus] [AC-2] Implement T010 in `apps/functions/src/youtube-match.ts` (adapt the Topic shapes to the
      candidate and track shapes of `spotify-match.ts`, as `toAlbumCandidate` and `pairYoutubeSongs` do; the
      suggestion of a Topic album has `source: { kind: 'topic', channelId, album }`, `playlistId: null`,
      `title: album`, `channel`, the first track's `thumbnailUrl`, `itemCount: tracks.length` and
      `url: https://music.youtube.com/watch?v=<first track>`; the candidate handed to `matchAlbum` has
      `id = "<channelId>|<album>"`, so its tie-break stays deterministic). Done when
      `npx jest -c apps/functions/jest.config.ts youtube-match` and the tsc pass.
- [x] T012 [US1] [opus] [AC-2] [AC-4] Tests first in `apps/functions/src/youtube-lookup.spec.ts`, a new
      `describe('album-match / album-apply on the Topic route (#146)')`:
    - parsing, contract §"The source": `source.kind 'topic'` needs `channelId` matching `/^UC[A-Za-z0-9_-]{22}$/` and
      `album` of 1–200 characters after trim, else `InvalidYoutubeRequest`; an old request with only `playlistId` is
      read as `{ kind: 'playlist', playlistId }` (the existing playlist tests stay green);
    - `album-match` with no source runs the Topic route: `topicChannels` → per channel (at most 2, the first first)
      `searchTopicTracks` page 1 → `trackDetails` → `matchTopicAlbum`; the first channel with a match wins; when no
      channel gives a sure match, the candidates of every channel read are merged, best first, at most 5. Xentrix
      fixture → `status 'matched'`, `source { kind: 'topic', channelId: 'UCNyfN_GOddzaxl50rXt14Yw', album:
'Allied with the Enemy' }`, `playlistId: null`, `candidates: []`, and with an `albumUid` the songs paired by
      title. `searchPlaylists` is not called;
    - quota (AC-4): that call asks one channel search, one video search and one `videos.list` (201 units); a second
      page is asked only for a saved album (`albumUid` given), when the best group has fewer tracks than the album's
      own songs and there is a `nextPageToken`; an unsaved album never reads a second page; never more than 3
      searches;
    - no Topic channel, or no album line that matches → `none` (FR-003); a `quotaExceeded` at any step →
      `resource-exhausted`, as before; the songs failing after a sure match → `songs: null`, the match kept (T046 of
      #138);
    - `album-match` with a given `topic` source does not search for the channel: it reads that album line
      (`searchTopicTracks` + `trackDetails`) and pairs the songs;
    - `album-apply` with a `topic` source: `trackDetails` of the pairs' ids (1 unit per 50); a pair is written only if
      the video's `channelId` is the source's channel, its album line matches `source.album`, the track belongs to the
      album, has no `releaseUid` and an empty `youtubeVideoId`; everything else counts in `skipped`. The writer gets
      `youtubeVideoId` (the target until #145). The playlist source keeps today's check. Fail first.
- [x] T013 [US1] [opus] [AC-2] Implement T012 in `apps/functions/src/youtube-lookup.ts` (`parseYoutubeLookupRequest`,
      `matchYoutubeAlbumRequest`, the `album-apply` branch) and mirror the new request and response fields of
      contract `contracts/youtube-lookup-album.md` in its types. `apps/functions/src/youtube.functions.ts` keeps its
      wiring: the client object already satisfies the extended `YoutubeSearch`. Done when
      `npx jest -c apps/functions/jest.config.ts youtube spotify` and the tsc pass.
- [x] T014 [US1] [opus] [AC-2] Client, tests first in
      `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.spec.ts`, then the code in
      `album-youtube.service.ts`:
    - `matched` with `source.kind === 'topic'` on a saved album → the songs dialog opens with `answer.songs`; the
      `youtubeMusic` control is not touched and `form.markFormChanged` is not called;
    - the same on an unsaved album → message `ui.albumForm.youtube-music-save-first`, no dialog;
    - `unsure` → the candidates with their `source`; `chooseYoutubeCandidate(candidate)` takes the suggestion (not a
      `playlistId`), and calls `matchYoutube$` with that `source`; for a `playlist` source it still fills the field as
      today;
    - `confirmYoutubeSongs` sends the `source` the songs came from (`playlistId` only for the playlist source);
    - the playlist route (a filled field pairs with its list, the "filled meanwhile" and "form rebuilt" checks of
      #138) stays green.
      Then in `libs/domain/music/album/src/lib/form/component/album-form.component.html` (~line 706–745) the
      candidate `@for` tracks a key built from the source (`channelId + album`, or the `playlistId`) and the button
      calls `youtube.chooseYoutubeCandidate(candidate)`; adapt `album-form.component.spec.ts` if it calls the old
      signature. Done when `npx jest -c libs/domain/music/album/jest.config.ts` and `npx nx lint domain-album` pass.
- [x] T015 [P] [US1] [sonnet] [AC-2] Add the key `youtube-music-save-first` to the `ui.albumForm` block of
      `libs/core/i18n/assets/i18n/hu.json`, `en.json` and `de.json`, next to `youtube-music-not-found` (hu.json line
      ~1877): the text of the `docs/ux/web/youtube.md` state table (row "egyértelmű találat, nem mentett album", line ~31):
      hu "Az album YouTube Musicban megvan. A számok párosításához előbb mentsd az albumot.", en "The album is on
      YouTube Music. Save the album first to pair its songs.", de "Das Album ist auf YouTube Music. Speichere zuerst
      das Album, um seine Titel zuzuordnen.". Done when `npx nx test core-i18n` passes (dictionary parity).
- [x] T016 [US1] [opus] Commit T010–T015 with their files by name, message
      `fix(youtube): az album a Topic-csatornából, nem lejátszási listából (#146)` + trailer.

**Checkpoint**: the Topic route works through every layer; the fixture proves AC-2.

---

## Phase 4: User Story 2 — the maintainer knows how well the search works (P2)

**Goal**: the root cause and the before/after hit rate are recorded.

**Independent Test**: `verification-notes.md` has the R1 table and the 10-album table; the issue comment is drafted.

- [x] T017 [US2] [opus] [AC-3] Measurement on 10 albums (approved on 2026-12-30, about 300 units an album). Choose 10
      albums of the dev catalog with a Spotify id, from 10 different artists, read only (Admin SDK read or the
      bundle; no write, no `--confirm`). Per album:
    - **before**: today's route, `search type=playlist q="<artist> <album>" maxResults=10`, found = an `OLAK5uy_` id
      among them;
    - **after**: the new code, compiled (`npx tsc -p apps/functions/tsconfig.app.json`), called from a scratchpad node
      script that builds `createYoutubeClient` with the key from stdin and calls `handleYoutubeLookup` with a
      permissive `requireCaller`, the album's own tracks read from dev, and a writer that throws (nothing is
      written).
      Record artist, album, before, after (status, tracks found, songs paired), units, and for every miss the reason, in
      `specs/146-youtube-music-kereses-hiba/verification-notes.md` section "Találati arány". Stop when the day's
      units pass 2,500 and go on the next day. Done when the table has 10 rows and SC-002 (after ≥ before, misses
      explained) can be read from it.
- [x] T018 [US2] [opus] [AC-1] [AC-3] In `verification-notes.md`, draft the issue comment (Hungarian): the root cause
      with the measurement table of research R1 (what `type=playlist` returned, that no `OLAK5uy_` came back, the
      Topic route that works) and the 10-album table of T017. Posting it with
      `gh issue comment 146 --body-file <file>` needs the maintainer's go-ahead. Commit `verification-notes.md` with
      `docs(spec): a #146 mérése, gyökérok és találati arány (#146)` + trailer.

---

## Phase 5: Polish, deploy and the manual check

- [x] T019 [sonnet] [AC-4] Check that `docs/technikai/architektura/youtube.md` ("A callable", "Kvóta") and
      `contracts/youtube-lookup-album.md` still match the code after T013: the calls, the 201/301 unit cost, the
      `source` shape, the second-page rule, `album-apply`'s `videos.list` check. Fix only a sentence that no longer
      holds (Hungarian, 120 columns, `npx prettier --check` on the file). Done when the doc and the code agree and
      prettier passes; report "no change" if nothing differed.
- [x] T020 [sonnet] Run and report each with its output: `npx tsc -p apps/functions/tsconfig.app.json --noEmit`;
      `npx jest -c apps/functions/jest.config.ts` (baseline in `issue-sync.md`: 5 YouTube/Spotify suites, 119/119);
      `npx jest -c libs/api/jest.config.ts`; `npx jest -c libs/domain/music/album/jest.config.ts`;
      `npx nx test core-i18n`; `npx nx lint domain-album`; `npx nx build music-collection` then `npm run verify:csp`.
      Do not fix anything; report failures. Done when every command has passed or its failure is reported.
- [ ] T021 [opus] [AC-2] Deploy, each step only on the maintainer's go-ahead, in this order (version skew, plan.md):
      (1) `firebase deploy --only functions:security:youtubeLookup --project music-collection-16676` with
      `export PATH="$HOME/.nvm/versions/node/v24.16.0/bin:$PATH"`; (2) `npm run deploy:dev` (hosting). Then on dev
      open Xentrix – Allied with the Enemy, press "Keresés a YouTube Musicban" and check that the songs dialog opens
      with the album's tracks (AC-2 manual, SC-001). The screenshot goes to `specs/146-…/verification/` in
      `/speckit-issue-verify`.

---

## Dependencies

- Phase 0 is done. T002 → T003 → Phase 2.
- Phase 2: T004 → T005; T006 → T007; T008 is independent of both. T009 after all.
- US1: T010 → T011 → T012 → T013 (the server); T014 needs T008 and the contract, not the server code; T015 is
  independent. T016 after all.
- US2: T017 needs T013 (the "after" runs the new code). T018 after T017.
- Polish: T019 and T020 after US1; T021 after T020 and the maintainer's go-ahead.

## Parallel examples

- Phase 2: T004 + T006 + T008 (three different files), then T005 + T007.
- US1: T014 + T015 next to T010–T013 (client and i18n against server files).

## Implementation strategy

- MVP: Phases 1–3 (the fixture, the Topic route, the client). That fixes the bug and proves AC-2 with the measured
  answer.
- Then US2 (the measurement, AC-1 and AC-3), the checks and the deploy on go-ahead.
- Next steps: `/speckit-issue-analyze` → `/speckit-implement` → `/speckit-issue-verify`.
