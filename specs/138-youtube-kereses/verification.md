# Verification: YouTube search on the album, track and artist forms — issue #138 — 138-youtube-kereses @ 18c0ccf8 — 2026-12-29
**Result**: GAPS  (6 ✅ · 3 ⚠️ · 0 ❌)

Two kinds of gaps keep this from READY FOR PR:

- The code review found 3 important bugs.
- Under the docs-first profile, two items are still missing. The REQ-YT-008 text is out of date, and the
  screens have not been captured again because that needs a deploy.

None of the AC tests fail.

## Acceptance criteria

| AC | criterion | verdict | evidence |
|---|---|---|---|
| AC-1 | An unambiguous `OLAK5uy_` match fills the empty YouTube Music field and writes nothing before saving | ✅ | `youtube-match.spec.ts`, `album-youtube.service.spec.ts` and `album-form.component.spec.ts` pass. Code: `youtube-match.ts:60` (`matchYoutubeAlbum`) and `album-youtube.service.ts:103` (a filled field is kept) |
| AC-2 | Up to 5 candidates are shown; only the chosen one is used | ✅ | Same specs, all passing. Code: `youtube-match.ts:72` (`rankYoutubeCandidates`, at most 5) and `album-youtube.service.ts:119` |
| AC-3 | Song pairing is written only after confirmation, never over a filled id; skipped songs are counted | ⚠️ | `youtube-match.spec.ts`, `youtube-track-writer.spec.ts` and `youtube-lookup.spec.ts` pass. Code: `youtube-lookup.ts:392` (`album-apply`), `youtube-match.ts:112` and `album-youtube.service.ts:203`. **However**, on a saved album whose field is already filled, the pairing cannot be reached at all (review finding 1) |
| AC-4 | Album video search is multi-select and appends without duplicates | ✅ | `album-youtube.service.spec.ts` and `youtube-video-picker.component.spec.ts` pass. Code: `album-youtube.service.ts:307` |
| AC-5 | Track video search is single-select and keeps a filled id | ⚠️ | `track-page.store.spec.ts` passes. Code: `track-page.store.ts:794`. **However**, the search results carry over to the next track (review finding 3) |
| AC-6 | Artist "YouTube videos" field: validated, `null` on older artists, carried by the bundle | ✅ | `artist-util.service.impl.spec.ts`, `artist-youtube.service.spec.ts`, `artist.mapper.spec.ts` and `request-schema.spec.ts` pass. Code: `artist-util.service.impl.ts:32-41` and `request-schema.ts:113`. The bundle carries whole documents (`catalog-bundles.ts:456,606`) |
| AC-7 | The permission for each target, with the buttons hidden for anyone who lacks it | ✅ | `youtube-lookup.spec.ts`, `album-youtube.service.spec.ts`, `track-page.store.spec.ts` and `artist-youtube.service.spec.ts` pass. Code: `youtube-lookup.ts:241` (`youtubeLookupPermission`) and `album-youtube.service.ts:63` |
| AC-8 | Searches run on button press only; quota, no-match and error messages; the button works again afterwards | ✅ | `youtube-lookup.spec.ts`, `youtube-client.spec.ts` and `album-youtube.service.spec.ts` pass. Code: `youtube-lookup.ts:198` (`mapYoutubeError`). The messages exist in hu, en and de |
| AC-9 | Tofu adds the secret and the API; the deploy order is written down | ⚠️ | The dev `tofu plan` adds exactly the 4 expected resources and shows no drift (`verification-notes.md`). Code: `infra/environments/dev/main.tf:120-155`. The deploy order is in `pr.md`. **However**, `tofu apply` has not run yet, so the criterion is checked only in the plan |

AC-9's verdict is ⚠️ because the method agreed for it is a manual check, which can only be completed after the apply.

The test runs:

- The functions tests and the jest projects named in the ACs ran in T035 at `85157523`. The commit after it, `18c0ccf8`, changes only the docs. Results: functions 909/909, api 147, ui 126, album 125, artist 103, app paths 27.
- The full unit suite (`nx run-many -t test --exclude=firestore-rules,functions`) ran again now: 35 projects green.

## Docs

| requirement | verdict | evidence / gap |
|---|---|---|
| REQ-YT-001 | ✅ | Same evidence as AC-1 |
| REQ-YT-002 | ✅ | Same evidence as AC-2 |
| REQ-YT-003 | ⚠️ | Same evidence as AC-3. Review finding 1 applies: on an album that already has a link, the pairing cannot be reached |
| REQ-YT-004 | ✅ | Same evidence as AC-4. The picker shows the thumbnail, title, channel and length |
| REQ-YT-005 | ⚠️ | Same evidence as AC-5. Review finding 3 applies: the state carries over between tracks |
| REQ-YT-006 | ✅ | The field and the search. The "Videos" section on the artist page is #139's work, and the requirement says so (`docs/felhasznaloi/youtube.md:77`) |
| REQ-YT-008 | ❌ (docs) | The requirement text (`docs/felhasznaloi/youtube.md:97`) still says the track uses `updateAlbumEntity`. On 2026-12-28 the decision was `updateTrackEntity`, which is what the code does and what the architecture doc already says. Only the user-facing requirement was never updated |
| REQ-YT-009 | ✅ | Same evidence as AC-8 |
| Screens (`docs/ux/web/youtube.md`) | ⚠️ | These need to be captured again from the implemented app, and the server changed, so that needs a deploy. Not done (T038) |

- **Deviation lines:** none names #138.
- **Docs on the branch:** `git diff dev...HEAD -- docs/` touches `docs/felhasznaloi/youtube.md` and `docs/technikai/architektura/youtube.md`.
- **Undocumented behaviour:** none.

## Regressions

| test | baseline | now |
|---|---|---|
| `npx nx test functions` | 847/847 | 909/909 |
| `jest libs/domain/music/album` | 91/91 | 125/125 |
| `jest libs/domain/music/artist` | 88/88 | 103/103 |
| `jest apps/music-collection src/app/page/track` | 7/7 | green (27/27 together with the artist and track-details paths) |
| `jest apps/music-collection src/app/shared` | 265/265 | green, inside the full unit suite (35 projects, exit 0) |
| `nx run-many -t lint` | — (not in the baseline) | 37/38 projects pass. `functions:lint` fails only on the gitignored, stale `apps/functions/lib/*.d.ts` build output; `eslint apps/functions/src` has 0 errors. Not a regression of this branch |

No regressions.

## Constitution

| principle | verdict | note |
|---|---|---|
| I. Approved ACs | ✅ | Approved on 2026-12-28 (`issue-sync.md`) |
| II. Root cause | ✅ | No workaround |
| III. A test proves the change | ✅ | Every AC has a passing test. AC-9 has a recorded `tofu plan` |
| IV. Ticket | ✅ | All 12 commit subjects end with `(#138)` |
| V–VII. Layers, chain, store logic | ✅ | Album and artist go store → data service → `YoutubeLookupClient`. Track goes store → effect → repository → client. The logic is in the form-scoped services and the store, not in the components |
| VIII. No deploy | ✅ | No apply and no deploy were run; the plan was read-only |
| IX–X. Library boundaries | ✅ | Lint is clean on every touched lib |
| XII. Checks before review | ⚠️ | Unit tests, `verify:csp` and the build pass. The lint fails only on the stale functions build output, see above. `test:rules` did not run, and no rules changed |
| XIII. Functions on their own | ✅ | No `libs/` import under `apps/functions/src/youtube*` |
| XIV. Rules with a test | ✅ (n/a) | No rules changed |
| XV. CSP | ✅ | `i.ytimg.com` is already in `img-src`. The `www.youtube.com` links open in a new tab and fetch nothing. `verify:csp` passes |
| XVII. Writes through wrappers | ✅ | Server-side writes use `stamp` and `touchCatalog` (`youtube-track-writer.ts:47,53`). The client writes the artist and album fields through the existing save path |
| XX. AI gateway | ✅ (n/a) | No model call |

## Code review

`/code-review high` on `dev...HEAD` reported 3 findings. All three are **important**, and I confirmed each one in the code:

1. **Pairing cannot be reached when the link is filled.**
   - Where: `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.ts:103`
   - What happens: a saved album may already have its YouTube Music field filled, either by hand or because the admin closed the songs dialog once. In that case the button exits with "already filled", and the track pairing cannot be reached any other way.
   - Fix: when the field holds a valid `OLAK5uy_` list and the album is saved, call `matchYoutube$` with that `playlistId`. That call does not search and does not change the field. Then open the comparison.
2. **The video search offers videos that cannot be embedded.**
   - Where: `apps/functions/src/youtube-client.ts:304`
   - What happens: the `search.list` request has no `videoEmbeddable: 'true'`. A video saved this way can later fail in the embedded player with error 101/150.
   - Fix: add the parameter, or filter on `status.embeddable` from `videos.list`.
3. **The search state carries over to the next track.**
   - Where: `apps/music-collection/src/app/page/track/track-page.store.ts:327`
   - What happens: `loadTrack` resets only `saveError`, not the `youtube*` state, and a late response is not discarded. If the admin moves to the next track while a search is running, the picker opens on track B with track A's results, and the chosen video goes into B's field.
   - Fix: reset the `youtube*` state when the track changes, and drop a response whose `trackId` is no longer current.

## Open items

- The three review findings above.
- REQ-YT-008 needs its text corrected to say the track uses `updateTrackEntity`.
- The screen captures and the manual check on dev wait for the deploy (tofu apply → API key → functions → hosting), which needs the maintainer.
- T038 is ticked but its captures are not done, because the deploy has not happened.
- `apps/functions/lib` is stale build output and makes `functions:lint` fail. Not this branch's issue, but it is worth rebuilding or deleting it locally.
- No unticked tasks. The issue has not changed since the spec (last update 2026-12-27, no comments).

## PR summary

The draft is in [pr.md](./pr.md). Update it once the gaps above are closed.

Editors no longer have to copy YouTube links by hand:

- The album form finds the YouTube Music playlist, pairs its videos with the songs after a confirmation, and offers a multi-select video search.
- The track page has a single-select video search.
- The artist form gets a validated "YouTube videos" field with a search on the artist's name.

Everything goes through one callable, `youtubeLookup`. It checks the permission for each target, maps errors to fixed messages, and keeps the key in Secret Manager.

| AC | verdict |
|---|---|
| AC-1 | ✅ |
| AC-2 | ✅ |
| AC-3 | ⚠️ (review finding 1) |
| AC-4 | ✅ |
| AC-5 | ⚠️ (review finding 3) |
| AC-6 | ✅ |
| AC-7 | ✅ |
| AC-8 | ✅ |
| AC-9 | ⚠️ (plan only, not yet applied) |

Closes #138
