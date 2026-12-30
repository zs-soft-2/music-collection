# Implementation Plan: The YouTube Music search does not find the album

**Branch**: `146-youtube-music-kereses-hiba` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/146-youtube-music-kereses-hiba/spec.md`

## Summary

The measurement (research R1) showed the root cause: `search.list type=playlist` never returns YouTube Music album lists
(`OLAK5uy_`), so `album-match` can only answer `none`. Per ADR-007 the album's YouTube Music becomes its **tracks** in
the artist's Topic channel:

1. find the channel (`search type=channel`);
2. search the album in it (`search type=video channelId q=<album>`);
3. read the video details (`videos.list`) and keep the tracks whose description names this album and artist;
4. pair the songs by title only (`matchTracks` with `positional: false`).

`album-apply` checks the pairs against the same source (channel and album line) instead of a playlist. The pasted
`OLAK5uy_` route stays as it is. The client gets the new answer shape:

- a sure match opens the songs dialog and does not fill the YouTube Music link field;
- the candidates are album names in the channel.

Until #145 lands, the pairs are written to the track's current `youtubeVideoId`.

## Technical Context

**Language/Version**: TypeScript 5.x; Node 22 (`apps/functions`); Angular 20 (zoneless, signals) for the client

**Primary Dependencies**: Firebase Functions v2 (`onCall`, `defineSecret`), YouTube Data API v3 (`search`, `videos`,
`playlistItems`), Transloco

**Storage**: Firestore `track/{uid}` (`youtubeVideoId` today; `youtubeMusicVideoId` after #145), written by
`album-apply` in one transaction with `stamp` + `touchCatalog` (unchanged)

**Testing**: `functions` (jest, stubbed `fetch`, the measured answers as fixtures), `unit` (album lib: the service and
the dialog), `manual` (dev: AC-2 by hand, AC-3 measurement)

**Target Platform**: Cloud Functions europe-west4; web admin

**Project Type**: Nx web app + Firebase functions

**Performance Goals**: one album search ≈ 201 units (one channel, one page), at most ≈ 301 (a second channel or page);
answer within the callable's normal latency (< 5 s)

**Constraints**:

- 10,000 units/day/project;
- no new function (europe-west4 vCPU quota);
- `spotify-match.ts` stays import-free, and `matchTracks` gains only an optional argument;
- functions never import from `libs/` (XIII).

**Scale/Scope**: one admin; albums ≤ 50 tracks typical; Topic channels with hundreds of tracks (hence the search by
album name, not a full channel listing)

## Constitution Check

| Principle                              | Status | How                                                                                              |
| -------------------------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| I. Approved ACs                        | ✅     | approved 2026-12-30 (`issue-sync.md`)                                                            |
| II. Root cause                         | ✅     | measured (research R1); the route is replaced, nothing is papered over; no manual copying        |
| III. A test proves the change          | ✅     | every changed function gets a functions/unit test; AC-2 regression test with the measured answer |
| IV. Ticket                             | ✅     | branch `146-…`, commits `(#146)`                                                                 |
| V. Every layer                         | ✅     | the answer shape changes in `libs/api` (types) → album data/state → `AlbumYoutubeService` → form |
| VI. No layer skipping                  | ✅     | unchanged chain: form service → state → data → client                                            |
| VII. Logic in the store                | ✅     | the decisions stay in `AlbumYoutubeService`; the dialog shows only what it gets                  |
| VIII. No deploy without the maintainer | ⚠️     | functions + hosting deploys and the AC-3 measurement run only on go-ahead (measurement approved) |
| XII. Checks pass                       | ✅     | lint, `tsc -p apps/functions/tsconfig.app.json`, jest, build, `verify:csp`                       |
| XIII. Functions own project            | ✅     | all server code in `apps/functions/src`; types mirrored in `libs/api`                            |
| XIV/XV                                 | ✅     | no rules change; no new origin (the server calls the API)                                        |
| XVII. Writes through wrappers          | ✅     | `album-apply` keeps its transaction with `stamp`/`touchCatalog`                                  |
| XIX. Verification on dev, carefully    | ✅     | the measurement is read-only; the key is never shown; the units are counted                      |

Post-design re-check: unchanged (VIII stays ⚠️ by nature).

## Project Structure

### Documentation (this feature)

```text
specs/146-youtube-music-kereses-hiba/
├── spec.md
├── issue-sync.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/youtube-lookup-album.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
apps/functions/src/
├── youtube-client.ts        # + topicChannels(artist), searchTopicTracks(channelId, album), trackDetails(ids)
├── youtube-match.ts         # + albumOfDescription(), matchTopicAlbum(), rankTopicAlbums(), topic pairing
├── youtube-lookup.ts        # album-match: Topic route; album-apply: source = topic | playlist
├── spotify-match.ts         # matchTracks(…, { positional }) — optional argument, default true
└── *.spec.ts                # fixtures from the measurement (research R1, probes C, F, F2)

libs/api/src/lib/…/external/youtube-lookup.ts      # request/answer types: source, candidates as albums
libs/domain/music/album/src/lib/form/component/youtube/
├── album-youtube.service.ts   # matched → songs dialog without filling the field; candidate → source
└── album-youtube.service.spec.ts
libs/domain/music/album/src/lib/form/component/album-form.component.html   # candidate row: album name, channel, track count
libs/core/i18n/assets/i18n/{hu,en,de}.json         # "save the album first" message

docs/                                              # done before the plan: ADR-007, REQ-YT-001/002, callable, quota
```

**Structure Decision**: the change stays inside the existing `youtubeLookup` callable and the album form's YouTube
service. No new function, library or route.

## Design notes

- **Album line.** The description of a Topic track reads `Provided to YouTube by <label>`, then a blank line, then
  `<track> · <artist>[ · <artist>…]`, then a blank line, then `<album>`, then `℗ …`. `albumOfDescription` returns the
  third block and the artists of the second. Anything else returns null: the video is not an art track and is dropped.
- **Sure match.** The album lines found are grouped and scored with `scoreAlbumCandidate` (title + artist, as the
  Spotify rules do). A group that `matchAlbum` calls `matched` is the album. Groups above `UNSURE_SCORE` are the
  candidates, at most 5, best first, each with its track count and first track.
- **Two channels.** The channel search returns up to 5 results. Only the ones whose title is `<artist> - Topic`
  (normalized) are read, at most 2, the first first. The first one whose tracks match wins.
- **Pages.** One page of 50. A second page is read only when the first page gave fewer tracks of the best group than
  the album has songs. The cost stays ≤ 301 units.
- **Pairing.** `matchTracks(tracks, topicTracks, { positional: false })`: by normalized title only, and the nearest
  index breaks a tie as today. The positional pass is skipped because the Topic tracks have no order.
- **Apply check.** `album-apply` with `source: { kind: 'topic', channelId, album }` reads `videos.list` of the given
  ids (1 unit). It accepts only ids whose `snippet.channelId` is that channel and whose album line matches `album`.
  Everything else counts as `skipped`. The `playlist` source keeps today's check.
- **Write target.** `album-apply` writes `youtubeVideoId` until #145 changes it to `youtubeMusicVideoId`. #145's
  backfill must use the album line rule of ADR-007, not "in the album's list". This is recorded on #145.
- **Client.** `matched` with `source.kind === 'topic'`:
    - a saved album opens the songs dialog;
    - an unsaved album shows `ui.albumForm.youtube-music-save-first`;
    - the YouTube Music link field is not touched.

    Choosing a candidate calls `album-match` again with that `source`, as the chosen `playlistId` does today.

- **Version skew.** An old client gets `playlistId: null` on a Topic match and shows "not found", which is harmless.
  Deploy order: functions, then hosting.

## Complexity Tracking

No constitution violation to justify.
