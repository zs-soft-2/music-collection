# Quickstart: validating the YouTube search (#138)

## Local checks (no shared environment)

```bash
npx nx test functions                                   # youtube-client, -match, -lookup, -track-writer specs
npx tsc -p apps/functions/tsconfig.app.json --noEmit
npx jest -c libs/api/jest.config.ts youtube             # client, youtube-link
npx jest -c libs/ui/jest.config.ts youtube-video-picker
npx jest -c libs/domain/music/album/jest.config.ts      # album-youtube.service, form component, data service
npx jest -c libs/domain/music/artist/jest.config.ts     # util, form service
npx jest -c apps/music-collection/jest.config.ts src/app/page/track src/app/page/artist src/app/data/track-details
npx nx run-many -t lint
npx nx build music-collection && npm run verify:csp
```

Expected: all green; the baseline counts in `issue-sync.md` grow only by the new tests.

## Infra (AC-9) — read-only

```bash
tofu -chdir=infra/environments/dev plan
```

Expected: `youtube.googleapis.com` added to `google_project_service.enabled`, a new
`google_secret_manager_secret.youtube_api_key` with its two IAM members; nothing else. (Check first that the plan
shows no unexpected drift — see the PITR note in memory.)

## Deploy order (only with the maintainer's go-ahead, constitution VIII)

1. `tofu apply` in dev (and later prod).
2. Create an API key in the Console, restricted to the YouTube Data API v3; then
   `gcloud secrets versions add YOUTUBE_API_KEY --data-file=- --project <project>`.
3. Functions deploy (the new `youtubeLookup`); without step 1–2 the whole functions deploy fails with 403.
4. Hosting.

## Manual check on dev (after deploy, optional)

- Album without a YouTube Music link (e.g. Opeth – Orchid): "Search on YouTube Music" fills the field; on a saved
  album the songs dialog opens; confirm, reload the track page, the video id is there.
- Album "Videos search": tick two results, the field gains them once each.
- Track page in edit mode: search, choose one; with a filled link the field is not replaced.
- Artist form: paste a link and search on the name; save; reopen — the list is kept. An old artist opens with an
  empty field.
- A user without `updateAlbumEntity` sees no album buttons.
