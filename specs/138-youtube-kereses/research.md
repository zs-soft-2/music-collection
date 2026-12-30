# Research: YouTube search (#138)

## R1. Which Data API calls, and what they cost

- **Decision**:
  - `album-match`: `search.list` (`type=playlist`, `q="<artist> <album>"`, `maxResults=10`, 100 units) →
    keep `OLAK5uy_…` ids → `playlists.list` (`part=snippet,contentDetails`, item count, 1 unit). With a chosen or
    sure playlist and a saved album: `playlistItems.list` (`maxResults=50`, paged, 1 unit/page) and `videos.list`
    (`part=contentDetails`, durations, 1 unit/50 videos).
  - `video-search`: `search.list` (`type=video`, `maxResults=10`, 100) → `videos.list`
    (`part=snippet,contentDetails`, 1).
  - `album-apply`: reads `playlistItems.list` again to check the pairs (1 unit/page), no search.
- **Rationale**: `search.list` gives neither the item count nor durations; the follow-up calls are 1 unit each.
  A typical album search ≈ 103 units, a video search ≈ 101.
- **Alternatives**: skipping the durations (worse pairing on equal-length lists); caching (rejected in the
  architecture doc: rare manual searches, stale results).

## R2. How a YouTube Music album looks in the Data API

- **Decision**: a candidate is a playlist whose id starts with `OLAK5uy_`. Its title is usually `Album - <name>`
  and its channel `<artist> - Topic` (or the label). The adapter strips the `Album - ` prefix and the ` - Topic`
  suffix before scoring. The playlist's `publishedAt` is the upload date, not the release year, so `releaseDate`
  is passed as `null` (neutral year score), `albumType` as `null`, `totalTracks` from `contentDetails.itemCount`.
- **Rationale**: the existing scoring then works unchanged; a wrong year must not push away the right album.
- **Alternatives**: the Topic channel's playlists (Q-YT-002 b) — out of scope until measured.

## R3. Reusing `spotify-match.ts`

- **Decision**: `youtube-match.ts` imports `matchAlbum`, `scoreAlbumCandidate`, `UNSURE_SCORE`, `matchTracks`
  from `./spotify-match` and adapts: playlist → `SpotifyAlbumCandidate`, playlist item → `SpotifyTrack`
  (`discNumber: 1`, `trackNumber: position + 1`, `durationMs` from `videos.list`), our track → `TrackToMatch` with
  the YouTube id in the `spotifyTrackId` slot (the slot only means "already has an id").
- **Rationale**: decision of the issue sync; `spotify-match.ts` stays import-free, the backfill script untouched.
- **Alternatives**: extracting a neutral module (breaks the script's direct load); a copy (two scorings drift).

## R4. Permission per kind

- **Decision**: `album-match`, `album-apply` and `video-search` with `target: 'album'` → `updateAlbumEntity`;
  `target: 'track'` → `updateTrackEntity`; `target: 'artist'` → `updateArtistEntity`. The permission is chosen
  from the raw `kind`/`target` and checked **before** the request is parsed; an unknown kind falls back to
  `updateAlbumEntity`, so a malformed call still meets a permission check first. ADMIN passes everything.
- **Rationale**: decision of the issue sync (track page edits with `updateTrackEntity`).

## R5. Errors

- **Decision**: `YoutubeRequestError(status, reason)` carries `error.errors[0].reason`. Map:
  `quotaExceeded` / `dailyLimitExceeded` (403) → `resource-exhausted`; 400 invalid request → `invalid-argument`;
  playlist not found (404) at apply → `not-found`; anything else → `unavailable`. Messages are fixed strings; the
  key and YouTube's own message are never logged or returned. The client maps `functions/resource-exhausted` →
  `…youtube-quota`, `not-found` / empty → `…youtube-not-found`, else `…youtube-error`.
- **Rationale**: REQ-YT-009 and the Spotify error mapping pattern.

## R6. The key

- **Decision**: `defineSecret('YOUTUBE_API_KEY')`, `onCall({ secrets: [youtubeApiKey] })`. Tofu creates the secret
  container, the `secretAccessor` for the functions runtime SA and the `viewer` for the deployer, like
  `discogs_token`; the value is added by hand (`gcloud secrets versions add`). The API key itself is created by
  hand in the Console, restricted to the YouTube Data API v3.
- **Rationale**: the existing pattern; keeps the key out of tofu state.
- **Alternatives**: `google_apikeys_key` in tofu (the key would sit in state, and needs `apikeys.googleapis.com`).

## R7. Writer

- **Decision**: a new `youtube-track-writer.ts` mirroring `spotify-track-writer.ts` with the `youtubeVideoId`
  field; re-checks inside the transaction that the song has no id yet.
- **Rationale**: leaves the Spotify writer and its spec untouched; the difference is one field.
- **Alternatives**: one writer with a field parameter (touches a shipped, tested module for no user gain).

## R8. Shared video picker

- **Decision**: `mc-youtube-video-picker` in `libs/ui`: inputs `rows` (`{ id, title, channel, thumbnailUrl,
  durationSec, year, alreadyIn }`), `mode: 'single' | 'multi'`, `loading`, `message`; outputs `confirm(ids)` and
  `cancel`. Rows are prepared by the caller's service (duplicate marking); the component keeps only the ticks.
  Its row type extends `YoutubeVideoResult` from `libs/api` (`type:ui` may depend on `type:api`,
  `eslint.config.cjs:48-49`); imported with `import type`.
- **Rationale**: one window for album, track and artist; the forms are libs and cannot import from `apps/`.

## R9. The album form's YouTube state

- **Decision**: a form-scoped `AlbumYoutubeService` (provided by `AlbumFormComponent`) holds the YouTube signals
  and actions (`findOnYoutubeMusic`, `chooseYoutubeCandidate`, `toggleYoutubeSong`, `confirmYoutubeSongs`,
  `searchYoutubeVideos`, `addYoutubeVideos`, `canSearchYoutube`), reading `formGroup` and the album from
  `AlbumFormService`. It calls `AlbumStateService`.
- **Rationale**: `AlbumFormService` is already ~760 lines; the YouTube behaviour stands on its own (feedback:
  own behaviour → own unit). It is still the store layer (VII).

## R10. Artist field and list parsing

- **Decision**: lift the line-per-id parsing and validation of the album's video list into `youtube-link.ts`
  (`parseYoutubeVideoIdList`, `invalidYoutubeVideoLines`), used by both the album and the artist util service.
  The artist control `youtubeVideos` (textarea, one link per line); `undefined` → `null` on read; saved as
  `string[] | null`. `request-schema.ts` ARTIST gets `youtubeVideoIds` (array of strings) so approved suggestions
  keep the shape. The bundle carries whole docs, so no field list changes; the catalog write already touches it.
- **Rationale**: one rule for "valid video id list"; the artist lib cannot import the album lib.

## R11. Testing without e2e

- **Decision**: AC-1/2/4 UI parts proven by component tests (`album-form.component.spec.ts`, picker spec) with a
  stubbed `AlbumYoutubeService`/client; server behaviour by functions jest with a fake `fetch` and fake deps;
  a manual check on dev after deploy is recorded in verification (optional, needs the maintainer's deploy).
