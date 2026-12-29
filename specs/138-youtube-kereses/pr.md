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

| AC                                                                                                              | Proven by                                                                                                               |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| AC-1 — an unambiguous YouTube Music match fills the empty field, with no write before saving                    | `youtube-match.spec.ts`, `album-youtube.service.spec.ts`, `album-form.component.spec.ts`                                |
| AC-2 — up to 5 candidates; only the chosen one is used                                                          | `youtube-match.spec.ts`, `album-youtube.service.spec.ts`, `album-form.component.spec.ts`                                |
| AC-3 — song pairing is written only after confirmation, never over a filled id; skipped songs are counted       | `youtube-match.spec.ts`, `youtube-track-writer.spec.ts`, `youtube-lookup.spec.ts`                                       |
| AC-4 — album video search is multi-select and appends without duplicates                                        | `album-youtube.service.spec.ts`, `youtube-video-picker.component.spec.ts`                                               |
| AC-5 — track video search is single-select and keeps a filled id                                                | `track-page.store.spec.ts`                                                                                              |
| AC-6 — artist "YouTube videos" field: validated, `null` on older artists, carried by the bundle                 | `artist-util.service.impl.spec.ts`, `artist-youtube.service.spec.ts`, `artist.mapper.spec.ts`, `request-schema.spec.ts` |
| AC-7 — the permission for each target, with the buttons hidden for anyone who lacks it                          | `youtube-lookup.spec.ts`, `album-youtube.service.spec.ts`, `track-page.store.spec.ts`, `artist-youtube.service.spec.ts` |
| AC-8 — searches run on button press only; quota, no-match and error messages; the button works again afterwards | `youtube-lookup.spec.ts`, `youtube-client.spec.ts`, `album-youtube.service.spec.ts`                                     |
| AC-9 — tofu adds the secret and the API; the deploy order is below                                              | `tofu apply` in dev (4 added, then "No changes"), see `verification-notes.md`                                           |

Command results are in [verification-notes.md](./verification-notes.md).

## Deploy order (each step needs the maintainer)

Done in dev on 2026-12-29, in this order. Prod is not deployed yet.

1. **`tofu apply`** in dev (prod later): enables the API and creates the `YOUTUBE_API_KEY` secret and its
   two IAM members.
2. **Create the API key** in the Cloud Console and restrict it to the YouTube Data API v3. Then run
   `gcloud secrets versions add YOUTUBE_API_KEY --data-file=- --project <project>`.
3. **Functions deploy**, which adds `youtubeLookup`. If steps 1–2 are not done, the whole functions deploy
   fails with 403.
4. **Hosting.**

Until step 3, the buttons in the web app give the error message, because the callable does not exist yet.

## Fixes after the verification rounds

The review rounds of `/speckit-issue-verify` found these, each fixed with a test first (Phases 7–13 of `tasks.md`):

- The pairing also works with a YouTube Music list that is already in the field.
- On the track page, the search state no longer carries over to the next track, and a late answer is dropped.
- The video search offers only videos that can be embedded (`videoEmbeddable`).
- Deleted and private playlist entries stay in place as not playable. The positional pairing still sees the album's true length, and `album-apply` writes only playable ids.
- A failed song read after a sure match keeps the match (`songs: null`). The form asks for a retry, and it says so when there are no songs of the album's own.
- The id-based `videos.list` and `playlists.list` requests no longer send `maxResults`.
- The YouTube Music field is read-only while a search runs. The answer is checked against the current form, so a filled field is never replaced.
- A failed read-back after a successful write still reports success.

## Known limitations

- Two narrow timing cases while a search of about one second runs: moving to another album's edit page, and a form rebuild during the pairing that follows a candidate choice. The Spotify search has the same pattern. See the "Known limitations" section of `verification.md`; together they fit one follow-up ticket.
- `album-apply` writes track documents under `updateAlbumEntity`, like the Spotify pairing (approved AC-7).

## Not in this PR

- The "Videos" section on the artist page, which reads `youtubeVideoIds`, is tracked in #139.
- Screen captures (T038): the maintainer closed the verification without them.
- The video as a source of the same player, and the album's YouTube panel only with a YouTube Music list: a follow-up issue.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
