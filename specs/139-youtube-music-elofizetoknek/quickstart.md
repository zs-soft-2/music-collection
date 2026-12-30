# Quickstart: validating #139

## Automated (no shared environment)

```bash
# the unit and component tests of the feature
npx nx test music-collection --testFile=apps/music-collection/src/app/shared/player/player-sources.spec.ts
npx nx test music-collection --testFile=apps/music-collection/src/app/shared/player/player-request.spec.ts
npx nx test music-collection --testFile=apps/music-collection/src/app/shared/player/player-queue.feature.spec.ts
npx nx test music-collection --testFile=apps/music-collection/src/app/shared/youtube/youtube-playback.store.spec.ts
npx nx test music-collection --testFile=apps/music-collection/src/app/shared/youtube/youtube-embed.spec.ts
npx nx test music-collection --testFile=apps/music-collection/src/app/data/radio/radio-picks.spec.ts
npx nx test music-collection --testFile=apps/music-collection/src/app/data/radio/radio.effect.spec.ts
npx nx test music-collection --testFile=apps/music-collection/src/app/page/artist/artist-videos.spec.ts

# the whole project against the baseline (171 suites / 1802 tests green on dev @ aa60b44e)
npx nx test music-collection

# the checks before review (constitution XII)
npx nx lint music-collection
npx nx build music-collection && npm run verify:csp
```

Expected: everything is green. `verify:csp` needs a fresh build (memory: it reads `dist`), and it needs no new origin.

## Manual, on dev (`npm start`, `http://127.0.0.1:4200`)

Prerequisites:

- the App Check debug token is in place;
- you are signed in with a Google account;
- the external-player consent is given;
- one album with a `youtubePlaylistId` (e.g. one paired in #138/#146);
- one track with a `youtubeMusicVideoId`;
- one artist with own videos, album videos and track videos.

No deploy is needed: the feature has no function, rules or index change.

1. **AC-1**: Profile → Playback. The "YouTube Music" section sits after "Spotify", switched off. Turn it on and reload:
   it is still on. Open another page: the album below offers YouTube Music.
2. **AC-2**: as a subscriber, open the album:
   - YouTube Music is offered next to Spotify;
   - choose it, and the playlist plays;
   - the frame's `src` starts with `https://www.youtube.com/embed/`;
   - the "Megnyitás a YouTube Musicban" link opens `music.youtube.com/playlist?list=…`.

   On the track page, the YouTube Music source plays the track's own id.
3. **AC-3**: switch off. On the same album there is no YouTube Music source and no link. No card in the catalog shows
   the red button, even on an album that has only videos.
4. **AC-4**: on an album whose playlist does not embed (101/150), the panel says it cannot be played here, offers the
   link, and does not start a video. If no such album is at hand, the unit test with the fake player is the evidence.
5. **AC-4b**: signed in to YouTube in the same browser, the playlist plays without ads in Chrome. Repeat in Safari and
   write the result into `docs/technikai/architektura/youtube.md` (Lejátszás).
6. **AC-6 / AC-7**: start a station (e.g. "A hét bandája" or a collection station):
   - every fifth item of "Következik" reads "<Előadó> – videó" with the "videó" badge;
   - while the video plays, the player shows its own title;
   - "next" skips it;
   - a video that does not embed moves on by itself;
   - no video repeats.

   Repeat with the subscription switched off and with a Spotify-only listener: the videos still come.
7. **AC-8**: open the artist:
   - the "Videók" section lists the artist's videos, then album by album the album's and its tracks' videos, each once;
   - a click plays the video on the page.

   An artist with no video has no section. Check the hu, en and de labels.
