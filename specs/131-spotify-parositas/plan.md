# Implementation Plan: Spotify matching button on the album form

**Branch**: `131-spotify-parositas` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/131-spotify-parositas/spec.md`

## Summary

The admin album form gets a "search on Spotify" button. It calls one new server operation, `spotifyAlbum`, that reuses
the tested matching code of the bulk script (`spotify-match.ts`, `spotify-client.ts`). The operation has two kinds:
`match` (read-only: finds the album, ranks the candidates, pairs the songs) and `apply` (writes the confirmed song
ids). The album's own Spotify id never leaves the form until the admin saves it; only the song ids are written by the
server, after a confirmation. One callable answers both kinds, like `discogsLookup`, because every new function eats
0.5 vCPU of the region's 20 vCPU quota. The client follows the album form's existing chain.

## Technical Context

**Language/Version**: TypeScript (Angular app and libs; Node 22 Cloud Functions, v2 `onCall`)

**Primary Dependencies**: `@angular/fire/functions` (`httpsCallable`), PrimeNG (`p-button`, `p-dialog`, `p-checkbox`),
Transloco, `firebase-functions/v2`, `firebase-admin`, the existing `spotify-match.ts` and `spotify-client.ts`

**Storage**: Firestore. Reads `track` documents (`albumUid`, `releaseUid`, `index`, `name`, `durationSec`,
`spotifyTrackId`); writes only `spotifyTrackId` (+ `updatedAt`) and the `sync/catalog` `track` touch. The album
document is not written by the server.

**Testing**: jest. `unit` (`npx nx test domain-album`, jest-preset-angular), `functions`
(`npx nx test functions --testFile=<path>`, ts-jest). Manual on dev after a deploy.

**Target Platform**: web (admin album form). Mobile is out of scope.

**Project Type**: web application (Angular monorepo) + Firebase Cloud Functions

**Performance Goals**: one lookup ≈ 1 album search + 1 tracklist call to Spotify (2-3 requests); no polling.

**Constraints**: europe-west4 20 vCPU quota (hence one callable); Spotify 429s handled by the client's `Retry-After`
retry; no server secret (the access token of the user's Spotify connection from the profile arrives with each request); deploys only with the
maintainer's go-ahead (XIX).

**Scale/Scope**: one album per press; tens of songs; admin-only.

## Constitution Check

*GATE: passed before Phase 0, re-checked after Phase 1.*

| Principle | Result |
|---|---|
| I. Approved ACs before implementation | ✅ AC-1…AC-9 approved at the sync gate |
| III., XI. A test proves it; each AC names its level | ✅ every AC has a level and a file; logic sits in pure functions because no spec mocks `httpsCallable` |
| IV. Ticket | ✅ #131, branch and commits name it |
| V. Capability reaches every layer | ✅ abstract classes in `libs/api` → state and data impls → form service → component |
| VI. Layer chain | ⚠️ the album form is not store-based; the existing chain (component → `AlbumFormService` → `AlbumStateService` → `AlbumDataService` → client) is followed, as decided at the gate. Not a violation to justify: no layer is skipped |
| VII. Logic in the store | ✅ the decisions live in the form service, the component only shows state |
| XIII. Functions are a project of their own | ✅ the matching is in `apps/functions`; the client mirrors the shapes in `libs/api` as `discogs-lookup.ts` does |
| XVII. Writes through wrappers | ✅ server side: `catalog-sync.ts` (`stamp`, `touchCatalog`) |
| XIX. Dev verification, no deploy without the maintainer | ⚠️ the function deploy needs the maintainer's approval; there is no secret step (see quickstart) |
| XX. Model calls through the gateway | ✅ no model is called |

No violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/131-spotify-parositas/
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   └── spotify-album-callable.md
├── issue-sync.md
├── spec.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
apps/functions/src/
├── spotify-album.ts            # NEW pure: request check, candidate ranking, song pairing, write plan, error mapping, sleep cap
├── spotify-album.spec.ts       # NEW AC-2, AC-5, AC-6 (pure parts)
├── spotify.functions.ts        # NEW onCall `spotifyAlbum` (kinds match / apply), requireCaller, then `deps.spotifyFor(accessToken)`
├── functions-runtime.ts        # unchanged: no Spotify secret (withdrawn, AC-8)
├── index.ts                    # + export { spotifyAlbum } (and index.spec.ts if it lists exports)
└── spotify-match.ts            # reused; only a small export if the ranking needs one

libs/api/src/lib/
├── domain/music/external/spotify-album.ts      # NEW callable name + request/response types (mirror)
├── domain/music/external/index.ts              # + export
├── core/spotify/spotify-album.client.ts        # NEW httpsCallable wrapper (like DiscogsLookupClient); adds `accessToken` (from the injected `SPOTIFY_ACCESS_TOKEN` function) to every request
├── core/spotify/spotify-access.ts              # NEW `SPOTIFY_ACCESS_TOKEN` injection token + `SpotifyAccessMissingError`
├── core/index.ts                               # + export
└── domain/music/album/
    ├── album-data.service.ts                   # + abstract matchSpotify$, applySpotifyTrackIds$
    └── album-state.service.ts                  # + same two

libs/domain/music/album/src/lib/
├── data/service/album-data.service.impl.ts     # delegates to the client
├── store/state/album-state.service.impl.ts     # delegates to the data service
└── form/component/
    ├── album-form.service.ts                   # state signals + findOnSpotify / choose / confirm / close
    ├── album-form.component.ts|html|scss       # button, candidate dialog, song comparison dialog
    ├── album-form.service.spec.ts              # AC-1, AC-3, AC-4, AC-7
    └── album-form.component.spec.ts            # AC-6 (button hidden)

libs/core/i18n/assets/i18n/{en,hu,de}.json      # ui.albumForm.spotify-* keys (AC-9)
apps/music-collection/src/app/data/spotify/spotify-access-token.provider.ts  # NEW `provideSpotifyAccessToken()`: token from `SpotifyPlaybackEffect.accessToken()`, player code loaded lazily
apps/functions/README.md                        # says the access token is per request, no secret (AC-8)
docs/technikai/architektura/spotify-parositas.md # one callable with kinds (see research R1)
```

**Structure Decision**: web application plus functions. All client code goes into the album domain library and
`libs/api`; the server code into `apps/functions`, which cannot import from the libs, so the request/response
shapes are written twice and kept together by a header comment in both files (as `discogs-lookup.ts` does).

## Complexity Tracking

Empty: no constitution violation.
