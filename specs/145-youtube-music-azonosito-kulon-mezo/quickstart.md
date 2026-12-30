# Quickstart: verifying #145

## Local checks

```bash
npx jest -c apps/functions/jest.config.ts youtube request-schema
npx tsc -p apps/functions/tsconfig.app.json --noEmit
npx jest -c libs/domain/music/album/jest.config.ts
npx jest -c apps/music-collection/jest.config.ts track-page track-stats admin-dashboard
npx nx lint domain-album && npx nx build music-collection && npm run verify:csp
```

Expected: all green. The AC-tagged tests are listed in [plan.md](plan.md) („Functions and their tests”).

## Dev, each step on the maintainer's go-ahead

1. **Functions**:

    ```bash
    firebase deploy --only functions:security:youtubeLookup --project music-collection-16676
    ```

2. **Hosting**, right after: `npm run deploy:dev`. Between steps 1 and 2 an old open tab's pairing save fails once; a
   reload fixes it.
3. **Dry run** (writes nothing). The key comes from Secret Manager inside the command and is never printed:

    ```bash
    YOUTUBE_API_KEY="$(gcloud secrets versions access latest --secret=YOUTUBE_API_KEY --project music-collection-16676)" \
      node tools/sync/backfill-youtube-music-ids.mjs --env dev --report <scratchpad>/yt-move.json
    ```

    Expected:
    - the Xentrix – Allied with the Enemy tracks paired on 2026-12-30 are `move` (`music-track`);
    - clips and live videos are `stay` (`not-a-music-track`);
    - the units used are printed.

4. **`--confirm`**: the same command with `--confirm`. Expected:
    - the moved tracks have `youtubeMusicVideoId` set and `youtubeVideoId` empty;
    - a second dry run reports 0 to move.
5. **Bundle rebuild** (admin Bundle page, or `tools/sync/build-bundles.mjs` on go-ahead). Then a fresh client shows
   the new field on a moved track (read it in DevTools from the track document).
6. **By hand in the app**:
    - Xentrix – Allied with the Enemy form → „Keresés a YouTube Musicban”: the dialog shows the paired rows as filled
      and not selectable (AC-4);
    - a track page → video search → choose: only the public video field fills (AC-3);
    - admin dashboard: the „YouTube-videó” and „YouTube Music-azonosító” counts appear separately (AC-6).

Expected gap (accepted): the moved tracks no longer play from YouTube in the player until #139.
