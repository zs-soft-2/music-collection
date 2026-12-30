# Research: The YouTube Music search does not find the album (#146)

**Measured**: 2026-12-30, with the dev `YOUTUBE_API_KEY`, with the maintainer's go-ahead. The key value went from Secret
Manager straight into the request and was never shown. Cost: about 502 units of the daily 10,000.

## R1 — Root cause (AC-1)

**Finding**: the Data API search (`search.list`, `type=playlist`) **does not return YouTube Music album lists** (`OLAK5uy_…`)
at all. This is cause (a) of the three in the spec. Causes (b) and (c) are ruled out.

| Probe                        | Request                                                                      | Result                                                                                                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A — today's search           | `search`, `type=playlist`, `q="Xentrix Allied with the Enemy"`, 10           | 10 fan lists (`PL…`), **no `OLAK5uy_`**                                                                                                                            |
| B — deeper                   | the same, 50                                                                 | 50 lists, **no `OLAK5uy_`**. Cause (b) "not among the first 10" is ruled out                                                                                       |
| C — Topic channel            | `search`, `type=channel`, `q="Xentrix - Topic"`                              | two "Xentrix - Topic" channels (`UCNyfN_GOddzaxl50rXt14Yw`, `UCZR138nxEwNUwTICempwWOA`)                                                                            |
| D — Topic lists (Q-YT-002 b) | `playlists.list`, `channelId=UCNyfN…`                                        | 13 lists `PLQyl8…` with an empty title and 0 items. **No `OLAK5uy_`**: the b) route of Q-YT-002 does not work                                                      |
| E — videos                   | `search`, `type=video`, the same `q`                                         | the official clip and fan "full album" uploads; no Topic track among the first 10                                                                                  |
| F — in the Topic channel     | `search`, `type=video`, `channelId=UCNyfN…`, `q="Allied with the Enemy"`, 25 | **all tracks of the album** (for example "Allied with the Enemy", "On Burned Remains", "We Drink the Same Poison"…), mixed with tracks of other albums of the band |
| F2 — details                 | `videos.list` of three of them                                               | description: `Provided to YouTube by Listenable records` / `<track> · Xentrix` / `<album>` …; `embeddable: true`                                                   |

Since no list was returned, `matchYoutubeAlbum` had nothing to compare, so the answer was `none` and the message "nincs
ilyen album". The code did what it was written to do. The decision it was written from (ADR-006: "only an `OLAK5uy_`
list counts as an album, found with `search.list type=playlist`") does not hold.

## R2 — Other sources of the `OLAK5uy_` id

| Source                                                                  | Result                                                                                                   |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Odesli / song.link API (Spotify URL → links on other platforms)         | `401 PUBLIC_API_ACCESS_DEPRECATED`: the public API is gone                                               |
| MusicBrainz url-rels of the release (`93205a9e-…`)                      | Spotify, Deezer, Apple Music, Tidal, Qobuz, Metal Archives; **no YouTube Music**                         |
| The unofficial YouTube Music API (InnerTube)                            | gives the album id, but ADR-006 rejected it (undocumented, terms of service)                             |
| A web search through the AI gateway, then a check with `playlists.list` | possible, but it costs money per search, it is not guaranteed, and ADR-006 rejected it as the main route |

## R3 — The route that works: the artist's Topic channel

**Decision (proposed, needs the maintainer)**: the album's YouTube Music tracks are found in the artist's Topic channel,
with the official API:

1. `search`, `type=channel`, `q="<artist> - Topic"` → the Topic channels of that name (100 units).
2. `search`, `type=video`, `channelId=<Topic>`, `q="<album>"`, 50 per page → the candidate tracks (100 units per page).
3. `videos.list` of the candidates (1 unit per 50): the description names the album (3rd block) and the artist
   (`<track> · <artist>`). Only the tracks whose album line matches the album are kept; their order and length come from
   `contentDetails`.
4. The tracks are paired with the album's songs through the existing `matchTracks`, so the pairing works as in #138.

About 201–301 units per album (one Topic channel, one or two pages), against about 101 today.

**What it gives**: the YouTube Music id of every track (art track: what YouTube Music plays). This is the
`youtubeMusicVideoId` of #145. It does not give the album's `OLAK5uy_` id.

**What follows** (outside this bug, for the docs and #139/#145):

- The album's YouTube Music playback can be built from its tracks' ids. The embedded player plays a list of videos
  (`embed/<first>?playlist=<id,id,…>`). The "Open in YouTube Music" link can open the first track
  (`music.youtube.com/watch?v=<id>`), which YouTube Music shows in the album's context.
- `youtubePlaylistId` stays an optional field: when the admin pastes an `OLAK5uy_` link, it is used as today.

**Alternatives considered**:

- AI gateway web search for the `OLAK5uy_` URL, then a check with `playlists.list`: it keeps the album list id, but it
  is not reliable, costs money per search, and its result is text.
- InnerTube: precise, but ruled out by ADR-006.
- Keeping the search as it is: it never finds an album list, so it is not a fix.

## R4 — Two Topic channels of the same name

The search found two "Xentrix - Topic" channels. The route reads the first. When that one has no track whose album line
matches, it reads the second, for 100 more units. With several channels, the one whose tracks match wins.

## Open

- **[NEEDS CLARIFICATION: R3 changes ADR-006 and what an album's YouTube Music means (track ids instead of an
  `OLAK5uy_` list). It needs the maintainer's decision, and then an ADR and a docs change before the plan can go on.]**
- AC-3 (the hit rate on 10 albums) is measured once the route is decided: before (today's search) and after (the new route).
