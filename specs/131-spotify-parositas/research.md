# Research: Spotify matching button (#131)

## R1. One callable or two?

**Decision**: one callable, `spotifyAlbum`, with `kind: 'match' | 'apply'`.
**Rationale**: the region has a 20 vCPU quota and each function costs 0.5 vCPU (`functions-runtime.ts` warns at 39
functions); `discogsLookup` already answers five questions with one function for this reason. Both kinds need the
same credentials and permission.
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

## R7. Spotify credentials

**Decision**: every user enters their own Spotify app's Client ID and Client secret in a dialog on the album form.
The browser keeps them (`localStorage`, `SpotifyCredentialsStore` in `libs/api`), `SpotifyAlbumClient` adds
`credentials: { clientId, clientSecret }` to every `match`/`apply` request, and the server builds the Spotify client
per request (`deps.spotifyFor(credentials)`), after the permission check, validating the shape
(`/^[A-Za-z0-9]{16,64}$/`). Nothing is stored or logged server side; no `defineSecret`, no tofu secret, so the deploy
has no secret precondition. Without keys the client does not call the server (`SpotifyCredentialsMissingError`) but
opens the dialog; a Spotify 400/401 becomes `failed-precondition` and the dialog reopens.
**Rationale**: the maintainer does not want a shared key; each user takes their own Spotify quota and responsibility.
**Trade-off**: the key lives in the browser's `localStorage`, so an XSS could read it.
**Alternatives**: a shared server secret (`defineSecret` + tofu): rejected, the maintainer does not want it; an
encrypted key stored in the user's profile: rejected, too much work for this ticket.

## R8. Testing without a callable mock

**Decision**: the server logic is pure (`spotify-album.ts`) and tested with the injected fake Spotify client and fake
fetch, as `spotify-match.spec.ts` does; the form service is tested with a fake `AlbumStateService`.
**Rationale**: no existing spec mocks `httpsCallable`; the form's external-load flow has no test, so the new flow's
tests also start that coverage.

## R9. Spotify client in a function

**Decision**: `createSpotifyClient({ clientId, clientSecret, fetch, sleep })` with the global `fetch` and a
`setTimeout` sleep; the client already retries on 429 with a 120 s cap. For a callable the wait is capped lower: a
`Retry-After` over a few seconds returns a "try again shortly" error instead of holding the call open.
**Rationale**: a callable has a timeout; the script can wait minutes, a button cannot.
