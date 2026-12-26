# Feature Specification: Spotify matching button on the album form

**Feature Branch**: `131-spotify-parositas`

**Created**: 2026-12-24

**Status**: Draft

**Input**: GitHub issue [#131](https://github.com/zs-soft-2/music-collection/issues/131): "Spotify-párosítás gomb az album űrlapján"

**Source Issue**: https://github.com/zs-soft-2/music-collection/issues/131

## Background

Playing an album through Spotify needs the album's Spotify id, and each song needs its own. Until now an admin typed
them in by hand, one record at a time, or ran a command-line script (#122, #130) that matches in bulk. The script is
out of reach of the album form: the admin cannot see what it would do for the album in front of them.

The album form already has a "load missing data" button that fetches the album's details from external sources and
lets the admin review them before saving. This feature gives the form the same kind of help for Spotify. The
requirements are written down in the docs first: `docs/felhasznaloi/spotify-parositas.md` (REQ-SPOT-001…006), with
the screens in `docs/ux/web/spotify-parositas.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fill the album's Spotify link from a search (Priority: P1)

An admin editing an album presses a button next to the Spotify link field. The app looks the album up on Spotify by
its title and artist, and when exactly one album is beyond doubt the same record, the link field is filled in. The
admin reviews it and saves the form as usual.

**Why this priority**: this is the whole point of the ticket: the id the admin used to hunt down by hand arrives in
the form on its own, and it is the only part that is useful without the others.

**Independent Test**: open an album that has no Spotify link, press the button, and check that the field holds the
album's Spotify link while nothing has been saved yet.

**Acceptance Scenarios**:

1. **Given** an album with a title and an artist and an empty Spotify field, **When** the admin presses the button and
   Spotify has the same title by the same artist, **Then** the field is filled with that album's link and the form
   counts as changed but nothing is stored until the admin saves (AC-1).
2. **Given** an album whose Spotify field is already filled, **When** the admin presses the button, **Then** the
   existing link is left alone (AC-3).
3. **Given** the admin presses the button, **When** Spotify has no such album or cannot be reached, **Then** a clear
   message is shown and the button can be pressed again (AC-7).

---

### User Story 2 - Pick from close matches (Priority: P2)

When Spotify has no exact match but has near ones (a live album instead of the studio one, "Part II" instead of
"Part I"), the admin sees the candidates with a link to each, chooses one and only then does it go into the field.

**Why this priority**: a large part of the catalog came from Spotify searches and carries near misses, and choosing
by eye is what the admin did by hand; it never replaces the exact-match rule.

**Independent Test**: use an album that only has near matches on Spotify; the candidates are listed, closing the
list leaves the field untouched, choosing one fills it.

**Acceptance Scenarios**:

1. **Given** only near matches exist, **When** the admin presses the button, **Then** the candidates are listed with
   their Spotify links and nothing is filled in on its own (AC-2, AC-4).
2. **Given** the list is open, **When** the admin chooses one, **Then** its link goes into the field; **When** the
   admin closes the list instead, **Then** the field is unchanged (AC-4).

---

### User Story 3 - Match the songs too (Priority: P2)

After the search the admin can see how the album's songs pair up with the Spotify songs, tick the pairs that are
right and confirm. The songs' Spotify ids are then saved, and a song that already has one is never overwritten.

**Why this priority**: an album plays song by song, so the album link alone is not enough, but songs are a separate
write and can follow the album link.

**Independent Test**: for an album whose songs have no Spotify id, confirm the pairs and check that the ids appear
on the songs, and that a song that had one kept it.

**Acceptance Scenarios**:

1. **Given** the album was found, **When** the admin looks at the song comparison and confirms it, **Then** the
   Spotify ids of the confirmed songs are saved and the catalog is marked as changed (AC-5).
2. **Given** a song already has a Spotify id, **When** the comparison is shown, **Then** that song cannot be ticked
   and is not changed (AC-5).

---

### User Story 4 - Only those who may edit albums can use it (Priority: P1)

The button is shown, and the operations behind it work, only for users who are allowed to edit albums. Everyone else
neither sees the button nor can reach the operations in any other way.

**Why this priority**: the operations spend a shared Spotify quota and change the shared catalog.

**Independent Test**: sign in without the permission and check that the button is missing and the server refuses a
direct call.

**Acceptance Scenarios**:

1. **Given** a user without the album-editing permission, **When** they open the album form, **Then** the button is
   not shown, and a direct call to either operation is refused (AC-6).

---

### Edge Cases

- The title or artist is missing: the button is disabled, as the "load missing data" button is.
- Several albums on Spotify share the title: only the one by the same artist counts as exact.
- Spotify asks the app to slow down: the lookup waits and carries on, or fails with a clear message.
- The album has no songs yet, or only extra songs that belong to a single pressing: the comparison lists only the
  album's own songs and may be empty.
- The admin presses the button twice quickly: the second press does nothing while the first is running.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The album form MUST offer an admin a button that searches Spotify for the album by its title and
  artist and fills the Spotify link field when the match is beyond doubt (REQ-SPOT-001).
- **FR-002**: The match MUST be exact only when the title and the artist are the same; near matches MUST never fill
  a field on their own (REQ-SPOT-002).
- **FR-003**: A Spotify link that is already in the field MUST NOT be replaced by the button (REQ-SPOT-003).
- **FR-004**: When only near matches exist, the form MUST list them with a link each and put only the admin's choice
  into the field (REQ-SPOT-006).
- **FR-005**: The form MUST show how the album's songs pair with the Spotify songs and save the Spotify ids only
  after the admin confirms; a song's existing id MUST NOT be overwritten, and the catalog MUST be marked as changed
  by the save (REQ-SPOT-005).
- **FR-006**: The button and both server operations MUST be available only to users allowed to edit albums, and the
  server MUST check it itself (REQ-SPOT-004).
- **FR-007**: A missing match and a failed lookup MUST each give an understandable message and leave the button
  usable again (REQ-SPOT-001).
- **FR-008**: The search MUST use the access token of the Spotify connection the user already made in their profile;
  nothing is asked a second time on the album form. The token is sent with each request, the server neither stores
  nor logs it, and there is no shared server secret. Without a connection, or when Spotify rejects the token, an
  understandable message MUST say to connect or sign in again in the profile (REQ-SPOT-001, REQ-SPOT-005).
- **FR-009**: Every new label MUST exist in English, Hungarian and German (REQ-SPOT-001).

### Key Entities

- **Album**: has a title, an artist and an optional Spotify id, which is what the form field holds.
- **Song (track)**: belongs to an album, has a position, a title, a length and an optional Spotify id; songs that
  belong to a single pressing are left out of the matching.
- **Spotify candidate**: an album found on Spotify, with its title, artists, link and how closely it matches.

## Acceptance Criteria (issue #131)

Wording as approved by the maintainer at the sync gate on 2026-12-24. AC-8 was later reworded twice on the maintainer's decision: first from a shared server secret to every user's own keys, finally to the access token of the Spotify connection already made in the profile. Two changes were approved with the analysis fixes (same day): the `REQ` column was added, and AC-6 now says "both kinds of the callable" instead of "both callables", because the plan uses one callable with two kinds.

| AC | Given / When / Then | FR / SC | REQ | Verification | Test file |
|---|---|---|---|---|---|
| AC-1 | Adott az admin az album űrlapon, a név és az előadó megvan, a Spotify-link üres; ha a gombra nyom, és a Spotify-on egyértelmű találat van, a mező az album linkjével kitöltődik, az űrlap módosított lesz, de semmi nem íródik | FR-001, SC-001 | REQ-SPOT-001 | unit | `libs/domain/music/album/src/lib/form/component/album-form.service.spec.ts` |
| AC-2 | A párosító függvény csak az azonos című és előadójú találatot jelöli egyértelműnek, a közelítőt nem | FR-002 | REQ-SPOT-002 | functions | `apps/functions/src/spotify-match.spec.ts` |
| AC-3 | A kitöltött Spotify-link mezőt a gomb nem cseréli ki, legfeljebb jelölteket ajánl | FR-003 | REQ-SPOT-003 | unit | `album-form.service.spec.ts` |
| AC-4 | Közelítő találatnál a jelöltek jönnek linkkel; választásra a mezőbe kerül, mégse esetén a mező marad | FR-004, SC-002 | REQ-SPOT-006 | unit | `album-form.service.spec.ts` |
| AC-5 | A számok összevetése megjelenik; megerősítés után a `track` dokumentumokba íródik a `spotifyTrackId` (`stamp` + `touchCatalog('track')`), a kitöltöttet nem írja felül | FR-005, SC-003 | REQ-SPOT-005 | functions + manual (dev, deploy után) | új `apps/functions/src/spotify-album.spec.ts` |
| AC-6 | A `spotifyAlbum` callable mindkét fajtája (`match`, `apply`) és a gomb csak a megfelelő (`updateAlbumEntity`) permissionnel él: a szerver `permission-denied`-ot ad, a gomb nem látszik | FR-006 | REQ-SPOT-004 | functions + unit | `spotify-album.spec.ts`, `album-form.component.spec.ts` |
| AC-7 | Nincs találat vagy hiba esetén érthető üzenet jelenik meg, és a gomb újra használható | FR-007 | REQ-SPOT-001 | unit | `album-form.service.spec.ts` |
| AC-8 | Az album Spotify-párosítása a felhasználó profiljában már összekötött Spotify-kapcsolat tokenjével keres: az űrlapon semmit nem kell másodszor megadni, nincs közös szerver-secret, a szerver a tokent nem tárolja és nem naplózza; ha nincs kapcsolat vagy a Spotify elutasítja a tokent, érthető üzenet jelenik meg (a profilban kell összekötni / újra bejelentkezni) | FR-008 | REQ-SPOT-001, REQ-SPOT-005 | unit | `spotify-album.spec.ts`, `spotify-client.spec.ts`, `spotify-album.client.spec.ts`, `spotify-access-token.provider.spec.ts`, `album-form.service.spec.ts` |
| AC-9 | Minden új felirat megvan `en`, `hu`, `de` nyelven | FR-009 | REQ-SPOT-001 | unit | `libs/core/i18n` ellenőrzés |

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin gets an album's Spotify link into the form with one button press and no copying from
  Spotify, for every album Spotify lists under the same title and artist.
- **SC-002**: No near match ever reaches a field without the admin choosing it: zero fields filled by a near match
  in the tests and in the manual check on dev.
- **SC-003**: Matching one album's songs takes one confirmation, however many songs it has, and no song that already
  had an id loses it.
- **SC-004**: Users without the album-editing permission have no way to start a lookup or a save of Spotify ids.

## Assumptions

- The matching rules of the existing command-line script (#122, #130) are the rules of the button: an exact match is
  the same title by the same artist, and nothing already filled is overwritten.
- The bulk run over the whole catalog stays with the script and is not part of the app.
- Songs that belong to a single pressing (extra tracks) are not matched, as in the script.
- The permission that guards the button is the one that allows editing albums; an admin has it.
- The app talks to the deployed server operations, so the feature works for real only after the maintainer has
  approved a deploy of the new operations. No secret is needed: the search uses the token of the user's Spotify connection from the profile.
- The layer chain follows the album form as it is today (component → form service → state service → data service →
  server operation); this was decided at the sync gate.
