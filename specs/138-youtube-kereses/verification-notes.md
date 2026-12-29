# Verification notes — #138

| Command                                                                                                              | Result                                                                      | Notes                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx nx test functions`                                                                                              | PASS — 909/909 tests                                                        | all suites passed                                                                                                                                                                                                                                                                                 |
| `npx tsc -p apps/functions/tsconfig.app.json --noEmit`                                                               | PASS — 0 errors                                                             | exit 0                                                                                                                                                                                                                                                                                            |
| `npx jest -c libs/api/jest.config.ts`                                                                                | PASS — 147/147 tests (17/17 suites)                                         |                                                                                                                                                                                                                                                                                                   |
| `npx jest -c libs/ui/jest.config.ts`                                                                                 | PASS — 126/126 tests (14/14 suites)                                         |                                                                                                                                                                                                                                                                                                   |
| `npx jest -c libs/domain/music/album/jest.config.ts`                                                                 | PASS — 125/125 tests (20/20 suites)                                         |                                                                                                                                                                                                                                                                                                   |
| `npx jest -c libs/domain/music/artist/jest.config.ts`                                                                | PASS — 103/103 tests (20/20 suites)                                         |                                                                                                                                                                                                                                                                                                   |
| `npx jest -c apps/music-collection/jest.config.ts src/app/page/track src/app/page/artist src/app/data/track-details` | PASS — 27/27 tests (4/4 suites)                                             |                                                                                                                                                                                                                                                                                                   |
| `npx nx test core-i18n`                                                                                              | PASS — 50/50 tests (5/5 suites)                                             |                                                                                                                                                                                                                                                                                                   |
| `npx nx run-many -t lint`                                                                                            | FAIL (known, pre-existing) — 37 of 38 projects pass, `functions:lint` fails | 39 errors (54 problems incl. 15 warnings). The errors are in the gitignored stale build output `apps/functions/lib/*.d.ts`; `npx eslint apps/functions/src` → 0 errors, 13 warnings. No `apps/functions/lib` file is in `git diff --name-only main...HEAD`. `apps/functions/lib` was not deleted. |
| `npx nx build music-collection`                                                                                      | PASS                                                                        | One budget warning: `musician-page.component.scss` 10.57 kB vs 8.00 kB budget (not a branch file under #138's scope; warning only).                                                                                                                                                               |
| `npm run verify:csp`                                                                                                 | PASS                                                                        | "The hosting CSP matches the built page: 2 inline things hashed, nothing left over." (run after the build)                                                                                                                                                                                        |

## AC-6 bundle

The catalog bundle carries whole Firestore documents, so the new artist field `youtubeVideoIds` rides along without a code change:

- `apps/functions/src/catalog-bundles.ts:456` — the feature bundle is built from `database.collectionGroup(featureKey).get()` and added with `.add(featureKey, snapshot)` (full snapshot, no field projection).
- `apps/functions/src/catalog-bundles.ts:606` — the per-document writer does `builder.add(document)` for each `DocumentSnapshot` (again the whole document).

The `request-schema` test of T033 (`apps/functions/src/request-schema.spec.ts`, `describe('request-schema, the artist youtubeVideoIds (AC-6)')`) asserts the artist `youtubeVideoIds` rule equals the album one; it passed within `nx test functions` (909/909).

## Failures

No new failures. The only failing command is `functions:lint` (part of `run-many -t lint`), caused solely by the known stale gitignored `apps/functions/lib/*.d.ts` output; `apps/functions/src` has 0 lint errors. None of the failing files is among this branch's changed files.

## Tofu plan (T036)

Command: `tofu -chdir=infra/environments/dev plan -no-color -input=false -lock=false -var-file=dev.tfvars`
(A plain run without `-var-file` fails: required variables env, project_id, hosting_sites, firestore_location, build_configuration are unset. The existing, unedited `dev.tfvars` supplies them.)

**Plan: 4 to add, 0 to change, 0 to destroy.**

### Expected (#138)

- `+ google_project_service.enabled["youtube.googleapis.com"]`
- `+ google_secret_manager_secret.youtube_api_key`
- `+ google_secret_manager_secret_iam_member.youtube_api_key_runtime`
- `+ google_secret_manager_secret_iam_member.youtube_api_key_deployer`

### Drift (not from #138)

None. (`module.firebase.data.google_firebase_web_app_config.app` is only "read during apply", a data source, not a change.)

Nothing was applied. Read-only plan only (no `tofu apply`, no state writes, no file edits). The secret value still has to be added by the maintainer after apply (principle VIII).

## Screen captures (T038)

These wait for the dev deploy (tofu apply → API key → functions → hosting). Nothing was deployed from this branch.

## Tofu apply in dev (2026-12-29, approved by the maintainer)

`tofu apply` of a fresh saved plan (`-var-file=dev.tfvars`): **Apply complete! Resources: 4 added, 0 changed, 0 destroyed.**

- `google_project_service.enabled["youtube.googleapis.com"]`
- `google_secret_manager_secret.youtube_api_key` (`projects/music-collection-16676/secrets/YOUTUBE_API_KEY`)
- `google_secret_manager_secret_iam_member.youtube_api_key_deployer` (`roles/secretmanager.viewer`, `ci-deployer`)
- `google_secret_manager_secret_iam_member.youtube_api_key_runtime` (`roles/secretmanager.secretAccessor`, `functions-runtime`)

The secret has no version yet: the API key is added by the maintainer (`gcloud secrets versions add`).

## API key (2026-12-29)

The maintainer created the key "Youtube lookup" (restricted to `youtube.googleapis.com` only, no application
restriction) and added it as version 1 of `YOUTUBE_API_KEY` (state `enabled`, 21:00:04). The value was never read here.

## Functions deploy in dev (2026-12-29, approved by the maintainer)

`firebase deploy --only functions:security:youtubeLookup,functions:security:decideRequest --project dev`
(firebase-tools 15.24.0, Node 24.16.0): **Deploy complete!**

- `security:youtubeLookup(europe-west4)`: create, `ACTIVE`, secret `YOUTUBE_API_KEY`, runtime SA `functions-runtime`
- `security:decideRequest(europe-west4)`: update (the artist `youtubeVideoIds` in `request-schema.ts`)

The CLI re-granted `secretAccessor` to `functions-runtime`, the same binding tofu manages; the dev `tofu plan` stays
"No changes" afterwards.

## Hosting deploy in dev (2026-12-29, approved by the maintainer)

`npm run deploy:dev` at `91f0eeb9` (`nx build music-collection --configuration=dev`, `verify:csp`, then
`firebase deploy --only hosting:app --project dev`): the CSP check passed (2 inline things hashed, nothing left over),
**Deploy complete!**, served at https://music-collection-16676.web.app.

Live check before the deploy (local `nx serve` against the deployed callables): the video plays on a track page. Two
follow-up requests came out of it and go to a separate issue: the video as a source of the same player, and the album's
YouTube panel only with a YouTube Music list.
