# ADR-006: YouTube-keresés a Data API v3-mal, szerveroldali kulccsal

**Állapot:** elfogadott; az album azonosítását (`OLAK5uy_` lista a `search.list`-ből) az
[ADR-007](ADR-007-youtube-music-album-a-topic-csatornabol.md) leváltotta, mert a keresés ilyen listát nem ad vissza.

## Kontextus

A YouTube-integráció ([REQ-YT-001…005](../../felhasznaloi/youtube.md)) az album YouTube Music-albumát és nyilvános
videókat keres. A számok párosításához a lejátszási lista elemei is kellenek, a jelöltek ablakához pedig a cím, a
csatorna és a bélyegkép. Ma a szerver semmit nem kérdez a YouTube-tól, a mezőket az admin kézzel tölti.

A Data API nem ismer „albumot”. A YouTube Music-album egy `OLAK5uy_` kezdetű lejátszási lista, amelyet a kiadó vagy a
YouTube automatikusan hoz létre.

## Döntés

- A keresést a YouTube Data API v3 végzi, a `youtubeLookup` callable-ben, egy `YOUTUBE_API_KEY` secrettel. A kulcs a
  kliensbe nem kerül.
- Albumnak csak az `OLAK5uy_` kezdetű lejátszási lista számít (`search.list`, `type=playlist`). A cím és a csatorna
  egyezése dönt, mint a Spotify-párosításnál.
- A lejátszás továbbra is a beágyazott IFrame-lejátszón fut, a Data API-t nem érinti.

## Következmények

- A napi keret 10 000 egység projektenként, egy keresés kb. 101 egység, vagyis nagyjából 100 keresés naponta. Ez egy
  adminnak elég, tömeges párosításra nem. A kimerült keretet az űrlap kiírja (REQ-YT-009).
- Új secret: a functions-deploy előtt `tofu apply` és a kézi érték kell, különben az egész deploy 403-mal bukik. Az API-t
  mindkét projektben engedélyezni kell.
- Ahol az albumnak nincs `OLAK5uy_` listája (régi feltöltés, rajongói lista), nincs jelölt. Ha a mérés szerint ez gyakori,
  a Topic-csatorna listái második lépésként jöhetnek, egy hívással többért.

## Alternatívák

- **Az AI-gateway webSearch-e.** Nem kell hozzá kulcs, de a találat szöveg, nem strukturált adat. Nincs benne a hossz és
  a csatorna, és a lejátszási lista elemeit sem adja meg a számok párosításához.
- **Nem hivatalos YouTube Music API.** Pontosabban adja az albumokat, de nem dokumentált, bármikor eltörhet, és a
  felhasználási feltételek szerint is kérdéses.
- **Csak kézi beillesztés.** Nincs kvóta és nincs secret, de pont azt a munkát hagyja meg, amit a feature megspórolna.
