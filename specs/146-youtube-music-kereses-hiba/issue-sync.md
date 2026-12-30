# Issue sync: #146 "A YouTube Music-keresés nem találja meg az albumot" — dev @ b8000cfb — 2026-12-30

**Summary**: 4 ✅ · 1 ⚠️ · 0 ❌ · baseline green

## Current-state claims

| #   | Claim                                                                                                                            | Status     | Evidence / correction                                                                                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | The search is `search.list`, `type: 'playlist'`, `q: "<artist> <album>"`, at most 10 results, and only `OLAK5uy_` lists are kept | ✅         | `apps/functions/src/youtube-client.ts:14` (`SEARCH_LIMIT = 10`), `:207-220`; the query is built in `youtube-lookup.ts:431`                                                                                                                                                                                                                           |
| C2  | After that, `matchYoutubeAlbum` decides                                                                                          | ✅         | `youtube-match.ts:60-69`. It compares the list title (with the `Album - ` prefix removed) and the channel name (with the ` - Topic` suffix removed) with the album through the Spotify rules (`matchAlbum`, `scoreAlbumCandidate`). Below `UNSURE_SCORE` nothing is offered                                                                          |
| C3  | The message "A YouTube Musicban nincs ilyen album."                                                                              | ✅         | `status: 'none'` (`youtube-lookup.ts:462-468`) → `album-youtube.service.ts:159`. It comes from a successful answer, not from an error                                                                                                                                                                                                                |
| C4  | On dev the call succeeded                                                                                                        | ✅         | The Cloud Run logs of `youtubelookup` show 200 for every call on 2026-12-30 (08:48–09:06). It was a real "nothing found", not a failure                                                                                                                                                                                                              |
| C5  | Root cause                                                                                                                       | ⚠️ unknown | Three possibilities, which the code alone cannot tell apart: (a) the search does not return the album's `OLAK5uy_` list; (b) it returns it, but not among the first 10; (c) it returns it, but the title or channel scores below `UNSURE_SCORE` (for example a channel name that is not "<artist> - Topic"). It needs a measurement with the API key |

## Tasks

| #   | Task                                                                                      | Status |
| --- | ----------------------------------------------------------------------------------------- | ------ |
| T1  | Find and record the root cause, with measured data                                        | ⬜     |
| T2  | Fix according to the root cause; with (a), the Q-YT-002 b) route (Topic channel releases) | ⬜     |
| T3  | Regression test with the measured answer                                                  | ⬜     |
| T4  | Hit rate on several albums, before and after                                              | ⬜     |
| T5  | Quota cost of any new call in the docs                                                    | ⬜     |

## Docs

| Requirement / architecture | Change                                                   | File                                      |
| -------------------------- | -------------------------------------------------------- | ----------------------------------------- |
| REQ-YT-001, REQ-YT-002     | behaviour unchanged; the code must reach them            | `docs/felhasznaloi/youtube.md`            |
| A callable, Kvóta          | the search route and its cost, if the fix changes them   | `docs/technikai/architektura/youtube.md`  |
| Q-YT-002 decision          | the b) route becomes active if the measurement shows (a) | `docs/felhasznaloi/youtube.md` (Döntések) |

## Testing plan

The `functions` level covers it: `youtube-client.spec.ts` (with a stubbed fetch), `youtube-match.spec.ts` and `youtube-lookup.spec.ts` exist. The regression test uses the measured API answer as a fixture. The measurement itself is `manual`.

## Constitution

- II (root cause over workaround): the fix follows from the measurement, and manual copying is not a solution. ✅
- III: the changed functions get a test. ✅
- VIII and XIX: the measurement uses the dev API key and the dev daily quota, so it needs the maintainer's go-ahead. The key value goes from Secret Manager straight into the request and is never shown. Deploying the fixed function needs approval too. ⚠️

## Baseline tests

| Command                                                           | Result               | Failing |
| ----------------------------------------------------------------- | -------------------- | ------- |
| `npx jest -c apps/functions/jest.config.ts youtube spotify-match` | 5 suites, 119/119 ✅ | —       |

## Approved acceptance criteria (2026-12-30)

Decisions at the gate: the measurement with the dev key is approved (read only, the key value is never shown). AC-3
uses 10 albums chosen from the catalog. The ticket's four ACs were approved as they are.

| AC   | Given / When / Then                                                                                           | REQ                    | Verification       |
| ---- | ------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------ |
| AC-1 | A gyökérok le van írva a ticketben, mérési adattal: mit adott vissza a YouTube erre az albumra.               | REQ-YT-001             | manual             |
| AC-2 | A Xentrix – Allied with the Enemy albumra a gomb egyértelmű találatot vagy jelöltet ad.                       | REQ-YT-001, REQ-YT-002 | functions + manual |
| AC-3 | Néhány további, YouTube Musicban elérhető album találati aránya a javítás előtt és után a ticketben szerepel. | REQ-YT-001             | manual             |
| AC-4 | Ha a javítás új API-hívást igényel, a kvóta-költsége a doksiban szerepel (REQ-YT-009).                        | REQ-YT-009             | docs               |
