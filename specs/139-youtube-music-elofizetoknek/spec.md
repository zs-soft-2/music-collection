# Feature Specification: YouTube Music for subscribers, the artist's videos, videos in the radio

**Feature Branch**: `139-youtube-music-elofizetoknek`

**Created**: 2026-12-30

**Status**: Draft

**Input**: GitHub issue [#139](https://github.com/zs-soft-2/music-collection/issues/139): "YouTube Music előfizetőknek a Spotify mintájára, az előadó videói, videók a rádióban"

**Source Issue**: https://github.com/zs-soft-2/music-collection/issues/139

## Background

YouTube Music is the alternative to Spotify. A collector who has a subscription gets it as a source in the player, and
a collector who does not never sees it. Public YouTube videos (clips, live recordings, interviews) are a separate
thing. Everyone can see them, and they are not a stand-in for YouTube Music. The artist's videos are shown on the artist
page, and the radio weaves them in between two records for every listener.

Requirements: REQ-YT-006, REQ-YT-007, REQ-YT-010 and REQ-YT-013 in `docs/felhasznaloi/youtube.md`. Decisions: Q-YT-009
(the subscription is set in the profile, next to Spotify) and Q-YT-011 (the radio weaves videos for everyone). The
technical design is in `docs/technikai/architektura/youtube.md` (Lejátszás, Rádió, Adatmodell, Egy lejátszó), and the
screens are in `docs/ux/web/youtube.md` (Profil: YouTube Music, YouTube Music előfizetőnek, Rádió, Videók szakasz, Előadó
lap). The docs are merged and need no change before the work starts, apart from the Safari result of AC-4b.

Today the app offers YouTube to everyone. An album counts as playable on YouTube, and its card shows the red button,
when it has a playlist **or** a single public video. Every frame loads from the privacy-enhanced domain. The play queue
holds albums only, and the artist page has no videos section. Depends on #145 (the track's YouTube Music id in a field of
its own), which is merged. #143 builds on this feature.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A subscriber turns YouTube Music on in the profile (Priority: P1)

A collector opens the profile and finds a "YouTube Music" section next to "Spotify", with a "Van YouTube
Music-előfizetésem" switch. The switch is off by default. Once turned on, it is saved to the account and applies on every
page and on every device where the collector signs in.

**Why this priority**: every other YouTube Music behaviour depends on knowing who is a subscriber.

**Independent Test**: turn the switch on, reload the app, and check that it is still on and that a YouTube Music album
now offers YouTube Music as a source.

**Acceptance Scenarios** (AC-1):

1. **Given** a collector who never touched the switch, **When** they open the profile, **Then** the "YouTube Music"
   section shows the switch turned off.
2. **Given** the switch is turned on, **When** the collector opens the app on another page or device, **Then** the app
   treats them as a subscriber.

---

### User Story 2 - A subscriber plays an album's YouTube Music playlist (Priority: P1)

A subscriber opens an album that has a YouTube Music playlist. YouTube Music appears as a source next to Spotify, and
the listener can choose it the same way as today. The playlist plays in the page's player, and next to it an "Open in
YouTube Music" link opens the playlist on YouTube Music itself. On a track page, the YouTube Music source plays the
track's own YouTube Music id. A listener signed in to YouTube in the same browser hears it without ads, and needs to
enter no key and no account in the app.

**Why this priority**: this is the YouTube Music alternative itself.

**Independent Test**: as a subscriber signed in to YouTube, open an album with a playlist, choose YouTube Music, and
check that it plays without ads and that the link opens YouTube Music.

**Acceptance Scenarios** (AC-2, AC-4, AC-4b):

1. **Given** a subscriber and an album with a YouTube Music playlist, **When** they open the album, **Then** YouTube
   Music is offered as a source next to Spotify, it plays the playlist, and the "Open in YouTube Music" link points to the
   playlist.
2. **Given** a subscriber on a track page whose track has a YouTube Music id, **When** they play it on YouTube Music,
   **Then** that id plays.
3. **Given** the playlist cannot be embedded (embedding errors 101 or 150), **When** the player tries to load it,
   **Then** it says that the album cannot be played here and offers the link. It does not fall back to videos.
4. **Given** a subscriber signed in to YouTube in the same browser (Chrome and Safari), **When** the playlist plays,
   **Then** no ads play.

---

### User Story 3 - A collector without a subscription never sees YouTube Music (Priority: P1)

A collector who has not turned the switch on sees no YouTube Music anywhere: it is not offered as a source, no link
points to it, and no album card shows the red play button. Public videos still play for them, independently.

**Why this priority**: this is the decision that YouTube Music follows the Spotify pattern; today's behaviour breaks it.

**Independent Test**: with the switch off, browse albums that have a playlist and albums that have only videos, and
check that neither the player nor the cards offer YouTube Music.

**Acceptance Scenarios** (AC-3):

1. **Given** a collector without a subscription, **When** they open an album with a YouTube Music playlist, **Then** the
   player offers no YouTube Music source and shows no link.
2. **Given** a collector without a subscription, **When** they browse album cards, **Then** no card shows the red
   YouTube button, whether the album has a playlist, videos, or both.

---

### User Story 4 - The radio weaves the artist's videos in between records (Priority: P2)

On a radio station, every fifth slot is a video from the artist of the previous record, if that artist has one. This
happens for every listener, whatever source they use, and the same video plays at most once per station. In the "Up
next" list the video shows as "<Artist> – videó" with a "videó" badge, and while it plays it shows its own title. The
listener can skip it like a record, and when a video cannot be embedded, the player moves on by itself.

**Why this priority**: it brings the public videos into listening, but the radio works without it.

**Independent Test**: start a station whose artists have videos, and check that every fifth item of the up-next list is
a labelled video that plays, can be skipped, and does not repeat.

**Acceptance Scenarios** (AC-5, AC-6, AC-7):

1. **Given** the queue, **When** a video item and an album item are added, **Then** both are held, and the existing
   album-only callers behave as before.
2. **Given** a station whose previous record's artist has videos, **When** the fifth slot comes, **Then** it is one of
   that artist's videos, not used before on this station.
3. **Given** a video in the up-next list, **When** the listener looks at the list, **Then** it reads "<Artist> –
   videó" with a "videó" badge, and while playing it shows its own title.
4. **Given** a playing video that cannot be embedded, **When** the player gets the error, **Then** it moves on to the
   next item by itself.

---

### User Story 5 - The artist page shows all of the band's videos (Priority: P2)

Anyone who opens an artist page sees a "Videók" section with all of the band's videos as thumbnails. First come the
artist's own videos, then the albums in discography order, and for each album its videos and then its tracks' videos.
Each video appears once. A click plays the video on the page. If the band has no video at all, the section is not
shown. The section is a shared component that #143 later places on the album and track pages.

**Why this priority**: it makes the videos visible to every listener, but the player works without it.

**Independent Test**: open an artist whose artist record, albums and tracks all carry videos, including one duplicate,
and check the order, that the duplicate appears once, and that a click plays it.

**Acceptance Scenarios** (AC-8):

1. **Given** an artist with own, album and track videos, **When** the page opens, **Then** the "Videók" section lists
   them in that order, album by album in discography order, each once.
2. **Given** an artist with no videos, **When** the page opens, **Then** there is no "Videók" section.
3. **Given** the section, **When** the listener clicks a thumbnail, **Then** the video plays on the page.

---

### Edge Cases

- A subscriber opens an album that has only public videos and no playlist: YouTube Music is not offered as a source.
  The videos are not a YouTube Music album.
- A subscriber has chosen YouTube as the preferred source and opens an album without a playlist: the player chooses
  the way it does for a missing Spotify album, and does not fall back to videos.
- A subscriber turns the switch off while a playlist plays: from then on YouTube Music is not offered. Whether the
  running playlist stops is left to the plan.
- A subscriber who is not signed in to YouTube in the browser: the playlist still plays, with ads (REQ-YT-007).
- The radio: the previous record's artist has no video, or all of them were already used on this station. The slot is
  not filled with a video, and the records go on.
- The radio and a collector without a subscription whose album has only public videos and no Spotify album: the radio
  does not pick it as a record, because the listener has no source for it (decided at the sync gate). Its videos can
  still come in through the weave.
- The artist page: the same video id appears on the artist, on an album and on a track. It is shown once, at its first
  place.
- A video in the artist page section cannot be embedded (101/150): it stays in the list, and the YouTube player's own
  "watch on YouTube" screen is enough (decision of 2026-12-30, not to be filtered out).
- A guest (not signed in) is never a subscriber.

## Acceptance Criteria (issue #139)

| AC    | Given / When / Then | FR / SC | REQ | Verification | Test file |
| ----- | ------------------- | ------- | --- | ------------ | --------- |
| AC-1  | A profilban, a „Spotify” szakasz mellett egy „YouTube Music” szakasz áll „Van YouTube Music-előfizetésem” kapcsolóval. Alapból ki van kapcsolva, fiókszinten mentődik, és minden lapon érvényes. | FR-001, FR-002 | REQ-YT-007 | unit + komponens | `apps/music-collection/src/app/data/youtube/youtube-music.setting.spec.ts` (új), a store spec; `apps/music-collection/src/app/page/profile/component/profile-youtube-music/profile-youtube-music.component.spec.ts` (új) |
| AC-2  | Előfizetőnek, YouTube Music-listás albumon a YouTube Music forrásként jelenik meg a Spotify mellett, a lista szól, és mellette a `https://music.youtube.com/playlist?list=<id>` link áll. A zeneszám lapján a YouTube Music-forrás a szám `youtubeMusicVideoId`-ját játssza. A YouTube Music-forrás a `www.youtube.com/embed/…` címről tölt be. | FR-003, FR-004, FR-005, FR-006 | REQ-YT-007 | unit + komponens | `apps/music-collection/src/app/shared/player/player-sources.spec.ts` (`chooseSource`), `apps/music-collection/src/app/shared/player/player-request.spec.ts`; komponens: a link és a beágyazási cím |
| AC-3  | Nem előfizetőnek a YouTube Music sehol nem jelenik meg: nincs forrásként, nincs link, és nincs piros kártya-gomb. | FR-003, FR-007 | REQ-YT-007 | unit | `apps/music-collection/src/app/shared/player/player-sources.spec.ts` (`chooseSource`, `playableSourcesOf`) |
| AC-4  | Ha az IFrame 101-es vagy 150-es hibát ad a listára, a lejátszó kiírja, hogy az album itt nem játszható, és a linket kínálja. Videókra nem vált. | FR-008 | REQ-YT-007 | unit (fake `YtPlayer`) | `apps/music-collection/src/app/shared/youtube/youtube-playback.store.spec.ts` (új) |
| AC-4b | Egy előfizető, aki ugyanabban a böngészőben be van jelentkezve a YouTube-ra, reklám nélkül hallja a listát, a „Megnyitás a YouTube Musicban” link pedig a YouTube Music saját felületén nyitja meg. Ellenőrizve Chrome-ban és Safariban; a Safari eredménye a doksiba kerül. | FR-006, SC-001 | REQ-YT-007 | manual: dev | — (a Safari eredménye: `docs/technikai/architektura/youtube.md`) |
| AC-5  | A sor `album` és `video` elemet is tud tartani. A meglévő hívók viselkedése nem változik. | FR-009 | REQ-YT-010 | unit | `apps/music-collection/src/app/shared/player/player-queue.feature.spec.ts` (új) |
| AC-6  | A rádió minden ötödik helyre videót tesz az előző lemez előadójától, ha van neki, mindenkinek, a forrástól függetlenül. Egy videó állomásonként egyszer szerepel. | FR-010, FR-011 | REQ-YT-010 | unit | `apps/music-collection/src/app/data/radio/radio-picks.spec.ts`, `apps/music-collection/src/app/data/radio/radio.effect.spec.ts` (új) |
| AC-7  | A „Következik” listában a videó „<Előadó> – videó” felirattal és „videó” jelzéssel látszik, lejátszás közben a saját címével. Átugorható, és beágyazási hibánál a lejátszó magától továbblép. Fordítás hu/en/de. | FR-012, FR-013, FR-016 | REQ-YT-010 | komponens + manual: dev | `apps/music-collection/src/app/shared/player/player-station.component.spec.ts` (új), `apps/music-collection/src/app/shared/youtube/youtube-playback.store.spec.ts` (továbblépés) |
| AC-8  | Az előadó lapján a „Videók” szakasz mindenkinek mutatja a zenekar összes videóját bélyegképekkel. Bekerülnek az előadó saját videói, aztán diszkográfia-sorrendben albumonként az album videói és a számai videói, mindegyik egyszer. Kattintásra a lapon belül szólnak. Ha egy videó sincs, a szakasz nem jelenik meg. A szakasz közös komponens. Fordítás hu/en/de. | FR-014, FR-015, FR-016, SC-002 | REQ-YT-006, REQ-YT-013 | unit + komponens + manual: dev | az összegyűjtés és a sorrend unit tesztje (új, a plan nevezi meg); `apps/music-collection/src/app/shared/youtube/` alatti szakasz-komponens spec (új) |

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: A collector MUST be able to state in the profile, in a "YouTube Music" section next to "Spotify", that they
  have a YouTube Music subscription. The default is off. (AC-1)
- **FR-002**: The subscription MUST be saved to the collector's account and MUST apply on every page and device where
  they sign in. A guest is never a subscriber. (AC-1)
- **FR-003**: The player MUST offer YouTube Music as a source only to a subscriber, and only for an album that has a
  YouTube Music playlist (or, on a track page, a track that has a YouTube Music id). Public videos alone MUST NOT make
  YouTube Music a source. (AC-2, AC-3)
- **FR-004**: On a track page, the YouTube Music source MUST play the track's YouTube Music id. (AC-2)
- **FR-005**: Next to a playing YouTube Music playlist, the player MUST show an "Open in YouTube Music" link to
  `https://music.youtube.com/playlist?list=<id>`. (AC-2)
- **FR-006**: The YouTube Music source MUST load from the regular YouTube embed address, so that the browser's own
  YouTube sign-in applies and a signed-in subscriber hears no ads. Public videos MAY stay on the privacy-enhanced domain.
  The listener MUST NOT need to enter a key or an account. (AC-2, AC-4b)
- **FR-007**: To a collector without a subscription, the app MUST show no YouTube Music source, no YouTube Music link and
  no red YouTube play button on album cards. (AC-3)
- **FR-008**: When an embedded YouTube Music playlist fails with embedding errors 101 or 150, the player MUST say that
  the album cannot be played here and MUST offer the link. It MUST NOT fall back to the album's videos. (AC-4)
- **FR-009**: The play queue MUST be able to hold both album items and video items. Existing behaviour of album-only use
  MUST stay the same. (AC-5)
- **FR-010**: A radio station MUST put a video into every fifth slot, taken from the artist of the previous record, if
  that artist has a video not yet used on the station. This MUST happen for every listener, whatever source they use.
  (AC-6)
- **FR-011**: A video MUST appear at most once per station. (AC-6)
- **FR-012**: In the "Up next" list, a video item MUST read "<Artist> – videó" with a "videó" badge, and while playing it
  MUST show the video's own title. It MUST be skippable like a record. (AC-7)
- **FR-013**: When a video item in the queue fails to embed, the player MUST move on to the next item by itself. (AC-7)
- **FR-014**: The artist page MUST show, to everyone, a "Videók" section with all of the band's videos as thumbnails, in
  this order: the artist's own videos, then for each album in discography order the album's videos and then its tracks'
  videos (in track order). Each video id MUST appear once, at its first place. With no video at all, the section MUST NOT
  be shown. (AC-8)
- **FR-015**: Clicking a video in the section MUST play it on the page, through the page's player. The section MUST be a
  shared component that takes a list of video ids, so the album and track pages can reuse it (#143). (AC-8)
- **FR-016**: Every new label MUST be translated to Hungarian, English and German. (AC-7, AC-8)
- **FR-017**: An album MUST count as a playable radio record only if the listener has a source for it (Spotify, or for a
  subscriber the YouTube Music playlist). Public videos alone MUST NOT make an album a radio record; they come in through
  the weave of FR-010. (decided at the sync gate; supports AC-3 and AC-6)

### Key Entities

- **YouTube Music subscription setting**: a per-account flag, off by default, stored with the collector's other
  settings. The existing security rules for a collector's own settings already cover it.
- **Queue item**: either an album (as today) or a video (video id, artist, and the title once known).
- **Band video list**: the ordered, de-duplicated video ids of an artist, built from the artist's videos, the albums'
  videos and the tracks' public videos.
- Existing fields read: `album.youtubePlaylistId` (the YouTube Music playlist), `album.youtubeVideoIds`,
  `artist.youtubeVideoIds`, `track.youtubeVideoId` (public video), `track.youtubeMusicVideoId` (#145).

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A subscriber signed in to YouTube in the same browser hears a YouTube Music playlist with no ads in Chrome
  and in Safari (or the Safari limitation is recorded in the docs).
- **SC-002**: On an artist page, 100% of the band's distinct videos (artist, albums, tracks) appear in the "Videók"
  section, none twice.
- **SC-003**: A collector without a subscription sees YouTube Music in 0 places across the album page, the track page,
  the album cards and the player.
- **SC-004**: On a station whose artists have videos, every fifth item is a video and no video repeats during the
  station.

## Assumptions

- The album's existing `youtubePlaylistId` is the YouTube Music playlist (as the data model docs say), so no new album
  field is needed.
- Where the artist page gets its tracks from for the track videos (the track catalogue or a per-album query) is decided
  by the plan, weighing the catalogue's read cost (decided at the sync gate; `docs/technikai/architektura/youtube.md`
  "Egy lejátszó").
- The rules need no change: a collector's own settings are already readable and writable only by them.
- The Content-Security-Policy already allows both `www.youtube.com` and `www.youtube-nocookie.com` frames.
- What happens to a running playlist when the switch is turned off mid-play is left to the plan; a reasonable default is
  that it stops being offered from the next play on.

## Not part of it

- The album's and the track's "Videók" section, the track's video in the page's player, and the condition of the album
  page's frame (the album videos no longer bringing up the frame): #143.
- Showing the video's own title in the album page frame's header in place of "Video N", and the one-source-at-a-time
  effect: #143 (the architecture doc's "Egy lejátszó" list). This feature only reads the title (`getVideoData`) and uses
  it in the radio's up-next list (AC-7).
- Controlling the YouTube Music app: the app only opens it.
