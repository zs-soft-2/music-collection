# YouTube search on the album, track and artist forms (#138)

Closes #138.

Editors no longer have to copy YouTube links by hand. The album form finds the album's YouTube Music
playlist, pairs its videos with the album's songs, and offers a video search. The track page searches for
one video. The artist form gets a new "YouTube videos" field with the same search. Every search runs only
when a button is pressed, and a filled field is never overwritten.

## What changed

- **One callable, `youtubeLookup`** (`apps/functions/src/youtube*.ts`), with three kinds:
  - `album-match` searches `OLAK5uy_` playlists and ranks up to 5 candidates. A chosen `playlistId` skips
    the search. The song pairing reuses `matchTracks` from `spotify-match.ts`, so YouTube and Spotify pair
    songs the same way.
  - `album-apply` reads the playlist again on the server. It writes `youtubeVideoId` only to the album's
    own tracks, only where the field is empty, and only for ids found in that playlist. It returns the
    written and skipped counts.
  - `video-search` returns at most 10 videos.
  - The permission depends on the target: `updateAlbumEntity`, `updateTrackEntity` or
    `updateArtistEntity`. The permission is checked before the request is parsed.
  - YouTube errors map to fixed messages that never contain the API key. An exhausted quota maps to
    `resource-exhausted`.
- **Secret and API**: `YOUTUBE_API_KEY` (`defineSecret`) and `youtube.googleapis.com` in the tofu config of
  both projects. The runtime service account can read the secret value; the deployer can see the secret
  but not its value.
- **Client chain**: `YoutubeLookupClient` in `libs/api`. On the album and artist sides it goes
  store → data service → client. On the track side it goes store → effect → repository → client.
- **Album form**: the logic sits in `AlbumYoutubeService`, which is scoped to the form. The form has a
  candidates dialog and a songs dialog, and the songs are written only after the editor confirms them.
- **Track page**: single-select video search that only fills an empty field.
- **Artist**: a new `youtubeVideoIds` field covering the entity, util, validator, form, mapper and
  request schema. Older artists read it as `null`. The catalog bundle carries whole artist documents,
  so the bundle code did not change.
- **Shared picker**: `mc-youtube-video-picker` in `libs/ui`, with a single and a multi mode.
- **i18n**: hu/en/de keys for every button, empty state, quota message and error message.

## Deviations from the plan

- The artist search logic lives in a new `ArtistYoutubeService`, which mirrors the album side, instead of
  in `artist-form.service.ts`. The AC table in the spec now names `artist-youtube.service.spec.ts`.
- The picker's close output is called `dismiss`, not `cancel`, because of the
  `@angular-eslint/no-output-native` lint rule.
- The picker is imported through its own secondary entry point,
  `@music-collection/ui/youtube-video-picker`. It is not exported from the `libs/ui` root barrel, so it
  does not end up in the main bundle.
- When an artist has no videos, `ArtistProfileView.youtubeVideoIds` is `[]` rather than `null`, the same
  as in the album mapper.

## Acceptance criteria → tests

| AC | Proven by |
|---|---|
| AC-1 — an unambiguous YouTube Music match fills the empty field, with no write before saving | `youtube-match.spec.ts`, `album-youtube.service.spec.ts`, `album-form.component.spec.ts` |
| AC-2 — up to 5 candidates; only the chosen one is used | `youtube-match.spec.ts`, `album-youtube.service.spec.ts`, `album-form.component.spec.ts` |
| AC-3 — song pairing is written only after confirmation, never over a filled id; skipped songs are counted | `youtube-match.spec.ts`, `youtube-track-writer.spec.ts`, `youtube-lookup.spec.ts` |
| AC-4 — album video search is multi-select and appends without duplicates | `album-youtube.service.spec.ts`, `youtube-video-picker.component.spec.ts` |
| AC-5 — track video search is single-select and keeps a filled id | `track-page.store.spec.ts` |
| AC-6 — artist "YouTube videos" field: validated, `null` on older artists, carried by the bundle | `artist-util.service.impl.spec.ts`, `artist-youtube.service.spec.ts`, `artist.mapper.spec.ts`, `request-schema.spec.ts` |
| AC-7 — the permission for each target, with the buttons hidden for anyone who lacks it | `youtube-lookup.spec.ts`, `album-youtube.service.spec.ts`, `track-page.store.spec.ts`, `artist-youtube.service.spec.ts` |
| AC-8 — searches run on button press only; quota, no-match and error messages; the button works again afterwards | `youtube-lookup.spec.ts`, `youtube-client.spec.ts`, `album-youtube.service.spec.ts` |
| AC-9 — tofu adds the secret and the API; the deploy order is below | `tofu plan` in dev, see `verification-notes.md` |

Command results are in [verification-notes.md](./verification-notes.md).

## Deploy order (each step needs the maintainer)

1. **`tofu apply`** in dev (prod later): enables the API and creates the `YOUTUBE_API_KEY` secret and its
   two IAM members.
2. **Create the API key** in the Cloud Console and restrict it to the YouTube Data API v3. Then run
   `gcloud secrets versions add YOUTUBE_API_KEY --data-file=- --project <project>`.
3. **Functions deploy**, which adds `youtubeLookup`. If steps 1–2 are not done, the whole functions deploy
   fails with 403.
4. **Hosting.**

Until step 3, the buttons in the web app give the error message, because the callable does not exist yet.

## Not in this PR

- The "Videos" section on the artist page, which reads `youtubeVideoIds`, is tracked in #139.
- Screen captures, which wait for the dev deploy (T038).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
