# Quickstart: verifying #146

## Automated

```bash
npx nx test functions --testFile=apps/functions/src/youtube-client.spec.ts
npx nx test functions --testFile=apps/functions/src/youtube-match.spec.ts
npx nx test functions --testFile=apps/functions/src/youtube-lookup.spec.ts
npx nx test functions --testFile=apps/functions/src/spotify-match.spec.ts   # positional: false, default unchanged
npx tsc -p apps/functions/tsconfig.app.json --noEmit
npx jest -c libs/domain/music/album/jest.config.ts
npx nx build music-collection && npm run verify:csp
```

Expected: the fixture of the Xentrix – Allied with the Enemy measurement (research R1, probes C, F and F2) gives
`matched`, with the album's tracks paired by title.

## Measurement (AC-3, needs the maintainer's go-ahead; approved on 2026-12-30)

Pipe the key without showing it:
`gcloud secrets versions access latest --secret=YOUTUBE_API_KEY --project music-collection-16676 | python3 -I <probe>`.

- Pick 10 albums with a Spotify id from different artists in the dev catalog (read only).
- Before: today's search (`type=playlist`) per album.
- After: the Topic route per album.
- Record status, tracks and units per album. About 300 units per album: roughly 3,000 in all, over two days if needed.

## Deploy (each step on the maintainer's go-ahead)

1. `firebase deploy --only functions:security:youtubeLookup --project dev` (firebase-tools on Node 24).
2. `npm run deploy:dev` (hosting).
3. On dev, open Xentrix – Allied with the Enemy, press "Keresés a YouTube Musicban", and check that the songs dialog
   opens with the album's tracks (AC-2 manual).
