# Spotify-párosítás architektúra

**Követelmények:** [REQ-SPOT-*](../../felhasznaloi/spotify-parositas.md)

## Ami ma megvan

- `apps/functions/src/spotify-match.ts`: a döntés tiszta függvényekben (`matchAlbum`, `matchTracks`,
  `backfillSpotifyIds`, `albumInScope`), tesztelve.
- `apps/functions/src/spotify-client.ts`: albumkeresés és számlista Client Credentials hitelesítéssel, 429-re
  `Retry-After` szerinti újrapróbálással.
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
- A callable a `SPOTIFY_CLIENT_ID` és `SPOTIFY_CLIENT_SECRET` secretet használja (`defineSecret`). Új secretként
  **blokkolja a functions-deployt**, amíg nincs a Secret Managerben: előbb `tofu apply` és kézi érték. A szkript
  továbbra is a környezetből olvassa őket.

## A rétegek a kliensben

Az album űrlap nem store-alapú, ezért a meglévő láncot követjük, a `loadExternal()` mintájára:
`AlbumFormComponent` → `AlbumFormService` → `AlbumStateService` → `AlbumDataService` → `SpotifyAlbumClient`
(`libs/api`, `httpsCallable`). Az új képesség (keresés `matchSpotify$`, a számok írása `applySpotifyTrackIds$`) minden rétegben megjelenik:
absztrakt osztály a `libs/api`-ban → implementáció a state és data service-ben → az űrlap service-e → a komponens.
A komponens csak a gombot és a két ablakot mutatja, a döntés (jelölt választása, jelölések, megerősítés) az
`AlbumFormService`-ben van.

## Jogosultság

Mindkét fajta `requireCaller(request, 'updateAlbumEntity')`-t hív (az `ADMIN` mindent átenged), mint a
`discogsLookup`. A gomb az `AlbumFormService.canMatchSpotify`-jal ugyanezt kéri: `ADMIN` szerep vagy az
`updateAlbumEntity` permission. Rules-változás nem kell.

## Deploy-igény

- Új callable és új secret: functions deploy, előtte a secret létrehozása.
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
