# Verification: YouTube search on the album, track and artist forms — issue #138 — 138-youtube-kereses @ 91f0eeb9 — 2026-12-29

**Result**: READY FOR PR (9 ✅ · 0 ⚠️ · 0 ❌)

This is the eighth run, after Phase 13 (T052–T053). Results without the Nx cache:

- the unit suite passes in all 35 projects
- `nx test functions` passes 916/916
- `nx build music-collection` passes, with only the known SCSS budget warnings on other files
- `npm run verify:csp` passes

The code has no open gap. The two findings of this review are recorded as known limitations, as the maintainer
decided on 2026-12-29.

The deploy to dev followed on 2026-12-29, step by step with the maintainer's approval (`verification-notes.md`):
`tofu apply`, the API key as version 1 of `YOUTUBE_API_KEY`, the functions `youtubeLookup` and `decideRequest`, and
hosting. With that AC-9 is met. The maintainer decided to close the verification without screen captures (T038).

## Acceptance criteria

| AC   | criterion                                                                                                | verdict | evidence                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---- | -------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-1 | An unambiguous `OLAK5uy_` match fills the empty field and writes nothing before saving                   | ✅      | `youtube-match.spec.ts`, `album-youtube.service.spec.ts` (32 tests) and `album-form.component.spec.ts` pass. Code: `youtube-match.ts:60` and `album-youtube.service.ts`. A failed song read after a sure match keeps the match (`songs: null`, `youtube-lookup.ts` matched branch), and the form asks for a retry (T046, T047)                                                                                                  |
| AC-2 | Up to 5 candidates; only the chosen one is used                                                          | ✅      | Same specs, all passing. Code: `youtube-match.ts:72` and `album-youtube.service.ts` `chooseYoutubeCandidate`                                                                                                                                                                                                                                                                                                                    |
| AC-3 | Song pairing is written only after confirmation, never over a filled id; skipped songs are counted       | ✅      | `youtube-match.spec.ts`, `youtube-track-writer.spec.ts`, `youtube-lookup.spec.ts` and `album-youtube.service.spec.ts` pass. Unplayable entries keep their place as placeholders. A song at their slot gets no pair, and the positional pass still runs: the test with 10 songs and item 7 private passes. `album-apply` accepts only playable ids. An empty `songs` answer shows `ui.albumForm.youtube-songs-none` (T046, T047) |
| AC-4 | Album video search is multi-select and appends without duplicates                                        | ✅      | `album-youtube.service.spec.ts`, `youtube-video-picker.component.spec.ts` and `youtube-client.spec.ts` pass. The search asks with `videoEmbeddable: 'true'` (`youtube-client.ts:306`)                                                                                                                                                                                                                                           |
| AC-5 | Track video search is single-select and keeps a filled id                                                | ✅      | `track-page.store.spec.ts` passes (13 tests, 2 of them new in T040). Changing the track clears the state, and a late answer is dropped (`track-page.store.ts`, `youtubeSearchReset` / `moved()`)                                                                                                                                                                                                                                |
| AC-6 | Artist "YouTube videos" field: validated, `null` on older artists, carried by the bundle                 | ✅      | `artist-util.service.impl.spec.ts`, `artist-youtube.service.spec.ts`, `artist.mapper.spec.ts` and `request-schema.spec.ts` pass. The bundle carries whole documents (`catalog-bundles.ts:456,606`)                                                                                                                                                                                                                              |
| AC-7 | The permission for each target, with the buttons hidden for anyone who lacks it                          | ✅      | `youtube-lookup.spec.ts`, `album-youtube.service.spec.ts`, `track-page.store.spec.ts` and `artist-youtube.service.spec.ts` pass. Code: `youtube-lookup.ts:241`                                                                                                                                                                                                                                                                  |
| AC-8 | Searches run on button press only; quota, no-match and error messages; the button works again afterwards | ✅      | `youtube-lookup.spec.ts`, `youtube-client.spec.ts` and `album-youtube.service.spec.ts` pass. Code: `youtube-lookup.ts:198`                                                                                                                                                                                                                                                                                                      |
| AC-9 | Tofu adds the secret and the API; the deploy order is written down                                       | ✅      | The dev `tofu apply` added exactly the 4 expected resources, and the plan afterwards shows "No changes" (`verification-notes.md`). The deploy order is in `pr.md` and was followed in dev: apply → key → functions → hosting                                                                                                                                                                                                    |

The test runs, all at `105d9c0f` and without the Nx cache:

- `nx run-many -t test --exclude=firestore-rules,functions`: 35 projects green.
- `nx test functions`: 909/909.
- Lint is clean on `domain-album` and `music-collection`, and on the changed `youtube-client` files.
- The functions `tsc` passes.

## Docs

| requirement                        | verdict | evidence / gap                                                                                                                                             |
| ---------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REQ-YT-001                         | ✅      | Same evidence as AC-1                                                                                                                                      |
| REQ-YT-002                         | ✅      | Same evidence as AC-2                                                                                                                                      |
| REQ-YT-003                         | ✅      | Same evidence as AC-3. The architecture doc and the UX states describe the placeholders, the empty song list and the retry (T045)                          |
| REQ-YT-004                         | ✅      | "Only videos the embedded player can play" is in the doc and in the code (T041)                                                                            |
| REQ-YT-005                         | ✅      | Same evidence as AC-5                                                                                                                                      |
| REQ-YT-006                         | ✅      | The field and the search. The artist page's "Videos" section is #139's work, and the requirement says so                                                   |
| REQ-YT-008                         | ✅      | The text now says album `updateAlbumEntity`, track `updateTrackEntity`, artist `updateArtistEntity` (`docs/felhasznaloi/youtube.md:99`), matching the code |
| REQ-YT-009                         | ✅      | Same evidence as AC-8                                                                                                                                      |
| Screens (`docs/ux/web/youtube.md`) | ✅      | The state table is updated, including the split "filled field" row. No captures: the maintainer closed the verification without them (T038)                |

- **Deviation lines:** none names #138.
- **Docs on the branch:** three files, `docs/felhasznaloi/youtube.md`, `docs/technikai/architektura/youtube.md` and `docs/ux/web/youtube.md`.
- **Undocumented behaviour:** none.

## Regressions

| test                                            | baseline | now                                                                                                                      |
| ----------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| `npx nx test functions`                         | 847/847  | 916/916                                                                                                                  |
| `jest libs/domain/music/album`                  | 91/91    | 132/132                                                                                                                  |
| `jest libs/domain/music/artist`                 | 88/88    | 103/103                                                                                                                  |
| `jest apps/music-collection src/app/page/track` | 7/7      | green (27/27 together with track-details)                                                                                |
| `jest apps/music-collection src/app/shared`     | 265/265  | green, inside the full unit suite                                                                                        |
| `nx run-many -t lint`                           | —        | Unchanged since the last run: only `functions:lint` fails, and only on the gitignored, stale `apps/functions/lib/*.d.ts` |

No regressions.

## Constitution

Nothing changed since the last run, and there is no ❌.

- **IV:** all 24 commit subjects end with `(#138)`.
- **VIII:** no apply and no deploy were run.
- **XIII:** the functions import nothing from `libs/`.
- **XII:** still ⚠️, because of the stale functions build output, which is not this branch's issue.

## Code review

The seventh review's findings are fixed:

- After the answer, the field is looked up again on the current form (T052).
- A failed read-back after a successful write still reports success (T053).

The eighth `/code-review high` run, on `dev...HEAD`, reported two findings. Both are narrow timing cases while a call of
about one second runs, and the Spotify search has the same pattern.

On 2026-12-29 the maintainer decided that from this round on, only real bugs are fixed. Edge cases and patterns that
already exist elsewhere are recorded. These two are therefore known limitations, not blocking findings.

## Known limitations

1. **Moving to another album while a search runs.**
    - Where: `album-youtube.service.ts:145` and `:249`.
    - What happens: if the admin moves from album A's edit page to album B's during the call, the answer can land in B's form. The component is reused through `switchMap` on the route params.
    - Possible fix: keep `savedAlbumUid()` from before the call and drop the answer if it changed, as `TrackPageStore`'s `moved()` does. Use the same uid in `confirmYoutubeSongs`.
2. **A form rebuild during the pairing that follows a candidate choice.**
    - Where: `album-youtube.service.ts:214`.
    - What happens: `AlbumFormService.init$` rebuilds the form from the saved entity when the artist search result emits, for example while the admin types in the artist field. The songs dialog of the chosen list still opens.
    - This rebuild discards every unsaved edit on the form, which is pre-existing behaviour of the album form.
    - Possible fix: after the answer, compare the field's list with `playlistId`.

The two fixes are small, and together with the same pattern in the Spotify search they fit one follow-up ticket.

The repeated nit is unchanged: `album-apply` uses `updateAlbumEntity`, which follows the approved AC-7.

## Open items

- **Deployed to dev** on 2026-12-29 (apply, key, functions, hosting). Prod is not deployed; it follows the same order in `pr.md`.
- **Manual check:** a track video was seen playing through the deployed callable. The other live checks (album match with songs, video search, artist field saved and reopened) were not reported back; the unit tests cover them.
- **No screen captures**, by the maintainer's decision.
- **Follow-up issue to open:** the video as a source of the same player (one control, the track's name instead of "Video N"), and the album's YouTube panel only with a YouTube Music list.
- **Optional:** a follow-up ticket for the known limitations, covering the YouTube search and the Spotify search together.
- No tasks are unticked. The issue has not changed since the spec.

## PR summary

The draft is in [pr.md](./pr.md).

Editors no longer have to copy YouTube links by hand:

- The album form finds the YouTube Music playlist and pairs its videos with the songs after a confirmation. It does this with the list already in the field, too.
- The album form also has a multi-select video search, and the search offers only videos that can be embedded.
- The track page has a single-select video search, and its state is cleared when the track changes.
- The artist form gets a validated "YouTube videos" field with a search on the artist's name.

Everything goes through one callable, `youtubeLookup`. It checks the permission for each target, maps errors to fixed messages, and keeps the key in Secret Manager.

| AC   | verdict                          |
| ---- | -------------------------------- |
| AC-1 | ✅                               |
| AC-2 | ✅                               |
| AC-3 | ✅                               |
| AC-4 | ✅                               |
| AC-5 | ✅                               |
| AC-6 | ✅                               |
| AC-7 | ✅                               |
| AC-8 | ✅                               |
| AC-9 | ✅ (applied and deployed in dev) |

Closes #138
