# Verification – #139

## Checks

Run on branch `139-youtube-music-elofizetoknek` @ 6729497a, 2026-12-31 (baseline: dev @ aa60b44e, 171 suites / 1802 tests).

| Command | Result |
|---|---|
| `npx nx test music-collection --skip-nx-cache` | green — `Test Suites: 185 passed, 185 total`, `Tests: 1896 passed, 1896 total` (baseline 171 / 1802) |
| `npx tsc -p apps/music-collection/tsconfig.app.json --noEmit` | clean (exit 0, no output) |
| `npm run lint` | exit 0 — `✖ 12 problems (0 errors, 12 warnings)` |
| `npx nx build music-collection` | success (exit 0); only SCSS budget warnings (see below) |
| `npm run verify:csp` | success — "The hosting CSP matches the built page: 2 inline things hashed, nothing left over." |
| `npm run test:rules` | **could not run** in this environment (see below) |

### Lint: warnings in files changed by this branch

12 warnings, all pre-existing style; 0 errors. Of the 11 reported files, only one is in `git diff --name-only origin/dev...HEAD`:

- `apps/music-collection/src/app/shared/player/player.store.ts` 597:21 — `no-non-null-assertion` (`now()!.source`). The line is from commit 4614d0f3a (2026-09-18), not touched by this branch → pre-existing.

The other warnings are in files this branch did not change (jest.config.ts, music-collection-edit.store.ts, record-shelf.component.spec.ts, profile-language.component.ts, embers.ts, equalizer.ts).

### Build: budget warnings

Component SCSS over the 8 kB budget (album-page, release-picker, collection-page, record-shelf, musician-page). None of these files is in the branch diff (the only changed `.scss` is `radio-page.component.scss`, with no warning) → not caused by this branch.

### test:rules

`nx test firestore-rules` runs `firebase emulators:exec …`. Error:

```
/bin/sh: firebase: command not found
```

The `firebase` CLI is not installed (not in `node_modules/.bin`, not in `package.json`, not on PATH). Java is present (openjdk 21.0.11). Not caused by this branch: it changes no rules or `apps/firestore-rules` files. Nothing was installed, per the task limits.

## AC-8 manual

### Guest view (2026-12-31, local `npm start` against dev, headless Chrome 1280 px)

| Artist | URL | Result |
|---|---|---|
| Xentrix | `/artist/RyHcYoWHrcX2r5xI8wSI` | "Videos" section after the discography, and a "Videos" entry in the section navigation. One tile (`IOesVcLjMaQ`). For a guest the tile is a link to `https://www.youtube.com/watch?v=IOesVcLjMaQ` (new tab, `aria-label` "Open Xentrix video on YouTube"), not a play button: guests get no external player. No console errors. |
| Acid Reign | `/artist/6QG9jT9EHIAwygsthPt1` | No section, no navigation entry. |
| Angel Witch | `/artist/discogs-294173` | No section, no navigation entry. |
| Agent Steel | `/artist/TSVSgXegIjLQXVXlL6R5` | No section, no navigation entry. |
| Annihilator | `/artist/Adgi03qOqRdkHTHuqCrG` | No section, no navigation entry. |

Labels: `section.videos` = Videók / Videos / Videos; `ui.videosSection.play` and `.open` exist in hu, en and de. Only the English page was rendered.

### Still open: signed-in check

- **Click plays the video**: a signed-in user who consented to the external player. Clicking a tile should play it in the dock, not open YouTube.
- **Order** (own → album → track videos): Xentrix has a single video, so its page cannot show the order. Use an artist with videos from more than one source. The order is covered by `page/artist/artist-videos.spec.ts` (merging the sources) and `videos-section.component.spec.ts` (tiles in the given order).
