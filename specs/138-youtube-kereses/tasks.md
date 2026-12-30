---

description: "Task list for #138: YouTube search on the album, track and artist forms"
---

# Tasks: YouTube search on the album, track and artist forms

**Input**: Design documents from `/specs/138-youtube-kereses/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/youtube-lookup-callable.md, quickstart.md

**Tests**: Requested: the constitution (III, XI) asks a test per acceptance criterion, and `spec.md` names a test file
for each AC. Tests come first inside each story and must fail for the right reason before the code is written.

**Organization**: Grouped by user story. The callable's shell (parsing, permission per kind, error map, client,
types, secret) is foundational: no kind ships without `requireCaller`. Each story then adds its kind's logic, its
layers and its UI.

## Format: `[ID] [P?] [Story] [Model] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1…US3, from spec.md
- **[Model]**: `[opus]` or `[sonnet]`, the model that implements the task in `/speckit-implement` (`[sonnet]` tasks are delegated to a subagent and are self-contained)
- Paths are relative to the repository root.
- **Hard rules**: no `tofu apply`, `firebase deploy`, `gcloud secrets versions add` or write to dev/prod Firestore without the maintainer's go-ahead (constitution VIII). Commits end with `(#138)` and the attribution trailer. Never `git add -A`: `apps/functions/package-lock.json` has an unrelated uncommitted change that stays out of every commit.
- The functions are their own npm project: type-check with `npx tsc -p apps/functions/tsconfig.app.json --noEmit`. Type-only imports in the web build use `import type`.

---

## Phase 0: Docs first

- [X] T001 [sonnet] In `docs/technikai/architektura/youtube.md`: (a) section "## Jogosultság": the `video-search` (`track`) kind asks for `updateTrackEntity` (the permission the track page already edits with), not `updateAlbumEntity`; keep `album-match`, `album-apply`, `video-search` (`album`) on `updateAlbumEntity` and `video-search` (`artist`) on `updateArtistEntity`; add that the permission is chosen from the raw `kind`/`target` before the request is parsed. (b) Section "## A callable", bullet "**A döntés:**": replace the extraction into a shared module with: the new `youtube-match.ts` imports the scoring and track matching from `spotify-match.ts` (`matchAlbum`, `scoreAlbumCandidate`, `UNSURE_SCORE`, `matchTracks`) and adapts the YouTube playlist and its items to the Spotify candidate/track shapes; `spotify-match.ts` stays import-free because `tools/sync/backfill-spotify-ids.mjs` loads it without compiling. (c) Section "## A rétegek a kliensben", bullet "**Szám:**": the chain is `track-page.store.ts` → `TrackDetailsEffect` → `TrackDetailsRepository` → `YoutubeLookupClient`. (d) Bullet "**A közös ablak:**": it is `mc-youtube-video-picker` in `libs/ui` (the forms are libraries and cannot import from `apps/`). Hungarian, same style as the file. Source: `specs/138-youtube-kereses/research.md` R3, R4, R8. Done when `grep -n updateTrackEntity docs/technikai/architektura/youtube.md` finds the line and no sentence says the matcher is extracted.
- [X] T002 [P] [sonnet] In `docs/felhasznaloi/youtube.md`, under `### REQ-YT-006`, add one line after the paragraph: `Az előadó oldalának „Videók” szakasza és a lejátszás a #139-ben készül; a #138 a mezőt és a keresést hozza.` Do not change the requirement text itself. Done when the line is there.
- [X] T003 [opus] Commit T001–T002 with only those two files: `git add docs/technikai/architektura/youtube.md docs/felhasznaloi/youtube.md`, message `YouTube-keresés: doksi igazítása a döntésekhez (#138)` + trailer. Done when `git show --stat HEAD` lists exactly the two files, before any code task.

---

## Phase 1: Setup (infra, secret, labels)

- [X] T004 [P] [sonnet] (AC-9) In `infra/environments/dev/variables.tf`, in `variable "services"` default list, after the `secretmanager.googleapis.com` entry, add `"youtube.googleapis.com",` with the Hungarian comment `# YouTube Data API v3: a youtubeLookup callable keresései (#138).`. Same change in `infra/environments/prod/variables.tf` (find the same list). Done when `tofu -chdir=infra/environments/dev validate` and `tofu -chdir=infra/environments/prod validate` pass. Do NOT run `tofu apply`.
- [X] T005 [P] [sonnet] (AC-9) In `infra/environments/dev/main.tf`, next to the `discogs_token` resources (~lines 92-118), add `google_secret_manager_secret "youtube_api_key"` (`secret_id = "YOUTUBE_API_KEY"`, `replication { auto {} }`, `depends_on = [google_project_service.enabled]`), a `google_secret_manager_secret_iam_member "youtube_api_key_runtime"` (`roles/secretmanager.secretAccessor`, member the functions runtime service account exactly as `discogs_token_runtime` does) and `"youtube_api_key_deployer"` (`roles/secretmanager.viewer`, the deployer member exactly as `discogs_token_deployer`). Copy the Hungarian comment style: tofu creates the secret, the value (an API key restricted to the YouTube Data API v3) goes in by hand with `gcloud secrets versions add`. Same in `infra/environments/prod/main.tf` with that file's `discogs_token` pattern. Done when both `tofu validate` pass. Do NOT run `tofu apply`.
- [X] T006 [P] [sonnet] In `apps/functions/src/functions-runtime.ts`, after `export const gatewayApiKey = defineSecret('GATEWAY_API_KEY');`, add a Hungarian doc comment (YouTube Data API v3 key, server only, Secret Manager, ADR-006) and `export const youtubeApiKey = defineSecret('YOUTUBE_API_KEY');`. Done when `npx tsc -p apps/functions/tsconfig.app.json --noEmit` passes.
- [X] T007 [P] [sonnet] In `apps/functions/README.md`, next to the `DISCOGS_TOKEN` text, document `YOUTUBE_API_KEY`: an API key from the Google Cloud Console restricted to the YouTube Data API v3; tofu creates the secret, the value goes in with `printf %s "$KEY" | gcloud secrets versions add YOUTUBE_API_KEY --data-file=- --project <project_id>`; until it has a value the whole functions deploy fails with 403. Done when the name appears in the README.
- [X] T008 [sonnet] Add the labels to `libs/core/i18n/assets/i18n/en.json`, `hu.json`, `de.json`, same keys in all three, natural Hungarian and German. In the `ui.albumForm` block beside the `spotify-*` keys: `youtube-music-search` ("Search on YouTube Music"), `youtube-searching`, `youtube-music-not-found` (hu: "A YouTube Musicban nincs ilyen album."), `youtube-quota` (hu: "A YouTube napi keresési kerete elfogyott, holnap újra próbálhatod."), `youtube-error` (hu: "A YouTube-keresés nem sikerült. Próbáld újra."), `youtube-music-already-filled` (hu: "A YouTube Music link már ki van töltve."), `youtube-candidates-title` (hu: "Közeli találatok a YouTube Musicban"), `youtube-candidates-hint` (hu: "Nincs pontos találat. Válaszd ki a megfelelő albumot, vagy zárd be."), `youtube-use-candidate` (hu: "Ezt használom"), `youtube-open` (hu: "Megnyitás a YouTube Musicban"), `youtube-candidate-items` (hu: "{{count}} szám"), `youtube-songs-title` (hu: "Zeneszámok párosítása a YouTube Musiccal"), `youtube-songs-confirm` (hu: "YouTube-azonosítók mentése ({{count}})"), `youtube-song-has-id` (hu: "Már van azonosítója"), `youtube-song-no-pair` (hu: "Nincs pár"), `youtube-songs-saved` (hu: "A YouTube-azonosítók mentve."), `youtube-songs-partly` (hu: "{{written}} mentve, {{skipped}} kihagyva (közben kitöltötték)."), `youtube-songs-save-failed` (hu: "A mentés nem sikerült."), `youtube-videos-search` (hu: "Videók keresése"). New block `ui.youtubeVideoPicker`: `title` (hu: "Videók: {{query}}"), `none` (hu: "Nincs találat a YouTube-on."), `already-in` (hu: "már a listában"), `add` (hu: "Hozzáadás ({{count}})"), `use` (hu: "Ezt használom"), `cancel` (hu: "Mégse"). In `page.track`: `youtube-search` (hu: "Videó keresése"), `youtube-already-filled` (hu: "A YouTube-link már ki van töltve, a találatokat csak felajánlom."). In `ui.artistForm`: `youtube-videos` (hu: "YouTube-videók"), `youtube-videos-help` (hu: "Soronként egy YouTube-link."), `youtube-videos-invalid` (hu: "Nem YouTube-videó: {{line}}"), `youtube-videos-search` (hu: "Videók keresése"). Source: `docs/ux/web/youtube.md` (the state tables). Done when `npx nx test core-i18n` passes (dictionary parity).

---

## Phase 2: Foundational (callable shell, client, types)

- [X] T009 [opus] Tests first, `apps/functions/src/youtube-client.spec.ts`: with a fake `fetch`, `createYoutubeClient({ apiKey, fetch })` calls `https://www.googleapis.com/youtube/v3/...` with `key=` and the parameters of research R1; `searchPlaylists` keeps only `OLAK5uy_` ids and fills `itemCount`/thumbnail from `playlists.list`; `playlistItems` follows `nextPageToken` and fills `durationMs` from `videos.list` (ISO 8601 `PT4M13S` → 253000); `searchVideos` returns ≤ 10 with `durationSec` and `year`; a 403 body `{ error: { errors: [{ reason: 'quotaExceeded' }] } }` throws `YoutubeRequestError` with `status 403`, `reason 'quotaExceeded'`; the key never appears in the error message. Fail first.
- [X] T010 [opus] Implement `apps/functions/src/youtube-client.ts` to pass T009 (pattern: `spotify-client.ts`; no Firebase import).
- [X] T011 [opus] Tests first, `apps/functions/src/youtube-lookup.spec.ts` (shell): `handleYoutubeLookup(data, deps)` calls `deps.requireCaller` with the permission of contract §Permission before parsing (album-match/album-apply/video-search+album → `updateAlbumEntity`, video-search+track → `updateTrackEntity`, video-search+artist → `updateArtistEntity`, unknown → `updateAlbumEntity`) and a rejected permission stops before any YouTube call; `parseYoutubeLookupRequest` enforces contract §Validation verbatim (`playlistId` `/^OLAK5uy_[A-Za-z0-9_-]{20,60}$/` at apply, `/^[A-Za-z0-9_-]{10,80}$/` as chosen candidate, `youtubeVideoId` `/^[A-Za-z0-9_-]{11}$/`, trimmed text ≤ 200, pairs 1…500) and throws `InvalidYoutubeRequest`; `mapYoutubeError` gives `resource-exhausted` for `quotaExceeded`/`dailyLimitExceeded`, `invalid-argument`, `not-found`, else `unavailable`, with fixed messages. Fail first. (AC-7, AC-8)
- [X] T012 [opus] Implement `apps/functions/src/youtube-lookup.ts` shell (types mirrored from contract, `YoutubeLookupDeps { requireCaller, youtube, tracks.ofAlbum, writer.write }`, permission choice, parser, error map, dispatch to kind handlers stubbed with `throw new Error('not implemented')` until US1–US3). Pass T011.
- [X] T013 [opus] `apps/functions/src/youtube.functions.ts`: `export const youtubeLookup = onCall({ secrets: [youtubeApiKey] }, …)` wiring real deps (`requireCaller(request, permission)`, `createYoutubeClient({ apiKey: youtubeApiKey.value(), fetch })`, `tracksOfAlbum` reading `track` where `albumUid ==` with `youtubeVideoId`, writer from T024), `HttpsError` passthrough, `logger.warn` with code and error class only (pattern `spotify.functions.ts`). Export it from `apps/functions/src/index.ts` beside `spotifyAlbum`. Done when tsc passes and `npx nx test functions` is green.
- [X] T014 [P] [opus] `libs/api/src/lib/domain/music/external/youtube-lookup.ts`: client mirror of the contract types and `YOUTUBE_LOOKUP_FUNCTION = 'youtubeLookup'`; export from the `external` index. Then tests first `libs/api/src/lib/core/youtube/youtube-lookup.client.spec.ts` and `youtube-lookup.client.ts` (`@Injectable({ providedIn: 'root' })`, `match$`, `apply$`, `searchVideos$` via `httpsCallable`, errors pass through unchanged; pattern `spotify-album.client.ts` without the token). Export from `libs/api` core index. Done when the spec passes with `npx jest -c libs/api/jest.config.ts youtube-lookup`.
- [X] T015 [P] [opus] Tests first then code: in `libs/api/src/lib/domain/music/album/youtube-link.ts` add `parseYoutubeVideoIdList(text): string[]` (one link or id per line, blanks skipped, deduplicated, order kept) and `invalidYoutubeVideoLines(text): string[]`; spec in `youtube-link.spec.ts`. Switch `libs/domain/music/album/src/lib/util/service/album-util.service.impl.ts` `youtubeVideosValidator` / `parseYoutubeVideoIds` (~lines 61-70) to use them with unchanged behaviour (its existing spec stays green).

**Checkpoint**: the callable exists with permission and errors; client and types are in place.

---

## Phase 3: User Story 1 — Fill the album's YouTube Music link (P1) 🎯 MVP

**Goal**: sure match fills the field, near match offers ≤ 5 candidates (AC-1, AC-2, AC-8).
**Independent test**: album without a link → button → field holds the playlist, nothing written.

- [X] T016 [US1] [opus] Tests first, `apps/functions/src/youtube-match.spec.ts`: `toAlbumCandidate` strips `Album - ` and ` - Topic`, passes `releaseDate: null`, `albumType: null`, `totalTracks: itemCount`; `matchYoutubeAlbum` → `matched` for same title+artist (Opeth – Orchid vs "Album - Orchid" / "Opeth - Topic"), `unsure` for "Orchid (Remastered)", `none` for another artist; `rankYoutubeCandidates` ≤ 5, best first, ≥ `UNSURE_SCORE`, url `https://music.youtube.com/playlist?list=<id>`. Fail first. (AC-1, AC-2)
- [X] T017 [US1] [opus] Implement `apps/functions/src/youtube-match.ts` importing from `./spotify-match` (research R2, R3); `spotify-match.ts` is not modified. Pass T016; `spotify-match.spec.ts` stays green.
- [X] T018 [US1] [opus] Tests first in `youtube-lookup.spec.ts` then implement the `album-match` kind in `youtube-lookup.ts`: chosen `playlistId` → no search, `matched`; else search → match; `songs` null without `albumUid` (songs come in US2). Fail first, then pass.
- [X] T019 [US1] [opus] Album layers (V): add `matchYoutube$(request)` to `libs/api/src/lib/domain/music/album/album-state.service.ts` and `album-data.service.ts` (abstract, beside `matchSpotify$`), implement in `libs/domain/music/album/src/lib/store/state/album-state.service.impl.ts` (pass-through) and `data/service/album-data.service.impl.ts` (`YoutubeLookupClient.match$`); test in `album-data.service.impl.spec.ts`.
- [X] T020 [US1] [opus] Tests first, `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.spec.ts`: `findOnYoutubeMusic` fills `youtubeMusic` with `https://music.youtube.com/playlist?list=<id>` on `matched` and marks the form dirty, never calls a save; filled field → message `ui.albumForm.youtube-music-already-filled`, no call; `unsure` → `candidates()` ≤ 5; `chooseYoutubeCandidate` fills, closing leaves the field; `none` → `…youtube-music-not-found`; `functions/resource-exhausted` → `…youtube-quota`; other error → `…youtube-error`; a second press while loading does nothing; `canSearchYoutube()` true for ADMIN or `updateAlbumEntity`. Fail first.
- [X] T021 [US1] [opus] Implement `album-youtube.service.ts` (form-scoped, research R9) reading `formGroup`/album from `AlbumFormService`; provide it in `AlbumFormComponent`; `AlbumFormService` gains only what the service needs to read (no YouTube logic). Pass T020; `album-form.service.spec.ts` stays green.
- [X] T022 [US1] [opus] Tests first then UI: in `album-form.component.html` beside the YouTube Music field (~line 218) an `@if (youtube.canSearchYoutube())` button with loading state, the message line, and an inline `<p-dialog>` of candidates (thumbnail, title, channel, item count, open link, "use" button), following the Spotify markup (~lines 160, 504-546); phone: icon-only button (`mc-phone-icon`), title attribute keeps the label. `album-form.component.spec.ts`: with a stubbed `AlbumYoutubeService`, the button is hidden without permission, pressing it calls `findOnYoutubeMusic`, candidates render ≤ 5 and "use" calls `chooseYoutubeCandidate`. (AC-1, AC-2 component level)

**Checkpoint**: US1 works with stubs; MVP.

---

## Phase 4: User Story 2 — Pair the album's songs (P1)

**Goal**: comparison window, confirmed write, no overwrite, skipped count (AC-3, AC-7).
**Independent test**: saved album → confirm → only ticked songs got an id.

- [X] T023 [US2] [opus] Tests first, `apps/functions/src/youtube-track-writer.spec.ts` (pattern `spotify-track-writer.spec.ts`): one transaction, `stamp()` on each written doc, one `touchCatalog(['track'])` when something was written, a song that got a `youtubeVideoId` meanwhile is not overwritten, returns the written count. Fail first.
- [X] T024 [US2] [opus] Implement `apps/functions/src/youtube-track-writer.ts` (`writeYoutubeTrackIds(database, writes)`, field `youtubeVideoId`; research R7). Pass T023.
- [X] T025 [US2] [opus] Tests first in `youtube-match.spec.ts` / `youtube-lookup.spec.ts`, then code: `pairYoutubeSongs(tracks, items)` — own songs only (`releaseUid` empty), sorted by `index`, via `matchTracks` with the YouTube id in the `spotifyTrackId` slot; `selectable` false with an existing id or no pair. `album-match` returns `songs` for a saved album. `album-apply` re-reads the playlist items and accepts a pair only when the track belongs to `albumUid`, has no `releaseUid`, no `youtubeVideoId`, and the video is a playlist item (data-model.md); the rest is `skipped`; a vanished playlist → `not-found`. Fail first, then pass.
- [X] T026 [US2] [opus] Album layers: `applyYoutubeTrackIds$` in the two abstract services and both impls; the data impl reloads the written tracks with `firestoreSync.readFromServer` like `applySpotifyTrackIds$` (`album-data.service.impl.ts` ~149-175); test in `album-data.service.impl.spec.ts`.
- [X] T027 [US2] [opus] Tests first in `album-youtube.service.spec.ts`, then code: after a match/choice on a saved album the song comparison opens with every selectable row ticked; `toggleYoutubeSong` ignores unselectable rows; `confirmYoutubeSongs` sends only ticked pairs, closes and shows `…youtube-songs-saved`, or `…youtube-songs-partly` with counts when `skipped > 0`, or `…youtube-songs-save-failed` keeping the ticks on error; an unsaved album never opens it.
- [X] T028 [US2] [opus] UI: songs `<p-dialog>` in `album-form.component.html` (pattern ~548-614): checkbox, number, our title → video title, "has id" / "no pair" rows disabled, confirm button with count and loading; phone: rows as cards. Component spec: renders rows, confirm calls the service.

**Checkpoint**: US1 + US2 cover the album playlist end to end.

---

## Phase 5: User Story 3 — Public videos for album, track and artist (P2)

**Goal**: multi-choice on album and artist, single choice on the track, no duplicates, no replace (AC-4, AC-5, AC-6, AC-7, AC-8).
**Independent test**: album already listing X → tick two others → field gains exactly those two.

- [X] T029 [US3] [opus] Tests first in `youtube-lookup.spec.ts`, then the `video-search` kind: query `artist [album] [track]`, ≤ 10 videos with id, title, channel, thumbnail, `durationSec`, `year`; permission by `target` (already in the shell — assert it here per target).
- [X] T030 [P] [US3] [opus] Tests first, `libs/ui/src/lib/youtube-video-picker/youtube-video-picker.component.spec.ts`, then `youtube-video-picker.component.{ts,html,scss}` (`mc-youtube-video-picker`, research R8): inputs `rows`, `mode: 'single' | 'multi'`, `loading`, `message`, `query`; outputs `confirm(ids: string[])`, `cancel()`; multi: checkboxes and "Hozzáadás (n)"; single: radio and "Ezt használom"; `alreadyIn` rows greyed with "már a listában" and not selectable; skeleton rows while loading; thumbnail from `i.ytimg.com`, row link opens `https://www.youtube.com/watch?v=<id>` in a new tab; export from `libs/ui` index. Row type extends `YoutubeVideoResult` via `import type`.
- [X] T031 [US3] [opus] Album: `searchYoutubeVideos$` in both abstract album services and impls; in `album-youtube.service.ts` (tests first in its spec) `searchYoutubeVideos()` builds rows with `alreadyIn` from the current `youtubeVideos` control (via `parseYoutubeVideoIdList`), `addYoutubeVideos(ids)` appends one link per line without duplicates, order kept, nothing saved; quota/none/error messages as US1. UI: "Videók keresése" button beside the YouTube videos field and the picker in multi mode; component spec covers button and confirm. (AC-4)
- [X] T032 [US3] [opus] Track: tests first in `apps/music-collection/src/app/data/track-details/track-details.repository.spec.ts` and a new `apps/music-collection/src/app/page/track/track-page.store.spec.ts`; add `searchYoutubeVideos$` to `TrackDetailsRepository` (calls `YoutubeLookupClient.searchVideos$` with `target: 'track'`) and `TrackDetailsEffect`; in `track-page.store.ts` a search action (artist, track, album names), picker rows, `chooseYoutubeVideo(id)` that fills the edited YouTube link only when it is empty (filled → `page.track.youtube-already-filled`, results still shown), quota/error messages, a second press while a search runs starts no second call (FR-011), `canSearchYoutube` = ADMIN or `updateTrackEntity` (the `UPDATE_PERMISSION` already in the store). UI in `track-page.component.{ts,html}`: button beside the YouTube link while editing, picker in single mode. (AC-5, AC-7)
- [X] T033 [US3] [opus] Artist model and util: tests first in `libs/domain/music/artist/src/lib/util/service/artist-util.service.impl.spec.ts`; add `youtubeVideoIds?: string[] | null` to `libs/api/src/lib/domain/music/artist/artist.ts`; in `artist-util.service.impl.ts` model→entity (`!== undefined` style, ~101-126), `createEntity`, `createFormGroup` (control `youtubeVideos`, one link per line, validator from `invalidYoutubeVideoLines`), `updateEntity`: missing field → `null`, saved as `string[] | null` from `parseYoutubeVideoIdList`. In `apps/functions/src/request-schema.ts` ARTIST (~83-101) add `youtubeVideoIds` as an optional string array (same shape as the album's at ~138-139). In `apps/music-collection/src/app/page/artist/artist.mapper.ts` `toArtistProfile` (~94) pass `youtubeVideoIds ?? null`, with a test in the new file `apps/music-collection/src/app/page/artist/artist.mapper.spec.ts`. The catalog bundle carries whole artist documents (`apps/functions/src/catalog-bundles.ts:456,606`), so no bundle code changes: prove the field reaches the stored document with a `request-schema` test (`youtubeVideoIds` accepted as a string array, rejected otherwise) in the new file `apps/functions/src/request-schema.spec.ts` (`isValidValue(schemaOf('artist')…)`; use the feature key `ENTITY_SCHEMAS` lists for the artist). (AC-6, FR-009)
- [X] T034 [US3] [opus] Artist layers and form: `searchYoutubeVideos$` in `libs/api/.../artist/artist-state.service.ts` and `artist-data.service.ts` and both impls (`target: 'artist'`); tests first in `artist-form.service.spec.ts`, then `artist-form.service.ts`: `canSearchYoutube` = ADMIN or `updateArtistEntity`, search on the artist name, rows with `alreadyIn`, append without duplicates, messages, a second press while a search runs starts no second call (FR-011); `artist-form.component.html`: the "YouTube-videók" textarea with help and invalid-line error, the search button, the picker in multi mode. (AC-6, AC-7)

**Checkpoint**: all three forms search; all ACs have code and tests.

---

## Phase 6: Polish & verification

- [X] T035 [sonnet] Run and record in `specs/138-youtube-kereses/verification-notes.md` (new file): `npx nx test functions`, `npx tsc -p apps/functions/tsconfig.app.json --noEmit`, `npx jest -c libs/api/jest.config.ts`, `npx jest -c libs/ui/jest.config.ts`, `npx jest -c libs/domain/music/album/jest.config.ts`, `npx jest -c libs/domain/music/artist/jest.config.ts`, `npx jest -c apps/music-collection/jest.config.ts src/app/page/track src/app/page/artist src/app/data/track-details`, `npx nx test core-i18n`, `npx nx run-many -t lint`, `npx nx build music-collection`, `npm run verify:csp`. Also note for AC-6 how the bundle carries the new artist field (whole documents, `catalog-bundles.ts:456,606`, plus the `request-schema` test of T033). Done when each command's pass/fail count is written down; report any failure, do not fix it.
- [X] T036 [sonnet] (AC-9) Run `tofu -chdir=infra/environments/dev plan` (read-only) and save the summary line and the list of changed resources to `specs/138-youtube-kereses/verification-notes.md`. Expected: `youtube.googleapis.com` in `google_project_service.enabled`, `google_secret_manager_secret.youtube_api_key` and its two IAM members; anything else is reported as drift, not applied. Do NOT run `tofu apply`.
- [X] T037 [opus] Write the PR description draft in `specs/138-youtube-kereses/pr.md`: summary, AC list, `Closes #138`, and the deploy order of `quickstart.md` §Deploy order (tofu apply → API key + `gcloud secrets versions add` → functions deploy → hosting), each marked as needing the maintainer.
- [X] T038 [opus] After the maintainer's deploy to dev only: capture the album form, candidates, songs and video picker screens (390×844 and 1280 wide, per `docs/ux/web/youtube.md`) and replace the hand drafts or link the captures; otherwise record in verification that the capture waits for the deploy.

---

## Dependencies & Execution Order

- Phase 0 → Phase 1 → Phase 2 → US1 → US2; US3 needs Phase 2 only (and T015 for the list parser), so it can run beside US1/US2 once the shell exists.
- Inside a story: tests → server → layers → form service → UI.
- T013 needs T024's writer signature: do T023–T024 right after T012 (before T013), even though they are listed under US2.
- T035–T037 after all stories; T038 only after a deploy approved by the maintainer.

## Parallel Opportunities

- Phase 1: T004, T005, T006, T007 together; T008 alone (three dictionaries).
- Phase 2: T014 and T015 beside T009–T013.
- US3: T030 (picker) beside T029; T033 beside T032.

## Implementation Strategy

1. Docs first (Phase 0), then setup and the shell.
2. MVP = US1: the album playlist search; demo with stubbed callable in component tests.
3. US2 adds the song pairing; US3 the video searches and the artist field.
4. Verification, then the maintainer decides on tofu apply and deploys.

## AC coverage

| AC | Tasks |
|---|---|
| AC-1 | T016–T022 |
| AC-2 | T016, T018, T020, T022 |
| AC-3 | T023–T028 |
| AC-4 | T030, T031 |
| AC-5 | T032 |
| AC-6 | T033, T034 |
| AC-7 | T011, T020, T029, T032, T034 |
| AC-8 | T009, T011, T020, T008 |
| AC-9 | T004, T005, T036, T037 |

---

## Phase 7: Convergence

- [X] T039 [P] [US2] [opus] [AC-3] When the album is saved and its `youtubeMusic` field already holds a valid `OLAK5uy_` playlist (read it with `parseYoutubePlaylistId` and check it with `isYoutubePlaylistId`, `libs/api/src/lib/domain/music/album/youtube-link.ts:56,82`; do not call `fillPlaylist`/`markFormChanged` when the answer's list is the same one) (manually pasted, or the songs dialog was closed earlier), `findOnYoutubeMusic` in `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.ts` (today it exits with `ui.albumForm.youtube-music-already-filled` at line ~103) must call `matchYoutube$` with that `playlistId` (no search, the field is not changed) and open the songs comparison; an unsaved album or a non-`OLAK5uy_` value keeps the current "already filled" message. Tests first in `album-youtube.service.spec.ts` (filled + saved → `matchYoutube$` called with `playlistId`, songs shown, field unchanged; filled + unsaved → message, no call). Done when `npx jest -c libs/domain/music/album/jest.config.ts` passes, per FR-004 (partial)
- [X] T040 [P] [US3] [opus] [AC-5] In `apps/music-collection/src/app/page/track/track-page.store.ts`, reset `youtubeSearching`, `youtubeRows`, `youtubeQuery`, `youtubePickerOpen` and `youtubeMessage` to their initial values when `loadTrack` switches to another `trackId` (next to the `saveError: null` reset, line ~327), and in `searchYoutubeVideos` drop a response that arrives after the track changed (compare the track id captured at the start with the current one; a dropped response does not open the picker and does not set a message). Tests first in `track-page.store.spec.ts` (state reset on track change; late response for the previous track ignored). Done when `npx jest -c apps/music-collection/jest.config.ts src/app/page/track` passes, per FR-007 (partial)
- [X] T041 [P] [US3] [opus] [AC-4] [AC-5] In `apps/functions/src/youtube-client.ts` `searchVideos` (the `search.list` call with `type: 'video'`, line ~304) add `videoEmbeddable: 'true'`, so the album, track and artist searches offer only videos that the embedded player (REQ-YT-007, #139) can play; extend `youtube-client.spec.ts` to assert the parameter. Done when `npx nx test functions --testFile=apps/functions/src/youtube-client.spec.ts` and `npx tsc -p apps/functions/tsconfig.app.json --noEmit` pass, per FR-006/FR-007/FR-008 (partial)
- [X] T042 [sonnet] [AC-7] In `docs/felhasznaloi/youtube.md` section "REQ-YT-008: Csak az admin keres" (line ~97), change the permissions sentence to the approved decision of 2026-12-28 (`issue-sync.md` Decisions 2): album `updateAlbumEntity`, track `updateTrackEntity`, artist `updateArtistEntity`; keep the rest of the paragraph and the Hungarian style. In the same task, also update the docs for T039 and T041 (docs first): (a) `docs/ux/web/youtube.md` album form state table, row "a mező már kitöltött": split it into two rows: saved album with a valid YouTube Music list → the button neither searches nor replaces, it opens the songs comparison for that list; unsaved album or a value that is not a YouTube Music list → the current message "A YouTube Music link már ki van töltve." (b) `docs/felhasznaloi/youtube.md` REQ-YT-003: add one sentence: if the field already holds the album's YouTube Music list, the button pairs the songs with that list without a new search. (c) REQ-YT-004: add that the search offers only videos that can be played in the embedded player (REQ-YT-005 refers to "ugyanabban az ablakban", so it inherits it); (d) `docs/technikai/architektura/youtube.md` section "A callable": the `video-search` kind asks `search.list` with `videoEmbeddable=true`, and `album-match` with a given `playlistId` does not search. Done when `grep -n "updateTrackEntity" docs/felhasznaloi/youtube.md` shows the REQ-YT-008 line, the section no longer says the track uses `updateAlbumEntity`, and `grep -n "videoEmbeddable" docs/technikai/architektura/youtube.md` shows the new line, per T001 / FR-010 / FR-004 / FR-006 (partial)

Phase 7 order: T042 first (docs first), then T039, T040 and T041 in parallel (different files).

---

## Phase 8: Convergence

- [X] T043 [sonnet] [AC-3] In `docs/technikai/architektura/youtube.md`, in the bullet around line 37 that says the matcher reads the YouTube playlist and its items, add one Hungarian sentence: the items of the list keep only the videos that `videos.list` returns (a deleted or private video, "Deleted video" / "Private video", drops out), and the remaining items are numbered again from 0 in their playlist order, so the positional pairing of `matchTracks` sees only playable videos. Keep the 120-column wrapping and run `npx prettier --check docs/technikai/architektura/youtube.md`. Done when `grep -n "Private video" docs/technikai/architektura/youtube.md` shows the sentence, per FR-004 (partial)
- [X] T044 [US2] [opus] [AC-3] In `apps/functions/src/youtube-client.ts` `playlistItems` (line ~243–296): after `videoDetails(…, 'contentDetails')`, keep only the items whose `videoId` is in the returned details (deleted and private items still carry a `resourceId.videoId`, but `videos.list` does not return them), and renumber `position` 0…n-1 in the original playlist order; the doc comment stays true. Tests first in `apps/functions/src/youtube-client.spec.ts` (`describe('playlistItems')`): a page with a private item between two videos → 2 items, positions 0 and 1, no private id; and in `apps/functions/src/youtube-lookup.spec.ts` a case that an `album-apply` pair pointing at an id that `playlistItems` no longer returns is skipped. Done when `npx nx test functions` and `npx tsc -p apps/functions/tsconfig.app.json --noEmit` pass, per FR-004/FR-005 (partial)

Phase 8 order: T043 first (docs first), then T044.

---

## Phase 9: Convergence

Design for T046–T047, read before starting: the playlist keeps **every** entry, so `matchTracks` sees the true count
and positions; unplayable entries are placeholders whose matches are dropped afterwards. This replaces the T044
renumbering. Nothing changes in the callable's request/response contract.

- [X] T045 [sonnet] [AC-1] [AC-3] Docs first, Hungarian, 120-column wrapping, then `npx prettier --check` on each file: (a) `docs/technikai/architektura/youtube.md`, bullet "**A döntés:**" (~line 39–42): replace the sentence added in T043 (starts "A lista elemei közül csak azok maradnak…") with: the list keeps every entry, a deleted or private video ("Deleted video", "Private video") stays in its place as not playable, so `matchTracks` sees the album's true length and positions; a song paired with such an entry gets no pair, and `album-apply` accepts only playable videos. (b) Same file, section "A callable": add that in `album-match` a failure while reading the songs after a sure match does not lose the match: the answer carries the playlist with `songs: null`. (c) `docs/ux/web/youtube.md` album form state table: add two rows — "mentett album, nincs saját szám" → "Az albumnak nincs saját száma, amit párosítani lehetne." (the list is still filled); "a lista bekerült, a számok olvasása nem sikerült" → "A lista bekerült, de a számokat nem sikerült beolvasni. Nyomd meg újra a párosításhoz." Done when `grep -n "nem lejátszható\|nem játszható" docs/technikai/architektura/youtube.md`, `grep -n "songs: null" docs/technikai/architektura/youtube.md` and `grep -n "nincs saját száma" docs/ux/web/youtube.md` each show a line, per FR-004 / FR-012 (partial)
- [X] T046 [P] [US2] [opus] [AC-1] [AC-3] Functions. (1) `apps/functions/src/youtube-client.ts`: `YoutubePlaylistItem` becomes `{ videoId: string | null; title; position; durationMs; playable: boolean }`; `playlistItems` keeps every entry of every page (an entry without `resourceId.videoId` has `videoId: null`), sorts by the playlist `position`, does not renumber, and sets `playable = !!videoId && details.has(videoId)` (`videoDetails` is asked only for the non-null ids). (2) `apps/functions/src/youtube-match.ts` `pairYoutubeSongs`: pass every item to `matchTracks`, an unplayable one as `{ id: \`unplayable:${position}\`, name: '', durationMs: null, … }`; drop a match whose item is not playable (the song gets `video: null`, not selectable); `toTrack` keeps `trackNumber = position + 1`. (3) `apps/functions/src/youtube-lookup.ts`: in `album-apply` `inPlaylist` holds only playable ids, and "no playable item" throws `YoutubePlaylistNotFound` like the empty list; in `matchYoutubeAlbumRequest`, on the **search** path's matched branch only, catch a failure of `songsOf` and answer `songs: null` (the request-`playlistId` path still fails as today). Tests first: `youtube-client.spec.ts` (replace the T044 test: a private entry between two videos and an entry without videoId → 4 items, original positions, `playable` false for both, `videos.list` asked only for the 3 ids; update the first `playlistItems` test, whose "Deleted video" entry is now kept), `youtube-match.spec.ts` (10 own songs, list of 10 with item 7 private, a song whose title differs slightly but has the same length → still paired by position; the song at the private slot gets no pair), `youtube-lookup.spec.ts` (`album-apply` skips a pair pointing at an unplayable id; all-unplayable list → `not-found`; search-path sure match whose `playlistItems` rejects → `status: 'matched'`, `playlistId` set, `songs: null`). Done when `npx nx test functions` and `npx tsc -p apps/functions/tsconfig.app.json --noEmit` pass, per FR-002/FR-004/FR-005 (contradicts)
- [X] T047 [P] [US2] [opus] [AC-1] [AC-3] [AC-8] Client, in `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.ts`: when the comparison for a saved album comes back with `songs: []`, set the message `ui.albumForm.youtube-songs-none` (no dialog); when a sure match on a saved album comes back with `songs: null` (the server could not read the songs), keep the filled field and set `ui.albumForm.youtube-songs-retry` (pressing the button again pairs with the filled list, T039). Apply it in one place that both `findOnYoutubeMusic` and `pairSongsWith` use. Add the two keys to `libs/core/i18n/assets/i18n/{hu,en,de}.json` next to `youtube-songs-title` (hu: "Az albumnak nincs saját száma, amit párosítani lehetne." / "A lista bekerült, de a számokat nem sikerült beolvasni. Nyomd meg újra a párosításhoz."; en and de with the same meaning). Tests first in `album-youtube.service.spec.ts` (empty songs → message, no songs; saved + matched + `songs: null` → field filled, retry message; unsaved + matched + `songs: null` → no message). Done when `npx jest -c libs/domain/music/album/jest.config.ts` and `npx nx test core-i18n` pass, per FR-004/FR-012 (partial)

Phase 9 order: T045 first (docs first), then T046 and T047 in parallel (different files).

---

## Phase 10: Convergence

- [X] T048 [US2] [opus] [AC-3] [AC-4] In `apps/functions/src/youtube-client.ts`, drop `maxResults` from the two id-based requests: `videoDetails` → `get('videos', { part, id, maxResults })` (line ~188) and the item counts of `searchPlaylists` → `get('playlists', { part: 'contentDetails', id, maxResults })` (line ~234). The YouTube Data API documents `maxResults` as not supported together with `id`; the batches of 50 ids (`chunks(ids, PAGE_SIZE)`) already bound the size. Keep `maxResults` on `search` and `playlistItems`, where it is supported. Tests first in `apps/functions/src/youtube-client.spec.ts`: in the `searchPlaylists` test assert `playlists.searchParams.has('maxResults')` is false, and in the `playlistItems` and `searchVideos` tests assert the same for the `videos` call. Done when `npx nx test functions` and `npx tsc -p apps/functions/tsconfig.app.json --noEmit` pass, per FR-004 / FR-006 / plan: YouTube Data API v3 (contradicts)

---

## Phase 11: Convergence

- [X] T049 [US1] [opus] [AC-1] In `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.ts` `findOnYoutubeMusic`, after `matchYoutube$` answers (line ~138–145), read the `youtubeMusic` control again: if it is no longer empty (the admin typed or pasted a link while the search ran), do not call `fillPlaylist`, do not open the songs comparison and show no candidates; set `ui.albumForm.youtube-music-already-filled` instead. The empty-field path is otherwise unchanged. Tests first in `album-youtube.service.spec.ts`: a pending `matchYoutube$` (a `Subject`), the field is set to another link before the answer arrives, the answer is `matched` with songs → the field keeps the pasted link, `form.markFormChanged` is not called, no songs, the already-filled message; and the same with an `unsure` answer → no candidates. Done when `npx jest -c libs/domain/music/album/jest.config.ts` passes, per FR-002 (contradicts)

---

## Phase 12: Convergence

Design: the field cannot change while a YouTube Music call runs, so no answer can land on a different list. The
candidates and songs dialogs are already modal (`album-form.component.html:697,760`), which closes the rest of the
window. `readonly`, not `disabled`: a disabled control drops out of `formGroup.value`.

- [X] T050 [sonnet] [AC-1] [AC-3] Docs first. In `docs/ux/web/youtube.md`, album form state table, row "keresés" (today: "a gomb töltésjelzővel, újabb kattintás addig nem indít keresést"), add that the YouTube Music field cannot be edited until the answer arrives (Hungarian, same style, e.g. "…, a YouTube Music-mező addig nem szerkeszthető"). Run `npx prettier --write docs/ux/web/youtube.md` and check that only that table changed. Done when `grep -n "nem szerkeszthető" docs/ux/web/youtube.md` shows the row, per FR-002 (partial)
- [X] T051 [US1] [opus] [AC-1] [AC-3] In `libs/domain/music/album/src/lib/form/component/album-form.component.html`, give the `#youtube-music` input `[readonly]="youtube.loading()"` (and `[attr.aria-busy]="youtube.loading()"`); do not disable the control. Tests first in `album-form.component.spec.ts`, `describe('AlbumFormComponent: YouTube search (#138)')`: with the stubbed service's `loading` signal true the input has the `readonly` property and the form value still contains `youtubeMusic`; with `loading` false it is editable. Done when `npx jest -c libs/domain/music/album/jest.config.ts` and `npx nx lint domain-album` pass, per FR-002 / FR-004 (contradicts)

Phase 12 order: T050 first (docs first), then T051.

---

## Phase 13: Convergence

- [X] T052 [P] [US1] [opus] [AC-1] In `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.ts` `findOnYoutubeMusic`, after `matchYoutube$` answers, look up `this.control('youtubeMusic')` again (`AlbumFormService.init$` rebuilds the form group on every `combineLatest` emission, `album-form.service.ts:585`) and do both the "filled meanwhile" check and the fill on that current control; if there is no control any more, drop the answer. Tests first in `album-youtube.service.spec.ts`: while `matchYoutube$` is pending, `form.currentFormGroup` starts returning a new `FormGroup` whose `youtubeMusic` holds a link → the answer does not overwrite it and shows the already-filled message; with a new, empty form group the match fills the **new** group's control. Done when `npx jest -c libs/domain/music/album/jest.config.ts` passes, per FR-002 (contradicts)
- [X] T053 [P] [US2] [opus] [AC-3] In `libs/domain/music/album/src/lib/data/service/album-data.service.impl.ts` `applyYoutubeTrackIds$` (line ~205), a failed read-back of the tracks after a successful write must not turn the result into an error: wrap `from(this.refreshTracks(request.pairs))` with `catchError(() => of(undefined))` (log with `console.error`) and still `map(() => response)`. Tests first in `album-data.service.impl.spec.ts` (the YouTube describe, where `readFromServer` is mocked): `readFromServer` rejects after `apply$` returned `{ written: 2, skipped: 0 }` → the observable emits that response and completes, no error. Done when `npx jest -c libs/domain/music/album/jest.config.ts` passes, per FR-005 (contradicts)

Phase 13 order: T052 and T053 in parallel (different files). No docs change: FR-002 and FR-005 already describe the behaviour.
