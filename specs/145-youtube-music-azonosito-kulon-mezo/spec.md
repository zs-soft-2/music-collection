# Feature Specification: The track's YouTube Music id in a field of its own

**Feature Branch**: `145-youtube-music-azonosito-kulon-mezo`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue [#145](https://github.com/zs-soft-2/music-collection/issues/145): "A szám YouTube Music-azonosítója külön mezőben"

**Source Issue**: https://github.com/zs-soft-2/music-collection/issues/145

## Background

A track has one YouTube field today, `youtubeVideoId`, and two different things end up in it. The pairing of the album
form (#138, #146) writes the track's YouTube Music id there, and the track page's video search writes a public video
there. By the decision of 2026-12-30 (Q-YT-010), YouTube Music is for subscribers only, and a public video is for
everyone, so the two need separate fields.

The requirements are REQ-YT-003 and REQ-YT-005 in `docs/felhasznaloi/youtube.md`; the decision is Q-YT-010. The data
model and the write are described in `docs/technikai/architektura/youtube.md` (Adatmodell, Az írás), and how a track is
recognised as a YouTube Music track in ADR-007 (the album line of the video's description).

This must be done before #139 and #143, which both build on the two fields.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The pairing fills the YouTube Music id, not the public video (Priority: P1)

An admin pairs the tracks of a saved album with YouTube Music in the album form. The confirmed pairs go into each track's
YouTube Music id. A public video already set on the track stays as it is, and a track whose YouTube Music id is already
filled is shown as filled and is not selectable.

**Why this priority**: this is the split itself; every later YouTube feature reads the two fields.

**Independent Test**: pair an album whose tracks have public videos, and check that the public videos are unchanged and
the YouTube Music ids are filled.

**Acceptance Scenarios** (AC-1, AC-2, AC-4):

1. **Given** a saved album with an own track that has an empty YouTube Music id, **When** the admin confirms its pair, **Then** the track's YouTube Music id is written and its public video is not touched.
2. **Given** a track whose YouTube Music id is filled, **When** the pairing dialog opens, **Then** the row shows the filled id and cannot be selected, and the server does not overwrite it.
3. **Given** an old track without the new field, **When** it is read, **Then** its YouTube Music id is empty (`null`), and the new field reaches the catalog bundle.
4. **Given** the pairs were saved, **When** the dialog reports the result, **Then** the tracks are read back and show the new ids.

---

### User Story 2 - The track page still sets the public video (Priority: P1)

An admin edits a track and searches for its public video. The chosen video goes into the public video field, as before,
and a filled field is not replaced.

**Why this priority**: the split must not break the existing track-page search.

**Independent Test**: on a track page, search a video and choose one; the public video field is filled, the YouTube
Music id is untouched.

**Acceptance Scenarios** (AC-3):

1. **Given** a track with an empty public video field, **When** the admin chooses a found video, **Then** the public video field gets it.
2. **Given** a filled public video field, **When** the admin chooses another video, **Then** the field is not replaced and the "already filled" message appears.

---

### User Story 3 - The values written since #138 move to the right field (Priority: P2)

The maintainer runs a backfill that moves those public-video values which are in fact YouTube Music tracks of the
track's own album into the YouTube Music id. Everything else stays a public video. It is a dry run by default and writes
only with `--confirm`.

**Why this priority**: until it runs, the tracks paired so far keep their id in the wrong field.

**Independent Test**: run the dry run on dev and read its report: which tracks would move and why the others stay.

**Acceptance Scenarios** (AC-5):

1. **Given** a track whose public video's description names the track's album and artist in its album line, **When** the backfill runs with `--confirm`, **Then** the id moves to the YouTube Music id and the public video field is emptied.
2. **Given** a track whose public video is a clip, a live video or a track of another album, **When** the backfill runs, **Then** it stays a public video.
3. **Given** no `--confirm`, **When** the backfill runs, **Then** it only reports and writes nothing.

---

### User Story 4 - The admin statistics count the two fields apart (Priority: P3)

The admin dashboard shows how many tracks have a public video and how many have a YouTube Music id, as two numbers.

**Why this priority**: it shows coverage, but nothing depends on it.

**Independent Test**: open the admin dashboard and check the two counts.

**Acceptance Scenarios** (AC-6):

1. **Given** tracks with a public video, a YouTube Music id, both or neither, **When** the statistics are computed, **Then** each field is counted on its own.

---

### Edge Cases

- A track has both a public video and a YouTube Music id: both stay; the pairing and the track-page search each touch only their own field.
- The backfill finds a value that is a YouTube Music track of another album (a single, a compilation): it stays a public video.
- The video of a value no longer exists or is private: the backfill cannot read its description, so it stays, and the report names it.
- The daily YouTube quota runs out during the backfill: it stops without writing a partial batch, and can be run again.
- An old client still sends the pair under the old name between the functions deploy and the hosting deploy: the request is rejected as invalid, and pressing again after the hosting deploy works.

## Acceptance Criteria (issue #145)

| AC   | Given / When / Then                                                                                                                                                                                                                                                                                                                                         | FR / SC                | REQ                    | Verification                                                  | Test file                                                                                                                                                                                                          |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ---------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-1 | Az `album-apply` a számok `youtubeMusicVideoId` mezőjébe ír, csak üres mezőbe, és a `youtubeVideoId`-hoz nem nyúl.                                                                                                                                                                                                                                          | FR-001, FR-002         | REQ-YT-003             | functions                                                     | `apps/functions/src/youtube-track-writer.spec.ts`, `apps/functions/src/youtube-lookup.spec.ts`                                                                                                                     |
| AC-2 | A szám modellje, mappere és a kérés-sémája ismeri a `youtubeMusicVideoId`-t, validálva. A régi számokon `null`-ként olvasódik, és a mező a katalógus-bundle-be kerül.                                                                                                                                                                                       | FR-003                 | REQ-YT-003             | unit + functions                                              | `apps/functions/src/request-schema.spec.ts`, `apps/functions/src/catalog-bundles.spec.ts`, a szám típusának és olvasásának tesztje                                                                                 |
| AC-3 | A számlap videókeresése továbbra is a `youtubeVideoId`-t tölti, és nem írja felül a kitöltöttet.                                                                                                                                                                                                                                                            | FR-004                 | REQ-YT-005             | unit                                                          | `apps/music-collection/src/app/page/track/track-page.store.spec.ts`                                                                                                                                                |
| AC-4 | A szerver a számpárosításnál a `youtubeMusicVideoId` alapján jelöli a kitöltött és a nem választható sorokat. A kliens a párokat `youtubeMusicVideoId` néven küldi, és a mentés után visszaolvassa a számokat.                                                                                                                                              | FR-002, FR-005         | REQ-YT-003             | functions + unit                                              | `apps/functions/src/youtube-match.spec.ts`, `libs/domain/music/album/src/lib/form/component/youtube/album-youtube.service.spec.ts`, `libs/domain/music/album/src/lib/data/service/album-data.service.impl.spec.ts` |
| AC-5 | Egy visszatöltő script a `youtubeVideoId`-ból áthelyezi a `youtubeMusicVideoId`-ba azokat az értékeket, amelyek videójának leírása art track-albumsorként ennek az albumnak a nevét és előadóját hordozza (ADR-007), és a `youtubeVideoId`-t üríti. A többi érték nyilvános videóként marad. Alapból dry run, írni csak `--confirm`-mal ír, a wrapperen át. | FR-006, FR-007, SC-002 | REQ-YT-003             | functions (unit a döntő függvényre) + manual (dry run devben) | `apps/functions/src/youtube-description.spec.ts` (tervezett)                                                                                                                                                       |
| AC-6 | Az admin statisztika külön számolja a nyilvános videós (`youtubeVideoId`) és a YouTube Music-azonosítós (`youtubeMusicVideoId`) számokat.                                                                                                                                                                                                                   | FR-008                 | REQ-YT-003, REQ-YT-005 | unit                                                          | `apps/music-collection/src/app/data/track-stats/track-stats.effect.spec.ts` (új), `apps/music-collection/src/app/page/admin/dashboard/admin-dashboard.mapper.spec.ts`                                              |

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The track MUST have a YouTube Music id (`youtubeMusicVideoId`) separate from its public video (`youtubeVideoId`).
- **FR-002**: The confirmed pairing MUST write only the YouTube Music id, only into an empty one, and MUST NOT touch the public video; the server MUST decide emptiness and selectability by the YouTube Music id.
- **FR-003**: The new field MUST be validated like the public video id, MUST read as empty on old tracks, and MUST reach the catalog bundle.
- **FR-004**: The track page's video search MUST keep filling only the public video, and MUST NOT replace a filled one.
- **FR-005**: The pairing request MUST carry the pair under the new field's name (decision 2026-12-30); the request with the old name is invalid.
- **FR-006**: A backfill MUST move a public-video value to the YouTube Music id only when the video's description has a YouTube Music album line naming the track's own album and artist (ADR-007), and MUST then empty the public video field.
- **FR-007**: The backfill MUST be a dry run by default, MUST write only with `--confirm`, through the catalog write wrapper, and MUST report each track it moves or leaves, with the reason.
- **FR-008**: The admin statistics MUST count the tracks with a public video and the tracks with a YouTube Music id separately.

### Key Entities

- **Track**: gains `youtubeMusicVideoId` (string or empty, subscriber-only); `youtubeVideoId` stays the public video for everyone.
- **Backfill report**: per track, the old value, the album line read from its description, and the decision (move or stay) with its reason.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: After a pairing, no track's public video has changed.
- **SC-002**: After the backfill on dev, every track paired since #138 has its id in the YouTube Music field, and no clip or live video was moved.

## Assumptions

- **Playback in the meantime (decision 2026-12-30):** the player keeps reading only the public video until #139. Tracks
  whose id moved to the YouTube Music field do not play from YouTube until #139 makes YouTube Music a source for
  subscribers. This gap is accepted.
- The backfill reads the videos' descriptions with the YouTube Data API (`videos.list`, 1 unit per 50 videos) with the dev
  key from Secret Manager; the key value is never shown.
- Deploy order on dev: functions (`youtubeLookup`), right after it hosting, then the backfill dry run, then `--confirm`,
  then the catalog bundle rebuild. Each step needs the maintainer's go-ahead.
- Whether prod needs the backfill is decided by a dry run there, after the prod deploy; that run is outside this issue's
  dev verification.

## Not part of it

- Playback of the YouTube Music id and the subscriber setting: #139, #143.
- More than one public video per track.
