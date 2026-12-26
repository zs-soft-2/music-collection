# Research: Spotify matching button (#131)

## R1. One callable or two?

**Decision**: one callable, `spotifyAlbum`, with `kind: 'match' | 'apply'`.
**Rationale**: the region has a 20 vCPU quota and each function costs 0.5 vCPU (`functions-runtime.ts` warns at 39
functions); `discogsLookup` already answers five questions with one function for this reason. Both kinds need the
same access token and permission.
**Alternatives**: two callables (`matchSpotifyAlbum`, `applySpotifyTrackIds`), as the first architecture draft said:
cleaner names but one more function slot and one more export. The architecture doc is updated to the single callable.

## R2. Where is the album id written?

**Decision**: the server never writes the album's Spotify id; `match` returns it and the form control takes it, the
admin saves with the form (REQ-SPOT-001).
**Rationale**: the form may be a new, unsaved album, and the form's save already writes the album through the
existing path.
**Alternative**: write it from the server: rejected, it would bypass the form's dirty/save flow and the cached bundle
touch of the album.

## R3. Song pairing needs a saved album

**Decision**: the lookup takes the album's title and artist, so the album search works on an unsaved form; the song
comparison is offered only when the form has an album uid whose songs exist in `track`.
**Rationale**: songs are documents of their own, found by `albumUid`.

## R4. Candidate list

**Decision**: a new pure function ranks every Spotify search result with the exported `scoreAlbumCandidate` and
returns those at or above `UNSURE_SCORE` (0.65), best first, capped at 5; the exact one is the single result that
`matchAlbum` calls `matched`.
**Rationale**: `matchAlbum` carries only the best candidate; the same thresholds keep the button and the script
consistent (REQ-SPOT-002).

## R5. Write safety of `apply`

**Decision**: the server re-fetches the Spotify tracklist of the given album and accepts only pairs whose
`spotifyTrackId` is in it, whose track belongs to `albumUid`, has no `releaseUid` and has no id yet; it writes in one
batch with `stamp` and touches `track` once (`touchCatalog`).
**Rationale**: the client is not trusted to send arbitrary ids; "never overwrite" is enforced where the data is.
**Alternative**: trust the client's pairs: rejected.

## R6. Permission

**Decision**: `requireCaller(request, 'updateAlbumEntity')` for both kinds; the frontend asks
`AuthorizationService.hasPermission(generatePermissionName(Action.UPDATE, Resource.ALBUM))` and hides the button.
**Rationale**: decided at the gate; `discogsLookup` uses the same permission. The button is gated with a plain
boolean/signal, not the `ngxPermissions` directive: an `@if` inside that directive never renders under zoneless
change detection.

## R7. Spotify access

**Decision**: the search uses the access token of the Spotify connection the user already made in their profile
(PKCE sign-in with their own Spotify app's Client ID; no Client secret is needed anywhere). The app gives the token
to `SpotifyAlbumClient` through the injectable `SPOTIFY_ACCESS_TOKEN` function (`provideSpotifyAccessToken()`, which
reads `SpotifyPlaybackEffect.accessToken()`, refreshed before expiry, and loads the player code lazily). The client
adds `accessToken` to every `match`/`apply` request; without a connection it throws `SpotifyAccessMissingError`
and does not call the server. The server reads the token after the permission check, validates its shape
(`/^[A-Za-z0-9._~+/=-]{20,2048}$/`, else `invalid-argument`), builds the Spotify client per request
(`deps.spotifyFor(accessToken)`) and never stores or logs it; no `defineSecret`, no tofu secret, so the deploy has
no secret precondition. A Spotify 400/401 becomes `failed-precondition` (no retry on 401).
**Rationale**: the profile already holds the connection, so nothing is asked twice and no secret sits anywhere new.
**Alternatives**: a shared server secret (`defineSecret` + tofu): rejected, the maintainer did not want it; every user
types their own Client ID + Client secret into a dialog on the album form and the browser stores them: rejected, it
asks again for what the profile already knows, and the secret would live in the browser.

## R8. Testing without a callable mock

**Decision**: the server logic is pure (`spotify-album.ts`) and tested with the injected fake Spotify client and fake
fetch, as `spotify-match.spec.ts` does; the form service is tested with a fake `AlbumStateService`.
**Rationale**: no existing spec mocks `httpsCallable`; the form's external-load flow has no test, so the new flow's
tests also start that coverage.

## R9. Spotify client in a function

**Decision**: `createSpotifyClient({ accessToken, fetch, sleep })` with the global `fetch` and a
`setTimeout` sleep; the client already retries on 429 with a 120 s cap. For a callable the wait is capped lower: a
`Retry-After` over a few seconds returns a "try again shortly" error instead of holding the call open.
**Rationale**: a callable has a timeout; the script can wait minutes, a button cannot.
