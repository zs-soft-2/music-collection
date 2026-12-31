# ADR-007: A YouTube Music-album számai az előadó Topic-csatornájából

**Állapot:** elfogadott (2026-12-30). Részben leváltja az [ADR-006](ADR-006-youtube-data-api-szerveroldali-kulccsal.md)-ot:
a szerveroldali kulcs és a Data API marad, az album azonosítása változik.

## Kontextus

Az ADR-006 szerint albumnak az `OLAK5uy_` kezdetű lejátszási lista számít, és a `search.list` `type=playlist`
keresése találja meg. A #146 mérése (2026-12-30, `specs/146-youtube-music-kereses-hiba/research.md`) ezt cáfolta. A
keresés a YouTube Music-albumlistákat egyáltalán nem adja vissza: a Xentrix – Allied with the Enemy albumra 50
találatból egy sem `OLAK5uy_`, mind rajongói lista. A Topic-csatorna listái (`playlists.list`, `channelId`) cím nélküli,
üres listák. Az Odesli nyilvános API-ja megszűnt, a MusicBrainz ehhez a kiadáshoz nem tárol YouTube Music-linket.

Az előadó Topic-csatornája („<előadó> - Topic”) viszont a hivatalos API-n is kereshető. Benne vannak az album számai,
vagyis a YouTube Music saját „art track” videói. A leírásuk megnevezi a kiadót, a számot, az előadót és az albumot
(`Provided to YouTube by …` / `<szám> · <előadó>` / `<album>`), és beágyazhatók.

## Döntés

- Az album YouTube Music-a a **számai**, nem egy lista. A keresés négy lépésből áll:
    1. `search.list`, `type=channel`, `q="<előadó> - Topic"`, hogy meglegyen a Topic-csatorna;
    2. `search.list`, `type=video`, `channelId=<Topic>`, `q="<album>"`, oldalanként 50 találattal;
    3. `videos.list` a találatokra, a leírás albumsora és előadósora alapján szűrve;
    4. számpárosítás a meglévő `matchTracks`-szel.
- Egyértelmű a találat, ha a leírás albumsora a Spotify-szabály szerint ugyanaz az album ugyanattól az előadótól. Ha több
  hasonló albumnév van (például deluxe kiadás), azok a jelöltek.
- A számok YouTube Music-azonosítója a szám saját mezőjébe kerül (`youtubeMusicVideoId`, #145).
- Az album `youtubePlaylistId` mezője opcionális marad. Ha az admin beilleszt egy `OLAK5uy_` linket, az a lejátszásban
  elsőbbséget kap.
- **Módosítás (2026-12-30):** a Topic-találat után a szerver a YouTube Music saját keresőjéből (InnerTube,
  `music.youtube.com/youtubei/v1/search`, albumszűrővel) kiolvassa az album listáját, és a válasz `playlistId`-jében
  visszaadja; az űrlap üres mezőbe teszi. A keresés a Topic-album sorának pontos címével és az előadóval megy, és csak
  egyértelmű találatot fogad el (azonos cím, azonos előadó, album > EP > kislemez közül pontosan egy). Egy hívás, kulcs
  és kvóta nélkül (`apps/functions/src/youtube-music-album.ts`). A karbantartó döntése, tudva, hogy a felület nem
  dokumentált és a YouTube feltételei nem engedik: ha megváltozik, a lista `null`, a számok párosítása ugyanúgy megy.
- Ha két azonos nevű Topic-csatorna van, az nyer, amelyiknek a számai illeszkednek. Az első csatornát olvassa, és csak
  akkor a másodikat, ha az első nem illeszkedik.

## Következmények

- Kvóta: egy album-keresés kb. 201 egység (egy csatorna, egy oldal), legfeljebb kb. 301 egység. A mai 101-gyel szemben
  nagyjából 35–50 keresés fér egy napba. Egy adminnak ez elég.
- Az album lejátszása YouTube Music-forrásnál a számok azonosítóiból áll össze (`embed/<első>?playlist=<id,…>`). A
  „Megnyitás a YouTube Musicban” link az első számot nyitja (`music.youtube.com/watch?v=<id>`).
- A Topic-csatorna nélküli előadónál (például csak rajongói feltöltés van) nincs találat. Ez helyes: ilyenkor a YouTube
  Musicban sincs meg az album.
- A #145 visszatöltő scriptje nem a listából, hanem a leírás albumsorából dönti el, hogy egy régi `youtubeVideoId`
  YouTube Music-szám-e.

## Alternatívák

- **Webes keresés az AI-gatewayen az `OLAK5uy_` URL-re, ellenőrzés a `playlists.list`-tel.** Megtartaná a listát, de
  nem megbízható, keresésenként pénzbe kerül, és a találata szöveg.
- **A nem hivatalos YouTube Music API (InnerTube).** Pontos, de nem dokumentált, és a felhasználási feltételek miatt az
  ADR-006 már elvetette.
- **A mai keresés megtartása.** Albumlistát soha nem talál, ezért nem megoldás.
