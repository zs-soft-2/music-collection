# Contract: `spotifyAlbum` callable

Region and runtime like the other callables. No server secret: the access token of the caller's Spotify connection (made in their profile) comes in the request (`accessToken`).
Permission: `updateAlbumEntity` (an `ADMIN` passes). Name constant in `libs/api`: `SPOTIFY_ALBUM_FUNCTION`.

## Request

```ts
type SpotifyAlbumRequest =
  | { kind: 'match';
      artist: string;            // the form's artist name
      name: string;              // the form's album title
      year?: number | null;
      albumUid?: string | null;  // set when the album is saved: songs are paired
      spotifyAlbumId?: string;   // set after the admin chose a candidate: skips the search
      accessToken: string;
    }
  | { kind: 'apply';
      albumUid: string;
      spotifyAlbumId: string;
      pairs: { trackUid: string; spotifyTrackId: string }[];
      accessToken: string;
    };

// The access token of the user's Spotify connection from the profile. Checked after the permission check,
// /^[A-Za-z0-9._~+/=-]{20,2048}$/; used to build the Spotify client for this request only, never stored or logged.
```

## Response

```ts
interface SpotifyMatchResponse {
  status: 'matched' | 'unsure' | 'none';
  spotifyAlbumId: string | null;       // set when matched, or when the request carried one
  candidates: SpotifyAlbumCandidate[]; // near matches, best first, at most 5; empty when matched
  songs: SpotifySongPair[] | null;     // null without albumUid or without an album id
}
interface SpotifyApplyResponse { written: number; skipped: number }
```

## Errors (HttpsError)

| Code | When |
|---|---|
| `unauthenticated` / `permission-denied` | from `requireCaller` |
| `invalid-argument` | missing `artist`/`name`, empty `pairs`, unknown `kind`, missing or malformed `accessToken` |
| `failed-precondition` | Spotify answered 400/401 to the token (rejected or expired): "A Spotify nem fogadta el a bejelentkezést." |
| `not-found` | `apply` for an album without such tracks |
| `resource-exhausted` | Spotify asked for a pause longer than the cap (R9) |
| `unavailable` | Spotify unreachable (the message never carries the token) |

## Rules

- `match` never writes.
- `apply` writes only the pairs that pass R5; the rest are counted in `skipped`.
- Exact match = same normalized title and artist (REQ-SPOT-002); near matches never set `spotifyAlbumId`.
