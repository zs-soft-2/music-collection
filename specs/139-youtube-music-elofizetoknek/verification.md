# Verification: YouTube Music előfizetőknek — issue #139 — 139-youtube-music-elofizetoknek @ e7045dee — 2026-12-31
**Result**: GAPS  (6 ✅ · 3 ⚠️ · 0 ❌)

Paths are relative to `apps/music-collection/src/app/`. The branch has been merged into `dev` step by step, so the
change set is the commits whose subject ends with `(#139)` in `5ff61012..HEAD`. The #145 commits in the same range are
not part of it.

## Acceptance criteria

| AC | criterion | verdict | evidence |
|---|---|---|---|
| AC-1 | "YouTube Music" profile section with the subscriber switch, off by default, saved per account | ✅ | `profile-youtube-music.component.spec.ts` 3/3, `youtube-music.setting.spec.ts` 4/4, `player-youtube-music.feature.spec.ts` 4/4 · `data/youtube/youtube-music.setting.ts:11`, `shared/player/player-youtube-music.feature.ts:31` |
| AC-2 | For a subscriber YouTube Music is a source, the list plays, the music link stands beside it; the track page plays `youtubeMusicVideoId`; loads from `www.youtube.com` | ✅ | `player-sources.spec.ts` (AC-2 5/5), `player-request.spec.ts`, `youtube-panel.component.spec.ts` (AC-2 4/4), `youtube-dock.component.spec.ts` (AC-2 4/4), `youtube-embed.spec.ts` 8/8 · `shared/player/player-sources.ts:58`, `shared/youtube/youtube-embed.ts:29,63`, `shared/player/player-request.ts:52` |
| AC-3 | For a non-subscriber YouTube Music shows nowhere | ✅ | `player-sources.spec.ts` (AC-3 5/5), `profile-playback.component.spec.ts` 2/2, `player-request.spec.ts` "leaves the YouTube Music track and playlist out for a non-subscriber" (new, failed before `e7045dee`) · `player-sources.ts:65`, `player-request.ts` `youtubeAlbumOf(request, subscribed)` |
| AC-4 | Embed error 101/150 on the list: "cannot be played here" plus the link, no switch to videos | ✅ | `youtube-playback.store.spec.ts` (AC-4 9/9), `youtube-panel.component.spec.ts` (AC-4 4/4), `youtube-playback.effect.spec.ts` 3/3 · `shared/youtube/youtube-playback.store.ts:152,161`, `data/youtube/youtube-playback.effect.ts:48` |
| AC-4b | Ad-free for a subscriber signed in to YouTube, in Chrome and Safari; Safari result in the doc | ⚠️ not verified | Manual (T031). Needs the maintainer's YouTube Music subscription in the browser |
| AC-5 | The queue holds `album` and `video` items; existing callers unchanged | ✅ | `player-queue.feature.spec.ts` (AC-5 8/8, including "passes over a video that could not go on", new) · `shared/player/player-queue.feature.ts:47` |
| AC-6 | The radio puts a video of the previous record's band at every fifth place, for everyone; each video once | ✅ | `radio.effect.spec.ts` 6/6, `radio-picks.spec.ts` 26/26 · `data/radio/radio.effect.ts` `items$` → `weaveVideos` |
| AC-7 | "Up next" shows "<band> – video" with a badge, its own title while playing, skippable, moves on by itself on an embed error; hu/en/de | ⚠️ partly | Automated part green: `player-station.component.spec.ts` 7/7, `player.store.video.spec.ts` 7/7, `youtube-playback.store.spec.ts` (AC-7), `player-request.spec.ts` (`youtubeNowTitle`) · `shared/player/player-station.component.ts:121`, `player.store.ts` `playVideo`. The manual check on dev (T032) is still open |
| AC-8 | Artist page "Videók": all the band's videos, own → album → track, each once, plays on the page, absent without videos, shared component; hu/en/de | ⚠️ partly | `artist-videos.spec.ts` 4/4, `videos-section.component.spec.ts` 3/3, `album-details.effect.spec.ts` 7/7, `player.store.video.spec.ts` "makes way for the video" (new) · `page/artist/artist-videos.ts`, `page/artist/artist-page.component.html:313`. Guest view observed (see "AC-8 manual" below). The signed-in click-to-play and the order across sources are still open |

## Docs

| REQ | evidence | verdict |
|---|---|---|
| REQ-YT-006 Videos at the artist | as AC-8 | ⚠️ (AC-8 manual open) |
| REQ-YT-007 YouTube Music for subscribers only | as AC-1–AC-4 | ⚠️ (AC-4b manual open) |
| REQ-YT-010 The artist's videos in the radio | as AC-5–AC-7 | ⚠️ (AC-7 manual open) |
| REQ-YT-013 Every video where it belongs | the artist page part, as AC-8. The album and track page part is ticketed to #143 (open), as the requirement's ticket line says | ⚠️ |

- No deviation line names #139, and none was added.
- Docs changes are on the branch: `docs/felhasznaloi/youtube.md`, `docs/technikai/architektura/youtube.md`, `docs/ux/web/youtube.md`, 8 captures under `docs/ux/web/img/youtube/` (T033, from the implemented app).
- ⚠️ Undocumented: the station ends when the listener plays a video from a "Videók" section (`e7045dee`). The "N more videos waiting" line when only videos are left (`417c2e8f`) is not in the UX doc either. Each needs a sentence in `docs/ux/web/youtube.md` or a decision to drop it.

## Regressions

| test | baseline (`issue-sync.md`) | now |
|---|---|---|
| `music-collection` jest | 171 suites, 1802 tests, green | 186 suites, 1912 tests, green |
| `npx nx run-many -t test --exclude=firestore-rules,functions` | — | 35 projects green |
| `test:rules` | — | not run: no Firebase CLI on this machine (see "test:rules" below) |

## Constitution

- III (a test proves the change): every AC with an automated method has passing tests. The fix commits came with tests that fail without the fix (checked for `e7045dee`: 8 new tests, all red without the source change).
- IV (no change without a ticket): ⚠️ `61afadb7 fix(youtube): fill the album's YouTube Music link from YouTube Music's own search` has no `(#139)` in its subject.
- V–VII (layers, logic in the store): the artist page's video click now goes Component → PlayerStore → YoutubePlaybackStore (`e7045dee`). No component or store injects a repository.
- VIII (no deploy without the maintainer): nothing deployed or written to a shared environment. Dry runs only: `backfill-youtube-music-ids.mjs --artist Xentrix` and `build-genre-bundles.mjs --genres rock`.
- XV (CSP): `www.youtube.com` was already in `frame-src`, and `verify:csp` passes.
- Stack rule "no inline templates": ❌ two new components use one: `page/profile/component/profile-youtube-music/profile-youtube-music.component.ts` and `shared/youtube/videos-section.component.ts`. The app does it in 112 of 180 components, so the rule and the practice differ. The maintainer decides between moving the two templates out and amending the rule.

## Code review

`/code-review medium` on the #139 commits found 7 findings, all rated important:

| # | finding | outcome |
|---|---|---|
| 1 | A woven video that could not go on (YouTube not drivable) stalled the station | fixed `e7045dee` |
| 2 | A non-subscriber's track page offered the YouTube Music track and list (AC-3) | fixed `e7045dee` |
| 3 | A "Videók" click skipped PlayerStore, so Spotify could play under it | fixed `e7045dee` |
| 4 | `videoOnAir` matches by album uid, and `turnedFor` compares by object identity | not changed: the artist page loads `videos:<label>`, never `video:<id>`, and a "Videók" click now ends the station. No reachable path could be shown in a test |
| 5 | The radio dispatched the artist list action on every empty emission | fixed `e7045dee` |
| 6 | The stage left a YouTube Music track floating in a corner | fixed `e7045dee` |
| 7 | `playVideo` did not pause the page's Spotify frame | fixed `e7045dee` |

## Open items

- T031 (AC-4b) and T032 (AC-2, AC-3, AC-7 manual): need the maintainer's signed-in browser.
- T029: the guest part is done; the signed-in click-to-play and the order across sources are not.
- Seen by the maintainer on dev: the artist page showed YouTube Music tracks (cover-art thumbnails) as videos. The code reads only the tracks' `youtubeVideoId`. On dev that field is empty for those tracks, because the #145 backfill moved the ids on 2026-12-30 at 19:38. The rock genre bundle was built at 09:01 the same day, before the backfill, and a genre-scoped client moves forward only with a new bundle. The fix is to rebuild the rock genre bundle on dev (`build-genre-bundles.mjs --env dev --genres rock --confirm`), which needs the maintainer's go-ahead. The dry run was clean: 41,559 documents.
- The two undocumented behaviours under "Docs".
- The inline-template rule (Constitution) and the untagged `61afadb7`.
- `test:rules` on a machine with the Firebase CLI.

## PR summary

The branch was merged into `dev` piece by piece, so no separate PR is needed for the code. This text is for closing the issue:

YouTube Music for subscribers, the band's videos on the artist page and in the radio (#139).

- A "YouTube Music" profile switch. Only a subscriber sees YouTube Music as a source, on cards and in the source pickers. It plays the album list, or the track's own YouTube Music video, with a link to YouTube Music.
- An embed refusal (101/150) says the album cannot be played here and offers the link.
- The queue holds records and videos. The radio weaves a video of the previous record's band at every fifth place, for everyone. Up next names it "<band> – video", and the stage shows it centred.
- The artist page has a "Videók" section with all of the band's videos.

| AC | verdict |
|---|---|
| AC-1 | ✅ |
| AC-2 | ✅ |
| AC-3 | ✅ |
| AC-4 | ✅ |
| AC-4b | ⚠️ manual pending |
| AC-5 | ✅ |
| AC-6 | ✅ |
| AC-7 | ⚠️ manual pending |
| AC-8 | ⚠️ signed-in check pending |

Closes #139

## Earlier records

### Checks (T030)

Run on branch `139-youtube-music-elofizetoknek` @ 6729497a, 2026-12-31 (baseline: dev @ aa60b44e, 171 suites / 1802 tests).

| Command | Result |
|---|---|
| `npx nx test music-collection --skip-nx-cache` | green — `Test Suites: 185 passed, 185 total`, `Tests: 1896 passed, 1896 total` (baseline 171 / 1802) |
| `npx tsc -p apps/music-collection/tsconfig.app.json --noEmit` | clean (exit 0, no output) |
| `npm run lint` | exit 0 — `✖ 12 problems (0 errors, 12 warnings)` |
| `npx nx build music-collection` | success (exit 0); only SCSS budget warnings (see below) |
| `npm run verify:csp` | success — "The hosting CSP matches the built page: 2 inline things hashed, nothing left over." |
| `npm run test:rules` | **could not run** in this environment (see below) |

#### Lint: warnings in files changed by this branch

12 warnings, all pre-existing style; 0 errors. Of the 11 reported files, only one is in `git diff --name-only origin/dev...HEAD`:

- `apps/music-collection/src/app/shared/player/player.store.ts` 597:21 — `no-non-null-assertion` (`now()!.source`). The line is from commit 4614d0f3a (2026-09-18), not touched by this branch → pre-existing.

The other warnings are in files this branch did not change (jest.config.ts, music-collection-edit.store.ts, record-shelf.component.spec.ts, profile-language.component.ts, embers.ts, equalizer.ts).

#### Build: budget warnings

Component SCSS over the 8 kB budget (album-page, release-picker, collection-page, record-shelf, musician-page). None of these files is in the branch diff (the only changed `.scss` is `radio-page.component.scss`, with no warning) → not caused by this branch.

#### test:rules

`nx test firestore-rules` runs `firebase emulators:exec …`. Error:

```
/bin/sh: firebase: command not found
```

The `firebase` CLI is not installed (not in `node_modules/.bin`, not in `package.json`, not on PATH). Java is present (openjdk 21.0.11). Not caused by this branch: it changes no rules or `apps/firestore-rules` files. Nothing was installed, per the task limits.

### AC-8 manual

#### Guest view (2026-12-31, local `npm start` against dev, headless Chrome 1280 px)

| Artist | URL | Result |
|---|---|---|
| Xentrix | `/artist/RyHcYoWHrcX2r5xI8wSI` | "Videos" section after the discography, and a "Videos" entry in the section navigation. One tile (`IOesVcLjMaQ`). For a guest the tile is a link to `https://www.youtube.com/watch?v=IOesVcLjMaQ` (new tab, `aria-label` "Open Xentrix video on YouTube"), not a play button: guests get no external player. No console errors. |
| Acid Reign | `/artist/6QG9jT9EHIAwygsthPt1` | No section, no navigation entry. |
| Angel Witch | `/artist/discogs-294173` | No section, no navigation entry. |
| Agent Steel | `/artist/TSVSgXegIjLQXVXlL6R5` | No section, no navigation entry. |
| Annihilator | `/artist/Adgi03qOqRdkHTHuqCrG` | No section, no navigation entry. |

Labels: `section.videos` = Videók / Videos / Videos; `ui.videosSection.play` and `.open` exist in hu, en and de. Only the English page was rendered.

#### Still open: signed-in check

- **Click plays the video**: a signed-in user who consented to the external player. Clicking a tile should play it in the dock, not open YouTube.
- **Order** (own → album → track videos): Xentrix has a single video, so its page cannot show the order. Use an artist with videos from more than one source. The order is covered by `page/artist/artist-videos.spec.ts` (merging the sources) and `videos-section.component.spec.ts` (tiles in the given order).
