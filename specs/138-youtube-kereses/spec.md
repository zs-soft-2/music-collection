# Feature Specification: YouTube search on the album, track and artist forms

**Feature Branch**: `138-youtube-kereses`

**Created**: 2026-12-28

**Status**: Draft

**Input**: GitHub issue [#138](https://github.com/zs-soft-2/music-collection/issues/138): "YouTube-keresés az album, a szám és az előadó űrlapján"

**Source Issue**: https://github.com/zs-soft-2/music-collection/issues/138

## Background

An album can already be played on YouTube: it keeps its YouTube Music album (a playlist whose id starts with
`OLAK5uy_`) and a list of public videos, and each track keeps its own video. All three are filled in by hand today:
the admin looks the record up on YouTube, copies the link and pastes it in. The artist has no video field at all.

The Spotify matching button (#131) showed the way: one button on the form looks the record up, fills in a sure
match, offers the candidates of a near match, and pairs the songs only after the admin confirms. This feature gives
the album, the track and the artist the same help for YouTube.

The requirements are written down first: `docs/felhasznaloi/youtube.md` (REQ-YT-001…006, 008, 009), the screens in
`docs/ux/web/youtube.md`, the architecture in `docs/technikai/architektura/youtube.md`, the decision in ADR-006.

Playback for subscribers and non-subscribers, the radio, and the "Videos" section on the artist page (the playback
half of REQ-YT-006) belong to #139.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fill the album's YouTube Music link from a search (Priority: P1)

An admin editing an album presses "Search on YouTube Music" next to the YouTube Music link field. When one album is
beyond doubt the same record (same title, same artist), its link is put into the field. Nothing is saved until the
admin saves the form. When only near matches exist, up to five candidates are offered, and the chosen one goes into
the field.

**Why this priority**: it removes the most frequent manual lookup and is useful on its own.

**Independent Test**: open an album with an empty YouTube Music field, press the button, and check that the field
holds the album's playlist link while nothing has been written.

**Acceptance Scenarios** (AC-1, AC-2, AC-8):

1. **Given** an album with title and artist and an empty YouTube Music field, **When** the admin presses the button
   and YouTube has one sure match, **Then** the field holds that playlist and nothing is written until save.
2. **Given** a filled YouTube Music field, **When** the admin presses the button, **Then** the field is not replaced.
3. **Given** only near matches, **When** the search ends, **Then** at most 5 candidates appear with title, channel and
   thumbnail; choosing one fills the field, closing the window leaves it as it was.
4. **Given** the daily YouTube quota is used up, **When** the admin searches, **Then** the quota message appears and
   pasting by hand still works.

---

### User Story 2 - Pair the album's songs with their videos (Priority: P1)

After the playlist is found for a saved album, the songs of the album are compared with the items of the playlist.
The admin sees each song next to the video found for it, and only the confirmed rows are written.

**Why this priority**: track-level ids are what makes per-song playback work; doing it by hand is the slowest part.

**Independent Test**: on a saved album, confirm the pairing and check that only the ticked songs got a video id, and
none that had one before.

**Acceptance Scenarios** (AC-3, AC-7):

1. **Given** a saved album and a matched playlist, **When** the comparison window opens, **Then** every pairable row
   is ticked; songs that already have an id or found no pair cannot be ticked.
2. **Given** the admin confirms, **When** another admin filled one of the songs meanwhile, **Then** that song is not
   overwritten and is counted as skipped.
3. **Given** a caller without the album edit permission, **When** they call the server, **Then** it refuses.

---

### User Story 3 - Find public videos for an album, a track or an artist (Priority: P2)

Next to the "YouTube videos" field of the album and the artist, and next to the YouTube link of the track page, a
button searches public videos (clips, live recordings, interviews). The results show thumbnail, title, channel and
length. On the album and the artist several can be ticked and are appended to the field; on the track one can be
chosen.

**Why this priority**: valuable, but the album playlist and the song pairing cover the main playback need first.

**Independent Test**: search videos on an album that already lists one of the results, tick two others, and check
that the field gained exactly those two, without repeating the existing one.

**Acceptance Scenarios** (AC-4, AC-5, AC-6, AC-7, AC-8):

1. **Given** an album whose field already holds video X, **When** the results include X, **Then** X is greyed out as
   "already in the list" and the chosen videos are appended once each.
2. **Given** a track with a filled YouTube link, **When** the admin searches, **Then** the results are offered but the
   link is not replaced.
3. **Given** an artist, **When** the admin edits it, **Then** a "YouTube videos" field accepts pasted links and a
   search on the artist's name; an artist saved before this feature reads the field as empty.
4. **Given** a user without the matching permission, **Then** the buttons are hidden and the server refuses.

---

### Edge Cases

- No `OLAK5uy_` playlist exists for the album: "no such album on YouTube Music" message, no candidates.
- A playlist item list longer than one page: all items are read before pairing.
- Album not saved yet: the playlist may be filled, the song comparison does not open.
- Pressing the button again while a search runs starts no second search.
- A song that belongs to one pressing only (`releaseUid`) is never offered for pairing.
- A pasted link that is not a valid YouTube id keeps the existing validation error.

## Acceptance Criteria (issue #138)

| AC | Given / When / Then | FR / SC | REQ | Verification | Test file |
|----|---------------------|---------|-----|--------------|-----------|
| AC-1 | Az album űrlapján a YouTube Music-mező mellett egy „Keresés a YouTube Musicban” gomb áll. Egyértelmű `OLAK5uy_` találatnál a lista azonosítója az űrlapra kerül, a kitöltött mezőt nem írja felül, és a mentésig nem ír az adatbázisba. | FR-001, FR-002, SC-001 | REQ-YT-001 | functions + unit + komponens (stubolt `YoutubeLookupClient`) | `apps/functions/src/youtube-match.spec.ts`, `album-youtube.service.spec.ts`, `album-form.component.spec.ts` |
| AC-2 | Közelítő találatnál legfeljebb 5 jelölt látszik címmel, csatornával és bélyegképpel. Választás után a választott lista kerül a mezőbe, választás nélkül semmi. | FR-003, SC-002 | REQ-YT-002 | functions + unit + komponens | `youtube-match.spec.ts`, `album-youtube.service.spec.ts`, `album-form.component.spec.ts` |
| AC-3 | A számok párosítása összevetésként jelenik meg, és csak megerősítés után íródik a számok `youtubeVideoId` mezőjébe. A kitöltött azonosítót nem írja felül, a kihagyottakat számolja, és a katalógus-jelző frissül. | FR-004, FR-005, SC-003 | REQ-YT-003 | functions | `apps/functions/src/youtube-match.spec.ts`, `youtube-track-writer.spec.ts`, `youtube-lookup.spec.ts` |
| AC-4 | Az album videókeresése többválasztós: a választott videók a `youtubeVideoIds` végére kerülnek, ismétlés nélkül. | FR-006 | REQ-YT-004 | unit + komponens | `album-youtube.service.spec.ts`, `libs/ui/.../youtube-video-picker.component.spec.ts`, `apps/functions/src/youtube-client.spec.ts` |
| AC-5 | A számlapon a videókeresés egyválasztós, és a kitöltött `youtubeVideoId`-t nem írja felül. | FR-007 | REQ-YT-005 | unit + functions | `apps/music-collection/src/app/page/track/track-page.store.spec.ts`, `apps/functions/src/youtube-client.spec.ts` |
| AC-6 | Az előadó űrlapja „YouTube-videók” mezőt kap, kézi beillesztéssel és kereséssel az előadó nevére. A mező validált azonosítókat tárol, a régi előadókon `null`-ként olvasódik, és a katalógus-bundle újraépül. | FR-008, FR-009 | REQ-YT-006 | unit | `artist-util.service.impl.spec.ts`, `artist-youtube.service.spec.ts`, `artist.mapper.spec.ts`, `request-schema.spec.ts` |
| AC-7 | A callable az albumra `updateAlbumEntity`, a számra `updateTrackEntity`, az előadóra `updateArtistEntity` permissiont kér, és a gombok ugyanezzel rejtőznek el. | FR-010 | REQ-YT-008 | functions + unit | `youtube-lookup.spec.ts`, `album-youtube.service.spec.ts`, `track-page.store.spec.ts`, `artist-youtube.service.spec.ts` |
| AC-8 | Keresés csak gombnyomásra fut. A kimerült kvótára (`quotaExceeded`) a REQ-YT-009 szerinti üzenet jelenik meg, a nincs találatra és a hibára érthető üzenet, és a gomb utána újra használható. Az üzenetek hu/en/de fordítással készülnek. | FR-011, FR-012 | REQ-YT-009 | functions + unit | `youtube-lookup.spec.ts`, `youtube-client.spec.ts`, `album-youtube.service.spec.ts` |
| AC-9 | A tofu felveszi a `YOUTUBE_API_KEY` secretet és engedélyezi a YouTube Data API-t mindkét projektben. A deploy sorrendje le van írva a PR-ban. | FR-013 | REQ-YT-009 | manual (`tofu plan` devben) | — |

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The album form MUST offer a "Search on YouTube Music" action next to the YouTube Music link field, visible only to users allowed to edit albums.
- **FR-002**: A sure match (same title and artist, by the rule of the Spotify matching) MUST fill the field with the playlist; an already filled field MUST NOT be replaced; nothing is stored before the form is saved.
- **FR-003**: Near matches MUST be offered as at most 5 candidates with title, channel, thumbnail and an "open on YouTube Music" link; only a chosen candidate fills the field.
- **FR-004**: For a saved album, the album's own songs (not one pressing's) MUST be paired with the playlist items by position, then by normalized title, and shown for confirmation.
- **FR-005**: Confirmation MUST write only the ticked pairs, never overwrite an existing id, accept only songs of that album and videos of that playlist, report written and skipped counts, and mark the catalog changed.
- **FR-006**: The album's video search MUST allow several choices and append them to the video list without duplicates; videos already in the list are shown but cannot be chosen.
- **FR-007**: The track page's video search MUST allow one choice and MUST NOT replace a filled link.
- **FR-008**: The artist MUST gain a "YouTube videos" list, filled by pasting or by a multi-choice search on the artist's name, validated like the album's list.
- **FR-009**: Artists stored before this feature MUST read the list as empty; the change MUST reach the catalog bundle.
- **FR-010**: The server MUST check the caller's permission for every search and write (album: album edit, track: track edit, artist: artist edit); the UI hides the actions by the same permissions.
- **FR-011**: Searches MUST run only on a button press, never on page load or typing, and a running search blocks a second one.
- **FR-012**: Quota exhausted, no result and failure MUST each show their own translated message (hu/en/de), after which the action is usable again and manual entry keeps working.
- **FR-013**: The server-side key MUST be provisioned as a secret in both projects together with enabling the YouTube Data API, before the server code is deployed.

### Key Entities

- **Album**: `youtubePlaylistId` (existing), `youtubeVideoIds` (existing) — filled on the form.
- **Track**: `youtubeVideoId` (existing) — written by the confirmed pairing or on the track page.
- **Artist**: `youtubeVideoIds` (**new**, list of video ids or empty).
- **Candidate**: playlist id, title, channel, thumbnail, item count, score.
- **Video result**: video id, title, channel, thumbnail, length, publication year.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For an album with a YouTube Music release, the admin fills the link in one button press, without leaving the form.
- **SC-002**: When the match is not sure, the right album is among at most 5 offered candidates, or nothing is filled.
- **SC-003**: A confirmed pairing of a 10-song album needs one confirmation instead of 10 copy-and-paste rounds, and never overwrites a song filled before.
- **SC-004**: A day's search budget allows about 100 searches; when it runs out, the admin is told so and can still paste by hand.

## Assumptions

- The YouTube Data API v3 with a server-side key (ADR-006); the key never reaches the browser.
- The album matching reuses the existing title normalizing and scoring functions of the Spotify matcher by importing them from `spotify-match.ts`; that file stays import-free, because the Spotify backfill script loads it without compiling (decision of the issue sync, 2026-12-28).
- The track's video search asks for the track edit permission (`updateTrackEntity`), the permission the track page already edits with (decision of the issue sync, 2026-12-28; the architecture doc is corrected).
- The shared video-search window lives in `libs/ui`, because the album and artist forms are libraries and cannot reach the app's shared folder.
- End-to-end tests cannot stub callables today (no functions emulator in the e2e run), so the UI is proven with component tests against a stubbed client.
- Bulk matching of the whole catalog, the collectors' proposal flow, and the Topic-channel playlists (Q-YT-002 b) are out of scope.
- Deploy order: `tofu apply` with the secret value → functions deploy → hosting; all with the maintainer's go-ahead (constitution VIII).
