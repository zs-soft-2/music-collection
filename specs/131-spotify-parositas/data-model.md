# Data model: Spotify matching button (#131)

No new collection, field or index. The feature reads and writes existing documents.

## Read

| Document | Fields used |
|---|---|
| `track/{uid}` | `albumUid`, `releaseUid`, `index`, `name`, `durationSec`, `spotifyTrackId` |

Songs with a `releaseUid` belong to one pressing and are left out, as in the script.

## Written (only by `apply`)

| Document | Field | Rule |
|---|---|---|
| `track/{uid}` | `spotifyTrackId`, `updatedAt` (`stamp`) | only when empty; only for a track of the given album without `releaseUid`; only an id from that Spotify album's tracklist |
| `sync/catalog` | `modifiedAt.track` (`touchCatalog`) | once per apply, so the track bundle is rebuilt |

## Not written by the server

`artist/{artistUid}/album/{uid}.spotifyAlbumId`: it goes into the form's `spotify` control (as the album's link,
`https://open.spotify.com/album/<id>`) and is saved by the admin with the form.

## Transient shapes (the callable's answers, not stored)

- **SpotifyAlbumCandidate**: `id`, `name`, `artists[]`, `releaseDate`, `url`, `score`.
- **SpotifySongPair**: `trackUid`, `index`, `name`, `existingId | null`, `spotifyTrack: { id, name } | null`,
  `selectable` (false when `existingId` is set or there is no pair).

See [contracts/spotify-album-callable.md](contracts/spotify-album-callable.md).
