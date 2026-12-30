# Feature Specification: The YouTube Music search does not find the album

**Feature Branch**: `146-youtube-music-kereses-hiba`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue [#146](https://github.com/zs-soft-2/music-collection/issues/146): "A YouTube Music-keresés nem találja meg az albumot"

**Source Issue**: https://github.com/zs-soft-2/music-collection/issues/146

## Background

On dev, on the form of Xentrix – Allied with the Enemy, the "Keresés a YouTube Musicban" button says "A YouTube Musicban
nincs ilyen album." The album is available in YouTube Music. The point of #138 was that the admin never has to look a
record up and copy its link by hand, so this is a bug, and copying the link by hand is not an accepted workaround.

The call itself succeeded: the server logs show a successful answer for every call. The search ran and found no
candidate. Which of the three possible causes is behind it is not known yet:

- the search does not return the album's list at all;
- it returns the list, but not among the results it reads;
- it returns the list, but the comparison with the album rejects it.

The requirements are written down in `docs/felhasznaloi/youtube.md` (REQ-YT-001, REQ-YT-002, REQ-YT-009) and the decision
Q-YT-002. The search route is described in `docs/technikai/architektura/youtube.md` (A callable, Kvóta).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The admin finds the album that YouTube Music has (Priority: P1)

An admin edits an album that YouTube Music has, and presses "Keresés a YouTube Musicban". The form gets the album's list,
or offers it among the candidates. It does not say that the album does not exist.

**Why this priority**: this is the core promise of the YouTube Music search.

**Independent Test**: press the button on Xentrix – Allied with the Enemy on dev, and check that the field gets the list
or that the list is among the candidates.

**Acceptance Scenarios** (AC-1, AC-2, AC-4):

1. **Given** the album Xentrix – Allied with the Enemy, **When** the admin presses the button, **Then** the form shows the album's YouTube Music list as a sure match or as a candidate.
2. **Given** the measured YouTube answer for this album, **When** the server handles it, **Then** the result is a match or a candidate, proven by an automated test.
3. **Given** the fix needs a new kind of YouTube call, **When** it is documented, **Then** its daily quota cost is in the docs.

---

### User Story 2 - The maintainer knows how well the search works (Priority: P2)

The maintainer sees why the album was not found and how often the search finds albums that YouTube Music has, before and
after the fix.

**Why this priority**: it shows that the fix is general and not only for one album.

**Independent Test**: read the root cause and the before/after hit rate recorded for the issue.

**Acceptance Scenarios** (AC-1, AC-3):

1. **Given** the measurement, **When** it is done, **Then** the root cause is written down with what YouTube returned for this album.
2. **Given** 10 albums of the catalog from different artists, **When** the search runs on them before and after the fix, **Then** both hit rates are recorded.

---

### Edge Cases

- The album has no YouTube Music list at all: the "not found" message is still correct, and the fix must not turn up an unrelated list.
- Several lists match (a deluxe or remastered edition): the candidates are offered, as REQ-YT-002 says.
- The daily quota runs out during a search that now needs more calls: the REQ-YT-009 message appears, as before.
- An album title with characters that differ in YouTube's spelling (accents, punctuation, "&" against "and").

## Acceptance Criteria (issue #146)

| AC   | Given / When / Then                                                                                           | FR / SC                | REQ                    | Verification                                                                                     | Test file                                                                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------- | ---------------------- | ---------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| AC-1 | A gyökérok le van írva a ticketben, mérési adattal: mit adott vissza a YouTube erre az albumra.               | FR-001                 | REQ-YT-001             | manual (diagnosztikai futtatás devben a maintainer jóváhagyásával, a kulcs megjelenítése nélkül) | —                                                                                                                                    |
| AC-2 | A Xentrix – Allied with the Enemy albumra a gomb egyértelmű találatot vagy jelöltet ad.                       | FR-002, FR-003, SC-001 | REQ-YT-001, REQ-YT-002 | functions (regressziós teszt a mért válasszal) + manual (dev)                                    | `apps/functions/src/youtube-client.spec.ts`, `apps/functions/src/youtube-match.spec.ts`, `apps/functions/src/youtube-lookup.spec.ts` |
| AC-3 | Néhány további, YouTube Musicban elérhető album találati aránya a javítás előtt és után a ticketben szerepel. | FR-004, SC-002         | REQ-YT-001             | manual                                                                                           | —                                                                                                                                    |
| AC-4 | Ha a javítás új API-hívást igényel, a kvóta-költsége a doksiban szerepel (REQ-YT-009).                        | FR-005                 | REQ-YT-009             | docs                                                                                             | `docs/technikai/architektura/youtube.md`                                                                                             |

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The root cause MUST be established from what YouTube actually returned for the album, and recorded on the issue.
- **FR-002**: The search MUST find an album that YouTube Music has, and give it as a sure match or as a candidate, whichever of the three causes was behind the miss.
- **FR-003**: The fix MUST NOT offer a list that does not belong to the album: the sure-match and candidate rules of REQ-YT-001 and REQ-YT-002 stay in force.
- **FR-004**: The hit rate MUST be measured on 10 albums of the catalog, from different artists, before and after the fix.
- **FR-005**: Any new kind of YouTube call MUST have its daily quota cost documented, and the search MUST still run only on a button press (REQ-YT-009).

### Key Entities

- **YouTube Music album list**: a playlist whose id starts with `OLAK5uy_`, with a title and the channel it belongs to.
- **Measurement record**: per album, what the search returned and whether it was found, before and after the fix.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Xentrix – Allied with the Enemy is found by one press of the button, with no manual lookup.
- **SC-002**: Of the 10 measured albums that YouTube Music has, the share found after the fix is at least the share found before, and the albums missed are explained.

## Assumptions

- The measurement uses the dev API key and the dev daily quota (about 2,000 of 10,000 units), with the maintainer's go-ahead given on 2026-12-30. The key value is never shown.
- The 10 albums are chosen from the dev catalog (read only) among albums with a Spotify id, from different artists. Whether YouTube Music has each of them is checked from the measurement's own results.
- Deploying the fixed function to dev needs the maintainer's go-ahead.

## Not part of it

- Bulk matching of the whole catalog.
- The playback concept and the separate YouTube Music id of the track: #139, #143, #145.
