---
name: spotify-match-album
description: Pair one album (and its tracks) with Spotify by running tools/sync/backfill-spotify-ids.mjs with --album. Always a dry run first, writes only after the user approves. Usage: /spotify-match-album <album title> [--artist <name>] [--env dev|prod] [--no-tracks]
---

## User Input

```text
$ARGUMENTS
```

The album title is required; `--artist`, `--env` (default `dev`) and `--no-tracks` are optional. If the title is missing, ask for it.

## Purpose

Fills in `spotifyAlbumId` and `spotifyTrackId` for a single album, with the script from #122. It never overwrites an id that is already set.

## Outline

1. **Check the prerequisites**: `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` are set in the environment (do not print them), `node --version` is 22.18 or newer. If something is missing, say what and stop. Never write the secrets to a file.
2. **Dry run** (no `--confirm`), from the repo root:
   `node tools/sync/backfill-spotify-ids.mjs --env <env> --album "<title>" [--artist "<name>"] [--no-tracks] --limit 0`
3. **Read the output** and tell the user in one short paragraph:
   - how many albums matched the title (several artists can share a title: if more than one, suggest `--artist`);
   - which album id and how many track ids would be written;
   - the albums listed under "to look at" (near misses, never written) with their Spotify link.
4. **Ask for approval** before writing, in a paragraph of its own, naming the album and the environment. For `prod`, say so explicitly.
5. **Only after approval**, run the same command with `--confirm`, and report what was written. If it stopped early (`stopped early:` line), say why and that rerunning continues from there.

## Rules

- Never run with `--confirm` without the approval from step 4.
- The script modifies Firestore data, not repo files, so no ticket is needed to run it; changing the script itself needs one.
- Errors such as "no album matches" mean a spelling or environment mismatch: check both before concluding the album is missing.
