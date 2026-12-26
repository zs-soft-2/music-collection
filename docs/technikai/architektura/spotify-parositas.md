# Spotify-párosítás architektúra

**Követelmények:** [REQ-SPOT-*](../../felhasznaloi/spotify-parositas.md)

## Ami ma megvan

- `apps/functions/src/spotify-match.ts`: a döntés tiszta függvényekben (`matchAlbum`, `matchTracks`,
  `backfillSpotifyIds`, `albumInScope`), tesztelve.
- `apps/functions/src/spotify-client.ts`: albumkeresés és számlista a felhasználó `accessToken`-jével (nincs
  client-credentials; 401-re nincs újrapróba), 429-re `Retry-After` szerinti újrapróbálással.
- `tools/sync/backfill-spotify-ids.mjs`: a tömeges visszatöltő, `--confirm` nélkül dry run. A client id és secret a
  környezetből jön.
- Az album űrlap (`libs/domain/music/album`, `AlbumFormComponent`) a külső adatot a `loadExternal()`-lal tölti be
  (MusicBrainz, majd Discogs), az összevetés párbeszédablakában. A Spotify-link mezője (`spotify`) az
  `parseSpotifyAlbumId`-dal validál.

## A callable

Egyetlen új `onCall`, a `spotifyAlbum`, `kind` mezővel (`match`, `apply`), mint a `discogsLookup`: minden új function 0,5 vCPU-t eszik a régió 20 vCPU-s kvótájából.

- **`match` bemenete:** az űrlap előadója és címe (és éve), az album uid-ja, ha az album már mentett (csak ekkor
  párosít számokat), és az admin által választott `spotifyAlbumId`, amely kihagyja a keresést. Az `apply` bemenete:
  az album uid-ja, a `spotifyAlbumId` és a `{ trackUid, spotifyTrackId }` párok.
- **`match` kimenete:** nem ír semmit, hanem visszaadja a státuszt (`matched`, `unsure`, `none`), az egyértelmű
  azonosítót, a közelítő jelölteket (legfeljebb 5, `rankAlbumCandidates`) és a számok párosítását (`pairSongs`;
  csak a saját, `releaseUid` nélküli számok). Az írás külön lépés (lásd az Írás szakaszt). A szerződés:
  `specs/131-spotify-parositas/contracts/spotify-album-callable.md`.
- A döntés a meglévő `spotify-match.ts` és `spotify-client.ts` függvényeivel történik, nem új logikával.
- **A Spotify-token kérésenként érkezik.** Nincs közös szerver-secret, nincs `defineSecret`, a tofu-ban sincs secret:
  minden kérés `accessToken` mezőt hordoz, a felhasználó profiljában már összekötött Spotify-fiók tokenjét. A szerver a
  jogosultság-ellenőrzés **után** olvassa, formailag ellenőrzi (`/^[A-Za-z0-9._~+/=-]{20,2048}$/`, különben
  `invalid-argument`), és vele kérésenként hozza létre a Spotify klienst (`deps.spotifyFor(accessToken)`); nem tárolja
  és nem naplózza. Ha a Spotify 400/401-gyel elutasítja, a callable `failed-precondition`-t ad („A Spotify nem fogadta
  el a bejelentkezést.”). A tömeges szkript továbbra is a környezetből olvassa a sajátját.

## A rétegek a kliensben

Az album űrlap nem store-alapú, ezért a meglévő láncot követjük, a `loadExternal()` mintájára:
`AlbumFormComponent` → `AlbumFormService` → `AlbumStateService` → `AlbumDataService` → `SpotifyAlbumClient`
(`libs/api`, `httpsCallable`). A kliens a tokent az injektálható `SPOTIFY_ACCESS_TOKEN` függvényből kapja
(`libs/api/src/lib/core/spotify/spotify-access.ts`), és minden `match`/`apply` kérésre rárakja. Az app ezt a
`provideSpotifyAccessToken()`-nel köti be (`apps/music-collection/src/app/data/spotify/`): a token a
`SpotifyPlaybackEffect.accessToken()`-ből jön (lejárat előtt frissítve), a lejátszó kódját lazy tölti. Ha a felhasználó
még nem kötötte össze a Spotifyt, a kliens nem hívja a szervert (`SpotifyAccessMissingError`), az űrlap pedig a profilra
utaló üzenetet mutat. Az új képesség (keresés `matchSpotify$`, a számok írása `applySpotifyTrackIds$`) minden rétegben megjelenik:
absztrakt osztály a `libs/api`-ban → implementáció a state és data service-ben → az űrlap service-e → a komponens.
A komponens csak a gombot és a két ablakot mutatja, a döntés (jelölt választása, jelölések, megerősítés) az
`AlbumFormService`-ben van.

## Jogosultság

Mindkét fajta `requireCaller(request, 'updateAlbumEntity')`-t hív (az `ADMIN` mindent átenged), mint a
`discogsLookup`. A gomb az `AlbumFormService.canMatchSpotify`-jal ugyanezt kéri: `ADMIN` szerep vagy az
`updateAlbumEntity` permission. Rules-változás nem kell.

## Deploy-igény

- Új callable: functions deploy. Secret-előfeltétel nincs (nincs `defineSecret`, nincs tofu-secret).
- A kliens a kideployolt callable-ökkel beszél (az `nx serve` is), ezért a callable deploy nélkül a gomb hibát ad.
- Index és rules változás várhatóan nincs (az album uid-ja alapján olvasunk).

## Az írás

- **Az album azonosítója** nem íródik a callable-ben, sosem: az űrlap mezőjébe kerül, és az admin menti (REQ-SPOT-001).
- **A számok azonosítói** a megerősítés után íródnak, a `spotifyAlbum` `apply` fajtájával. Csak azt a párt fogadja
  el, ahol a szám az albumé, nincs `releaseUid`-ja, nincs még azonosítója, és az azonosító szerepel az album Spotify
  számlistáján; a többit a `skipped` számolja (REQ-SPOT-005).
- Az írás (`spotify-track-writer.ts`) **egyetlen tranzakció**: a számok dokumentumai az `apps/functions/src/catalog-sync.ts`
  `stamp`-jét kapják, a `track` feature egyszer `touchCatalog`-ot, hogy a bundle újraépüljön. A tranzakción belül
  újra megnézi, hogy a számnak még nincs-e azonosítója, így párhuzamos írást nem ír felül.
- Mindkét fajta a szerveren ellenőrzi a jogosultságot (REQ-SPOT-004).
