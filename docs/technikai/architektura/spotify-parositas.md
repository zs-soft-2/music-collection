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

- **Bemenet:** az album uid-ja, és hogy a számokat is kéri-e.
- **Kimenet:** nem ír semmit, hanem visszaadja a találatot: az egyértelmű azonosítót, a közelítő jelölteket
  (azonosító, cím, előadó, pontszám), és a számok párosítását. Az írás külön lépés (lásd az Írás szakaszt).
- A döntés a meglévő `spotify-match.ts` és `spotify-client.ts` függvényeivel történik, nem új logikával.
- A Spotify client id és secret ma csak a környezetből jön, a functions-ben nincs hozzájuk `defineSecret`. Újként
  felvéve **blokkolja a functions-deployt**, amíg a secret nincs a Secret Managerben: előbb `tofu apply` és kézi érték.

## A rétegek a kliensben

Az album űrlap nem store-alapú, ezért a meglévő láncot követjük, a `loadExternal()` mintájára:
`AlbumFormComponent` → `AlbumFormService` → `AlbumStateService` → `AlbumDataService` → a callable kliense
(`httpsCallable`). Az új képesség (keresés, a számok írása) minden rétegben megjelenik: absztrakt osztály a
`libs/api`-ban → implementáció a state és data service-ben → az űrlap service-e → a komponens. A komponens csak a
gombot és az eredményt mutatja, a döntés a service-ben van.

## Jogosultság

Mindkét fajta `requireCaller(request, 'updateAlbumEntity')`-t hív (az `ADMIN` mindent átenged), mint a
`discogsLookup`. A gomb a frontenden ugyanezt a permissiont kéri. Rules-változás nem kell.

## Deploy-igény

- Új callable és új secret: functions deploy, előtte a secret létrehozása.
- A kliens a kideployolt callable-ökkel beszél (az `nx serve` is), ezért a callable deploy nélkül a gomb hibát ad.
- Index és rules változás várhatóan nincs (az album uid-ja alapján olvasunk).

## Az írás

- **Az album azonosítója** nem íródik a callable-ben: az űrlap mezőjébe kerül, és az admin menti (REQ-SPOT-001).
- **A számok azonosítói** a megerősítés után íródnak, a `spotifyAlbum` `apply` fajtájával, amely a
  számok dokumentumait frissíti, az `apps/functions/src/catalog-sync.ts` `stamp` és `touchCatalog('track')` hívásával (a kliens
  `FirestoreSyncService`-e itt nem érhető el), hogy a bundle újraépüljön. Az már kitöltött azonosítót nem írja felül (REQ-SPOT-005).
- Mindkét fajta a szerveren ellenőrzi a jogosultságot (REQ-SPOT-004).
