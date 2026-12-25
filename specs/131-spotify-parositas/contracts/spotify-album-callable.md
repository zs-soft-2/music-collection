# Contract: `spotifyAlbum` callable

Region and runtime like the other callables. Secrets: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`.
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
    }
  | { kind: 'apply';
      albumUid: string;
      spotifyAlbumId: string;
      pairs: { trackUid: string; spotifyTrackId: string }[];
    };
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
| `invalid-argument` | missing `artist`/`name`, empty `pairs`, unknown `kind` |
| `not-found` | `apply` for an album without such tracks |
| `resource-exhausted` | Spotify asked for a pause longer than the cap (R9) |
| `unavailable` | Spotify unreachable or its credentials rejected (the message does not leak the secret) |

## Rules

- `match` never writes.
- `apply` writes only the pairs that pass R5; the rest are counted in `skipped`.
- Exact match = same normalized title and artist (REQ-SPOT-002); near matches never set `spotifyAlbumId`.
