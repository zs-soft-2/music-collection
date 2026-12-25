# Quickstart: validating #131

Prerequisites: Node 22.18+, Firebase Admin credentials, the `nx` workspace installed. Deploys and
anything that writes to dev need the maintainer's go-ahead (XIX).

## 1. Automated (no shared environment)

```bash
npx nx test functions --testFile=spotify-album.spec.ts   # AC-2, AC-5 (pure), AC-6 (server side)
npx nx test functions --testFile=spotify-match.spec.ts   # the reused logic still green
npx nx test domain-album                                 # AC-1, AC-3, AC-4, AC-6, AC-7
npx tsc -p apps/functions/tsconfig.app.json --noEmit     # the app config, not the empty tsconfig.json
npm run lint && npm run verify:csp                       # after `npm run build`
```

## 2. Credentials (AC-8): no secret step

There is no secret, no `tofu apply` and no deploy precondition. Every user uses their own Spotify app: create one at
developer.spotify.com/dashboard and, on the album form, enter its Client ID and Client secret in the dialog "A te
Spotify-appod kulcsai" (it opens by itself at the first search; later the "Spotify-kulcsaim" button reopens it).

## 3. Deploy and check on dev (AC-5 end to end), with approval

Deploy only the new function, with its codebase name: `firebase deploy --only functions:security:spotifyAlbum`.
Then `npm start`, open `http://127.0.0.1:4200`, sign in as an admin (see `grant-permissions.mjs`), and:

0. Press the button without keys: the dialog opens; enter your own Client ID and Client secret, "Mentés és keresés" runs the search by itself. A wrong key gives "A Spotify nem fogadta el a kulcsokat…" and the dialog reopens.
1. Open an album without a Spotify link, press the button: the field fills, nothing is saved until Save.
2. Open an album with only near matches: the candidate list appears, closing it changes nothing.
3. Confirm the song comparison: the songs get their ids; a song that had one is greyed and unchanged.
4. Sign in without the permission: no button; a direct callable call is refused.
5. Compare with the script: `node tools/sync/backfill-spotify-ids.mjs --env dev --artist "…" --album "…"` (dry run)
   proposes the same ids.
