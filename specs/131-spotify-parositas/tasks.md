---

description: "Task list for #131: Spotify matching button on the album form"
---

# Tasks: Spotify matching button on the album form

**Input**: Design documents from `/specs/131-spotify-parositas/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/spotify-album-callable.md, quickstart.md

**Tests**: Requested: the constitution (III, XI) asks a test per acceptance criterion, and the spec names a test file for each AC. Tests come first inside each story and must fail for the right reason before the code is written.

**Organization**: Grouped by user story. US4 (permission) is P1 like US1, but its server half is part of the foundation (no callable ships without `requireCaller`), so US4's own phase is the frontend gate and the proof.

## Format: `[ID] [P?] [Story] [Model] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1…US4, from spec.md
- **[Model]**: `[opus]` or `[sonnet]`, the model that implements the task in `/speckit-implement` (`[sonnet]` tasks are delegated to a subagent and are self-contained)
- Paths are relative to the repository root.
- **Hard rules**: no `tofu apply`, `firebase deploy` or write to dev/prod Firestore without the maintainer's go-ahead (constitution XIX). The commits end with `(#131)`.

## Path Conventions

Angular monorepo + Cloud Functions: client code in `libs/api` and `libs/domain/music/album`, server code in `apps/functions` (its own npm project: it never imports from `libs/`).

---

## Phase 1: Setup (secrets, runtime, labels)

- [X] T000 [opus] Docs first: commit the docs and the spec of this feature on branch `131-spotify-parositas` BEFORE any code task, and only these files: `docs/felhasznaloi/spotify-parositas.md`, `docs/technikai/architektura/spotify-parositas.md`, `docs/ux/web/spotify-parositas.md`, the whole `specs/131-spotify-parositas/` directory, and the Spotify-párosítás (SPOT) row of `docs/README.md` (AC-1…AC-9; REQ-SPOT-001…006). Never `git add -A`: the working tree also holds the unrelated #129 files (`docs/**/vendeg-elmeny.md` and the GUEST row of `docs/README.md`), which stay uncommitted. `docs/README.md` carries both rows, so stage only the SPOT line: write `git diff docs/README.md` to `.specify/kit-ui/tmp/readme.patch`, delete the GUEST hunk lines from the patch, and `git apply --cached` it (`git add -p` is not available). Message in the repo's style, ending `(#131)` and the attribution trailer, for example `Spotify-párosítás gomb az album űrlapján: doksi és spec (#131)`. Done when `git show --stat HEAD` lists exactly those files, and `git status --short` still shows the GUEST files and the unstaged GUEST row of `docs/README.md`.
- [X] T001 [P] [sonnet] In `infra/environments/dev/main.tf`, next to the `discogs_token` resources (lines ~85-120), add two secrets `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` (`google_secret_manager_secret` with `replication { auto {} }`, `depends_on = [google_project_service.enabled]`), each with a `secretAccessor` IAM member for `google_service_account.functions_runtime` and a `secretmanager.viewer` member for `module.service_accounts.deployer_email`, copying the `discogs_token`, `discogs_token_runtime`, `discogs_token_deployer` pattern and its Hungarian comment (the secret is created by tofu, the VALUE is put in by hand with `gcloud secrets versions add`). Plan §Source Code, research R7 (AC-8). Done when `tofu -chdir=infra/environments/dev validate` passes. Do NOT run `tofu apply`.
- [X] T002 [P] [sonnet] (AC-8) Same as T001 in `infra/environments/prod/main.tf` (copy the `discogs_token` pattern of that file). Done when `tofu -chdir=infra/environments/prod validate` passes. Do NOT run `tofu apply`.
- [X] T003 [P] [sonnet] (AC-8) In `apps/functions/src/functions-runtime.ts`, next to `export const discogsToken = defineSecret('DISCOGS_TOKEN')`, add `export const spotifyClientId = defineSecret('SPOTIFY_CLIENT_ID')` and `export const spotifyClientSecret = defineSecret('SPOTIFY_CLIENT_SECRET')` (research R7). Done when `npx tsc -p apps/functions/tsconfig.app.json --noEmit` passes.
- [X] T004 [P] [sonnet] In `apps/functions/README.md`, next to the `DISCOGS_TOKEN` text (lines ~68-70 and ~116), document the two new secrets: what they are (a Spotify app's client id and secret from developer.spotify.com/dashboard), that tofu creates them and the value goes in with `printf %s "$VALUE" | gcloud secrets versions add SPOTIFY_CLIENT_ID --data-file=- --project <project_id>` (same for `SPOTIFY_CLIENT_SECRET`), and that the functions deploy fails until both have a value. Done when both names appear in the README.
- [X] T005 [P] [sonnet] Add the new labels to `libs/core/i18n/assets/i18n/en.json`, `hu.json` and `de.json`, in the same block as `ui.albumForm.spotify-link` (en.json ~line 1843), alphabetically beside it, with the same keys in all three files: `ui.albumForm.spotify-search` (button: "Search on Spotify"), `ui.albumForm.spotify-searching`, `ui.albumForm.spotify-not-found` ("Spotify has no such album."), `ui.albumForm.spotify-error` ("The Spotify search failed. Try again."), `ui.albumForm.spotify-rate-limited` ("Spotify asks for a pause. Try again in a moment."), `ui.albumForm.spotify-already-filled` ("The Spotify link is already filled in."), `ui.albumForm.spotify-candidates-title`, `ui.albumForm.spotify-candidates-hint` ("No exact match. Choose the right album, or close this."), `ui.albumForm.spotify-use-candidate`, `ui.albumForm.spotify-open` ("Open on Spotify"), `ui.albumForm.spotify-songs-title`, `ui.albumForm.spotify-songs-confirm`, `ui.albumForm.spotify-song-has-id` ("Already has a Spotify id"), `ui.albumForm.spotify-song-no-pair` ("No pair found"), `ui.albumForm.spotify-songs-saved`. Write natural Hungarian and German, not word-by-word. AC-9. Done when `npx nx test core-i18n` (the `dictionaries.spec.ts` parity check) passes.

---

## Phase 2: Foundational (blocks every story)

**Purpose**: the shapes, the client chain and the callable skeleton with its permission check; no story works without them.

- [X] T006 [opus] (AC-6) Create `apps/functions/src/spotify-album.ts` (pure, no Firebase imports) with the request/response types of [contracts/spotify-album-callable.md](contracts/spotify-album-callable.md) (`SpotifyAlbumRequest`, `SpotifyMatchResponse`, `SpotifyApplyResponse`, `SpotifyAlbumCandidate`, `SpotifySongPair`), `parseSpotifyAlbumRequest(data: unknown)` that returns the typed request or throws a plain `Error` mapped to `invalid-argument` (missing `artist`/`name`, unknown `kind`, empty `pairs`, empty `albumUid`/`spotifyAlbumId` for `apply`), and `mapSpotifyError(error)` (returns `{ code, message }`: a `SpotifyRequestError` with status 429 → `resource-exhausted`, any other status or a network failure → `unavailable`, a plain `Error` from the request check → `invalid-argument`; the message never contains a credential), `limitedSleep(capMs, sleep)` (a sleep function that rejects with a `SpotifyRequestError(429)` when the asked pause is longer than `capMs`, research R9), and `handleSpotifyAlbum(request, deps)` where `deps = { requireCaller, spotify, tracks, writer }` are injected interfaces: it calls `deps.requireCaller('updateAlbumEntity')` FIRST, then dispatches on `kind` (the two branches are filled by T013/T019/T024/T025; until then they throw `unimplemented`). Plan §Source Code, research R1, R8. This design makes the permission and the logic testable without mocking `onCall`.
- [X] T007 [P] [sonnet] Create `libs/api/src/lib/domain/music/external/spotify-album.ts` with `export const SPOTIFY_ALBUM_FUNCTION = 'spotifyAlbum'` and the same request/response types as T006's contract (copy the shapes from `specs/131-spotify-parositas/contracts/spotify-album-callable.md`; start the file with the same kind of header comment as `discogs-lookup.ts`: the functions app is a separate npm project, so the two copies must be kept together). Export it from `libs/api/src/lib/domain/music/external/index.ts`. Done when `npx tsc -p libs/api/tsconfig.lib.json --noEmit` passes.
- [X] T008 [opus] Create `libs/api/src/lib/core/spotify/spotify-album.client.ts`: `SpotifyAlbumClient` (`@Injectable({ providedIn: 'root' })`, `inject(Functions)`, `httpsCallable` on `SPOTIFY_ALBUM_FUNCTION`) with `match$(request)` and `apply$(request)` typed per kind, modelled on `libs/api/src/lib/core/discogs/discogs-lookup.client.ts` but WITHOUT the swallow-to-null variant: a failed call must reach the form so it can show a message. Add `libs/api/src/lib/core/spotify/index.ts` and export it from `libs/api/src/lib/core/index.ts`.
- [X] T009 [opus] Add to the abstract classes `libs/api/src/lib/domain/music/album/album-data.service.ts` and `album-state.service.ts` the methods `matchSpotify$(request): Observable<SpotifyMatchResponse>` and `applySpotifyTrackIds$(request): Observable<SpotifyApplyResponse>`; implement them in `libs/domain/music/album/src/lib/data/service/album-data.service.impl.ts` (calls `SpotifyAlbumClient`) and `libs/domain/music/album/src/lib/store/state/album-state.service.impl.ts` (delegates to the data service, like `fetchExternalProfile$`). Then find every other class or test double that `extends`/implements `AlbumStateService` or `AlbumDataService` (`grep -rn "AlbumStateService\|AlbumDataService" libs apps --include=*.ts`) and add the two methods so `npx nx run-many -t test --projects=domain-album,album-admin` still compiles. Constitution V (a capability reaches every layer).
- [X] T010 [opus] (AC-5, AC-6) Create `apps/functions/src/spotify.functions.ts`: `export const spotifyAlbum = onCall({ secrets: [spotifyClientId, spotifyClientSecret] }, async (request) => …)`, a thin wrapper that builds the real `deps` (`requireCaller` from `callable-caller.ts`, `createSpotifyClient` with the global `fetch` and a `setTimeout` sleep that gives up past a few seconds with `resource-exhausted` per research R9, the Admin `database()` for tracks) and calls `handleSpotifyAlbum`; map thrown errors with `mapSpotifyError` to `HttpsError` per the contract's error table, and give the Spotify client `limitedSleep(5000, …)` as its sleep. Export it in `apps/functions/src/index.ts` (and in `index.spec.ts` if it lists exports). Done when `npx tsc -p apps/functions/tsconfig.app.json --noEmit` and `npx nx test functions --testFile=index.spec.ts` pass.

**Checkpoint**: shapes, chain and skeleton exist; the two kinds still throw `unimplemented`.

---

## Phase 3: User Story 1 - Fill the album's Spotify link from a search (Priority: P1) 🎯 MVP

**Goal**: pressing the button fills the Spotify link field when the match is beyond doubt.

**Independent Test**: an album with no Spotify link, button pressed, field holds the link, nothing saved.

### Tests for User Story 1 (write first, must fail)

- [X] T011 [P] [US1] [opus] In `apps/functions/src/spotify-album.spec.ts` (new, injected fake `spotify` client like `spotify-match.spec.ts`) test `handleSpotifyAlbum` kind `match`: exact title+artist → `status: 'matched'`, `spotifyAlbumId` set, `candidates: []`; no result → `status: 'none'`; a same-title album by another artist is NOT matched (AC-2); `songs: null` without `albumUid`; and that `requireCaller` is called with `'updateAlbumEntity'` before anything else; and tests for `mapSpotifyError` (429 → `resource-exhausted`; 401, 500 and a network error → `unavailable` with a message free of the access token; an invalid-request `Error` → `invalid-argument`) and `limitedSleep` (a pause under the cap resolves, over the cap rejects: the spec's "Spotify asks for a pause" edge case). Verify the tests fail because the branch is `unimplemented`, not because of a typo.
- [X] T012 [P] [US1] [opus] In `libs/domain/music/album/src/lib/form/component/album-form.service.spec.ts` add tests with a fake `AlbumStateService`: AC-1 (matched → the `spotify` control holds `https://open.spotify.com/album/<id>`, the form is dirty, no save call), AC-3 (a filled `spotify` control is left alone and a notice is shown), AC-7 (`none` → a not-found message; a thrown error → an error message; after either the loading flag is false and the search can run again; a second press while loading does nothing).

### Implementation for User Story 1

- [X] T013 [US1] [opus] (AC-1, AC-2) In `apps/functions/src/spotify-album.ts` implement the `match` branch search: `deps.spotify.searchAlbums(artist, name)` → `matchAlbum(…)` from `spotify-match.ts` (build the `AlbumToMatch` with `trackCount` from the result, `year` from the request); `matched` → `spotifyAlbumId = candidate.id`; otherwise `none` for now (candidates come in T019). Done when T011 passes: `npx nx test functions --testFile=spotify-album.spec.ts`.
- [X] T014 [US1] [opus] (AC-1, AC-3, AC-7) In `libs/domain/music/album/src/lib/form/component/album-form.service.ts` add signals `spotifyLoading`, `spotifyMessage` and the method `findOnSpotify()`: reads name, artist name and year from the form, returns early when `spotifyLoading()` is true, leaves a filled `spotify` control alone (sets the already-filled message), calls `albumStateService.matchSpotify$` via `firstValueFrom` in a `try/catch/finally` like `loadExternal()` (line ~237), and on `matched` patches the `spotify` control with the album link and calls `markAsDirty()`; map `resource-exhausted` to the rate-limited message and anything else to the error message. Done when T012 passes: `npx nx test domain-album`.
- [X] T015 [US1] [opus] (AC-1, AC-7) In `libs/domain/music/album/src/lib/form/component/album-form.component.ts` expose `spotifyLoading`, `spotifyMessage` and `findOnSpotify()`; in `album-form.component.html` put a `p-button` (icon `pi pi-spotify`-like if available, else `pi pi-search`; `[loading]="spotifyLoading()"`; disabled without name and artist, like the "load" button at lines 11-26) next to the `spotify` field (~lines 143-170, inside the `is-wide` field), and a `<small>` for `spotifyMessage()` styled like `album-form-error`. Use the keys from T005. Style in `album-form.component.scss` only if the layout needs it.

**Checkpoint**: US1 works alone against the deployed callable (the `match` kind with exact hits).

---

## Phase 4: User Story 4 - Only those who may edit albums can use it (Priority: P1)

**Goal**: the button is shown, and the operations work, only with the album-editing permission.

**Independent Test**: sign in without it: no button; a direct call is refused.

- [X] T016 [P] [US4] [opus] In `apps/functions/src/spotify-album.spec.ts` add: both kinds call `requireCaller('updateAlbumEntity')`, and when `deps.requireCaller` rejects with `permission-denied` the handler rejects with it and neither the Spotify client nor the tracks/writer deps are touched (AC-6, server half).
- [X] T017 [P] [US4] [opus] In `libs/domain/music/album/src/lib/form/component/album-form.component.spec.ts` add: without the permission the Spotify button is not in the DOM; with it, it is (AC-6, frontend half). Fake `AuthorizationService`.
- [X] T018 [US4] [opus] (AC-6) In `album-form.service.ts` expose `canMatchSpotify`, a boolean/signal from `AuthorizationService.hasPermission(generatePermissionName(Action.UPDATE, Resource.ALBUM))` (see how `apps/music-collection/src/app/module/top-bar/component/top-bar/top-bar.service.ts` asks); in `album-form.component.html` wrap the button in `@if (canMatchSpotify())`. Do NOT use the `ngxPermissions` directive: an `@if` inside it never renders under zoneless change detection (research R6). Done when T016 and T017 pass.

---

## Phase 5: User Story 2 - Pick from close matches (Priority: P2)

**Goal**: near matches are listed with links; only the admin's choice goes into the field.

**Independent Test**: an album with only near matches: list shown; closing changes nothing; choosing fills.

- [X] T019 [P] [US2] [opus] In `apps/functions/src/spotify-album.spec.ts` add tests for `rankAlbumCandidates` and the `match` branch: results scoring at or above `UNSURE_SCORE` (0.65) are returned best first, at most 5, each with `id`, `name`, `artists`, `releaseDate`, `url` (`https://open.spotify.com/album/<id>`), `score`; an exact match yields `matched` with `candidates: []`; near matches yield `status: 'unsure'`, `spotifyAlbumId: null` (a near match never sets the id: AC-2); with `spotifyAlbumId` in the request the search is skipped.
- [X] T020 [P] [US2] [opus] In `album-form.service.spec.ts` add AC-4 tests: `unsure` → `spotifyCandidates()` holds the list and the control is untouched; `chooseSpotifyCandidate(id)` puts that album's link in the control and closes the list; `closeSpotifyCandidates()` leaves the control unchanged.
- [X] T021 [US2] [opus] (AC-2, AC-4) Implement `rankAlbumCandidates` in `apps/functions/src/spotify-album.ts` over the exported `scoreAlbumCandidate` of `spotify-match.ts`, wire it into the `match` branch (research R4) and the `spotifyAlbumId`-given shortcut. Done when T019 passes.
- [X] T022 [US2] [opus] (AC-4) In `album-form.service.ts` add `spotifyCandidates` (signal), `chooseSpotifyCandidate(id)` and `closeSpotifyCandidates()`; `findOnSpotify()` fills `spotifyCandidates` on `unsure`. Done when T020 passes.
- [X] T023 [US2] [opus] (AC-4) In `album-form.component.ts/html/scss` add a `p-dialog` for the candidates, mirroring the comparison dialog (`album-form.component.html` ~line 323: `[visible]`, `(visibleChange)="$event || close…()"`): each row shows title, artists, release date, an "Open on Spotify" link (`target="_blank" rel="noopener"`) and a "use" button; the title and hint use the T005 keys.

---

## Phase 6: User Story 3 - Match the songs too (Priority: P2)

**Goal**: the songs' Spotify ids are shown as pairs and saved after confirmation, never overwriting.

**Independent Test**: an album whose songs have no ids: confirm the pairs and the ids appear; one that had an id keeps it.

- [X] T024 [P] [US3] [opus] (AC-5) In `apps/functions/src/spotify-album.spec.ts` add tests (injected fake `tracks` reader and fake `writer`, no Firestore): `pairSongs` returns one `SpotifySongPair` per own track of the album (skips those with a `releaseUid`), sorted by `index`, with `selectable: false` when `existingId` is set or no Spotify track was paired; `match` returns `songs` only with `albumUid` and an album id; `apply` (research R5): accepts a pair only if the `trackUid` is a track of `albumUid` without `releaseUid`, with no `spotifyTrackId` yet, and the `spotifyTrackId` is in the Spotify tracklist of `spotifyAlbumId`; writes the accepted ones in one batch with `stamp` and calls the `track` touch exactly once; counts the rest in `skipped`; an empty accepted set writes nothing and does not touch.
- [X] T025 [P] [US3] [opus] In `album-form.service.spec.ts` add AC-5 client tests: after a `matched` result for a saved album (`uid` set) `spotifySongs()` holds the pairs; a new unsaved album gets no song comparison; `confirmSpotifySongs()` calls `applySpotifyTrackIds$` with only the ticked, selectable pairs and then shows the saved message; a song with an `existingId` cannot be ticked; cancelling calls nothing.
- [X] T026 [US3] [opus] (AC-5) In `apps/functions/src/spotify-album.ts` implement `pairSongs` (uses `matchTracks` from `spotify-match.ts` with `TrackToMatch` built from the `track` documents and `spotify.albumTracks(albumId)`), fill `songs` in the `match` branch, and implement the `apply` branch with the checks of research R5 against the injected `tracks` and `writer` interfaces. Done when T024 passes.
- [X] T027 [US3] [opus] (AC-5) In `apps/functions/src/spotify.functions.ts` implement the real `tracks` reader (Admin `database().collection('track').where('albumUid', '==', albumUid)`, fields `albumUid`, `releaseUid`, `index`, `name`, `durationSec`, `spotifyTrackId`) and the real `writer`: one transaction (in `apps/functions/src/spotify-track-writer.ts`, tested by its own spec with a fake Firestore) of `update(ref, stamp({ spotifyTrackId }))` plus one `touchCatalog` for `['track']` from `apps/functions/src/catalog-sync.ts` (read its signature first; see how `catalog-deletion.ts` combines `stamp` and `touchCatalog` in a transaction), never a direct unwrapped write (constitution XVII). Done when `npx tsc -p apps/functions/tsconfig.app.json --noEmit` passes.
- [X] T028 [US3] [opus] (AC-5) In `album-form.service.ts` add `spotifySongs` (signal), a per-pair ticked set with `toggleSpotifySong(trackUid)`, `confirmSpotifySongs()` and `closeSpotifySongs()`; after `matched` or after `chooseSpotifyCandidate`, when the form has an album `uid`, it asks `matchSpotify$` again with `albumUid` and `spotifyAlbumId` to get the songs. Done when T025 passes.
- [X] T029 [US3] [opus] (AC-5) In `album-form.component.ts/html/scss` add the song comparison `p-dialog` (rows: index, our title, the paired Spotify title, a `p-checkbox` disabled for non-selectable rows with the "already has an id" / "no pair" labels from T005; buttons "cancel" and "save (n)") per `docs/ux/web/spotify-parositas.md#számok-összevetése`.

---

## Phase 7: Polish & verification

- [X] T030 [sonnet] (AC-1…AC-7, AC-9) Run and report, without changing code: `npx tsc -p apps/functions/tsconfig.app.json --noEmit`; `npx nx test functions`; `npx nx test domain-album`; `npx nx test core-i18n`; `npm run lint`; `npm run build` then `npm run verify:csp`. Done when the output of each is collected with pass/fail counts and any failing test name. (Constitution XII.)
- [X] T031 [sonnet] (AC-1…AC-9; REQ-SPOT-001…006) (Docs are already written: they came first, in feature-define; this only reconciles them with the finished code.) In `docs/felhasznaloi/spotify-parositas.md`, `docs/technikai/architektura/spotify-parositas.md` and `docs/ux/web/spotify-parositas.md` re-read the text against the finished code and fix any wording that no longer matches (the single `spotifyAlbum` callable with `match`/`apply`, the layer chain, the permission `updateAlbumEntity`); do not change requirement ids or meaning. Done when no sentence names a second callable or `FirestoreSyncService` on the server.
- [X] T032 [opus] With the maintainer's explicit go-ahead only: run quickstart.md §3 on dev (`firebase deploy --only functions:security:spotifyAlbum`, then the five manual checks) and record the result for AC-5, AC-8 and the manual half of the others. If approval is not given, leave this task open for `/speckit-issue-verify`.
- [X] T033 (DROPPED by the maintainer: no captures wanted; the hand-made wireframes stay) [opus] (AC-1, AC-4, AC-5, AC-6) After T032 (it needs the deployed callable and dev data, so with the maintainer's go-ahead only): capture the real states of the album form (button idle and loading, filled field, not-found message, candidate dialog, song comparison dialog, button hidden without the permission) with headless Chrome and CDP viewport emulation (`tools/ux-capture/` does not exist yet; do not rely on `--window-size`), save them under `docs/ux/web/` next to `spotify-parositas.md`, and replace the hand-made wireframes in that file with the captures. `.specify/project/docs.md` §Képernyők. Done when `/speckit-issue-verify` finds every state matching its capture. If approval is not given, leave it open for `/speckit-issue-verify`.

---

## Dependencies & Execution Order

- **Phase 1**: T000 (docs first) goes before everything else; after it T001-T005 are all `[P]` and touch different files.
- **Phase 2** blocks everything: T006 → T010 (T010 calls `handleSpotifyAlbum`); T007 → T008 → T009 (types, then client, then the chain). T006 and T007 can run in parallel.
- **US1** (Phase 3) needs Phase 2. **US4** (Phase 4) needs Phase 2 and the button of T015 (T018 edits the same template). **US2** and **US3** need US1; US3 also needs T022's `spotifyCandidates` hand-off for the chosen album (T028).
- Inside a story: tests (they fail) → server function → form service → component.
- Same-file tasks are sequential: `spotify-album.ts` (T006, T013, T021, T026), `spotify-album.spec.ts` (T011, T016, T019, T024), `album-form.service.ts` (T014, T018, T022, T028), `album-form.service.spec.ts` (T012, T020, T025), `album-form.component.html` (T015, T018, T023, T029).

### Parallel opportunities

- Setup: T001, T002, T003, T004, T005 together.
- Foundational: T006 ‖ T007.
- Per story the two test tasks (server spec ‖ client spec): T011 ‖ T012, T016 ‖ T017, T019 ‖ T020, T024 ‖ T025.

## Implementation Strategy

- **MVP**: Phase 1 (T003 and T005 at least) + Phase 2 + US1 + US4: the button fills an exact match, behind the permission. Deployable with the maintainer's go-ahead (no secret precondition, see Change).
- Then US2 (candidates), then US3 (songs, the only part that writes data).
- Stop and validate after each story with its independent test; the dev check (T032) needs the deploy approval.

## Notes

- Never paste or log the Spotify access token; the callable's messages carry no secret.
- The album's own Spotify id is never written by the server (research R2): only `track.spotifyTrackId`.
- Commit per task or per story with `(#131)` at the end of the subject.

## Change

On the maintainer's decisions on AC-8 the secret tasks were withdrawn first (the secret part of T001–T004: tofu secrets, `defineSecret`, README secret text no longer applies and was removed from the code), then the key prompt too (every user's own Client ID/secret in a browser dialog was dropped): the search uses the access token of the Spotify connection already made in the profile (`accessToken` per request, `SPOTIFY_ACCESS_TOKEN` + `provideSpotifyAccessToken()` in the app). The lines above are kept as history; the IDs and `[X]` marks are unchanged. T032 lost its secret and `tofu plan`/`apply` steps: only the deploy (`firebase deploy --only functions:security:spotifyAlbum`) and the manual checks remain (quickstart §3; the Spotify must be connected in the profile first).

## T032 result (dev, maintainer's manual check)

- `spotifyAlbum` deployed to dev (`firebase deploy --only functions:security:spotifyAlbum`); no secret, no `tofu apply` needed (the six Spotify secret resources created earlier were destroyed again).
- Observed on dev: the Spotify connection from the profile is used; the field fills on an exact match (AC-1), the song ids are written to the `track` documents (AC-5, checked in Firestore: `spotifyTrackId` set, `updatedAt` and `sync/catalog` track version stamped), the success message is green; the maintainer confirmed the remaining manual checks ("minden ok").
- Found and fixed on the way: the narrowed catalog does not see a server write before the next bundle, so `applySpotifyTrackIds$` now reads the written tracks back into the local cache (`FirestoreSyncService.readFromServer`). Songs saved before that fix show up after one bundle rebuild.
