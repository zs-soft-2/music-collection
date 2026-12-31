# YouTube-integráció architektúra

**Követelmények:** [REQ-YT-*](../../felhasznaloi/youtube.md)\
**Döntés:** [ADR-006](../adr/ADR-006-youtube-data-api-szerveroldali-kulccsal.md),
[ADR-007](../adr/ADR-007-youtube-music-album-a-topic-csatornabol.md)

## Ami ma megvan

- **Adatmodell** (`libs/api`):
    - `album.youtubePlaylistId`: a YouTube Music-album lejátszási listája;
    - `album.youtubeVideoIds`: a nyilvános videók;
    - `track.youtubeVideoId`: a szám nyilvános videója, a számlapon kerül be, mindenkinek szól;
    - `track.youtubeMusicVideoId`: a szám YouTube Music-azonosítója, a párosítás írja, csak előfizetőnek szól (Q-YT-010,
      #145).
    - A linkekből a `youtube-link.ts` bontja ki az azonosítót (`parseYoutubePlaylistId`, `parseYoutubeVideoId`), és
      ugyanez validálja a mezőket.
- **Lejátszás:** a `youtube-playback.store.ts` és a `youtube-dock.component.ts` a beágyazott YouTube IFrame-lejátszót
  vezérli. A `player-sources.ts` (`chooseSource`, `pickNow`) a lejátszó-beállítás (`spotify` / `youtube` /
  automatikus) és a lemez forrásai alapján dönt. Az album akkor játszható YouTube-on, ha van érvényes
  `youtubePlaylistId`-je vagy legalább egy érvényes videója.
- **CSP:** az `img-src` engedi az `i.ytimg.com`-ot (bélyegképek), a `frame-src` a `www.youtube.com`-ot és a
  `www.youtube-nocookie.com`-ot. Új CSP-bejegyzés nem kell, mert a Data API-t a szerver hívja.
- **Ami nincs:** szerveroldali YouTube-hívás, az előadó videós mezője, és az előfizetés fogalma.
- **A minta:** a Spotify-párosítás ([spotify-parositas](spotify-parositas.md)), azaz a `spotifyAlbum` callable
  `match` és `apply` fajtája, a jelöltválasztó, és a számok megerősítő ablaka.

## A callable

Egyetlen új `onCall`, a `youtubeLookup`, `kind` mezővel, mint a `discogsLookup` és a `spotifyAlbum`. Egy callable,
mert minden új function 0,5 vCPU-t eszik a régió 20 vCPU-s kvótájából (europe-west4).

| `kind`         | Bemenet                                                                                       | Kimenet                                                                                   | Kvóta                                                                  |
| -------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `album-match`  | előadó, cím, év; az album uid-ja, ha mentett; a választott forrás, ha az admin már választott | `matched` / `unsure` / `none`, a forrás, a jelöltek (legfeljebb 5) és a számok párosítása | 100 (csatorna) + 100 oldalanként + 1 egység 50 videónként; kb. 201–301 |
| `album-apply`  | az album uid-ja, a forrás (Topic-album vagy lista), `{ trackUid, youtubeMusicVideoId }` párok | `written`, `skipped`                                                                      | 0                                                                      |
| `video-search` | a keresett kifejezés részei (előadó, cím, szám), a fajta (`album` / `track` / `artist`) és a szám hossza, ha egy számot keres | rangsorolt lista, legfeljebb 15 videó: azonosító, cím, csatorna, bélyegkép, hossz | 100 + 1 |

Az `album-match` biztos egyezés után a számok olvasásának hibája nem veszíti el az egyezést: a válasz tartalmazza
a listát, `songs: null` értékkel.

- **A döntés:** az album egyezése a Spotify-párosítás normalizáló és rangsoroló függvényeivel (`spotify-match.ts`)
  történik. Az új `youtube-match.ts` importálja a `spotify-match.ts`-ből a pontozást és a számpárosítást
  (`matchAlbum`, `scoreAlbumCandidate`, `UNSURE_SCORE`, `matchTracks`), és a YouTube-lejátszási listát meg az elemeit
  a Spotify jelölt- és számalakjára illeszti. A `spotify-match.ts` import nélkül marad, mert a
  `tools/sync/backfill-spotify-ids.mjs` fordítás nélkül tölti be. A számok párosítása a `matchTracks` logikájával megy:
  pozíció, majd normalizált cím. A lista minden elemét megtartja: a törölt vagy privát videó („Deleted video”,
  „Private video”) a helyén marad, nem lejátszhatóként, így a `matchTracks` az album valódi hosszát és pozícióit látja.
  Az ilyen elemmel párosuló szám nem kap párt, az `album-apply` pedig csak lejátszható videót fogad el.
- **Az album útja (ADR-007):** az `album-match` nem lejátszási listát keres. A `search.list` `type=playlist` keresése a
  mérés szerint (#146) YouTube Music-albumlistát nem ad vissza. Helyette:
    1. a `search.list` `type=channel`, `q="<előadó> - Topic"` hívás megadja a Topic-csatornát (azonos nevűből
       legfeljebb kettőt olvas);
    2. a `search.list` `type=video`, `channelId`, `q="<album>"` hívás egy 50-es oldalon hozza a jelölt számokat; második
       oldalt csak mentett album kap, ha a legjobb csoportja rövidebb az album saját számainál és van következő oldal.
       Egy keresés legfeljebb 3 `search.list` hívást tesz;
    3. a `videos.list` (`snippet,contentDetails,status`) leírásának albumsora és előadósora szűr: a leírás a
       `Provided to YouTube by …` sor után a `<szám> · <előadó>` és az `<album>` sort hordozza;
    4. az albumsorok a Spotify-pontozással rangsorolódnak (`matchAlbum`), a számok a `matchTracks`-szel párosulnak.

    Ha a YouTube Music keresője megadja az album saját listáját (`OLAK5uy_…`), a számokat az a lista párosítja
    (`pairYoutubeSongs`, egy `playlistItems` hívás): a sorrendje az albumé, így a címeltérő szám (a katalógusban
    `C.O.T.L.O.D.`, a YouTube Musicon `Curse of the Legions of Death`) a helye és a hossza alapján is párt kap (#150).
    Lista nélkül, vagy ha a lista nem olvasható, a Topic-számok párosítanak. Ezek sorrendje a leírásból nem derül ki,
    ezért a pozíció szerinti lépés nem fut: a `matchTracks` egy `positional: false` opcióval csak a normalizált cím
    szerint párosít. A kimerült kvóta a lista olvasásakor is hiba marad. A címet a `videos.list` adja, mert a
    `search.list` címe HTML-entitásokkal jön (`&#39;`). A lejátszás sorrendjét az album saját számainak sorrendje adja. A
    megadott `playlist` forrás (beillesztett `OLAK5uy_` lista, vagy a régi `playlistId` mező) útja változatlan. A
    megadott `topic` forrás nem keres csatornát, csak az album sorát olvassa újra; ha a sor eltűnt, `not-found` a válasz.

- **A fajták:** a `video-search` a `search.list` hívást `videoEmbeddable=true` szűrővel kérdezi, így csak a beágyazott
  lejátszóban lejátszható videó kerül a találatok közé. Az `album-match` megadott `playlist` forrás mellett nem keres:
  a megadott listát olvassa, és azzal párosítja a számokat.
- **A hossz:** a `search.list` nem adja vissza a hosszt, ezért a `video-search` utána egy `videos.list` hívást is tesz
  (`contentDetails`, 1 egység legfeljebb 50 videóra).
- **A jelöltek és a rangsor (#151):** a `search.list` 25 jelöltet kér (egy kérés, változatlan 100 egység), mert a nyers
  YouTube relevancia-sorrend zajos. A kiszolgáló a jelölteket saját, tiszta függvénnyel (`scoreVideoResult` /
  `rankVideoResults` a `youtube-lookup.ts`-ben) pontozza, majd a legjobb 15-öt adja vissza. A pontozás:
  - a címben megtalált keresett szavak aránya (az előadó/album/szám szövegéből), és külön bónusz, ha a szám minden szava
    megvan;
  - a csatorna típusa: a „- Topic" (hivatalos hang) és a VEVO előnyben, és az előadó nevét viselő csatorna is;
  - levonás a tipikus zajos címszavakra (`reaction`, `live`, `cover`, `lyrics`, `full album`, …), de csak ha maga a
    keresés nem kérte őket;
  - szám-keresésnél a videó hosszának közelsége a szám hosszához (a kérés `durationSec` mezője, amit a számlap küld).
  A holtversenyt az eredeti (YouTube relevancia-) sorrend dönti el, így a rendezés stabil.
- **A kulcs:** `defineSecret('YOUTUBE_API_KEY')`. A secretnek a tofuban is léteznie kell értékkel, különben az **egész**
  functions-deploy 403-mal elbukik. Ezért előbb tofu apply és a kézi érték, csak
  utána a kód deployja.

## Kvóta

- A napi keret 10 000 egység projektenként. Egy album-keresés jellemzően 201 egység, második csatornával vagy oldallal
  301–302 (ADR-007), egy videókeresés kb. 101 egység. Albumból nagyjából 35–50, videóból 100 keresés fér egy napba.
- A `quotaExceeded` (403) választ a callable `resource-exhausted` kóddal adja tovább, az űrlap a REQ-YT-009 szerinti
  üzenetet mutatja.
- Gyorsítótár nincs: a keresés ritka és kézi, és a régi találat könnyen elavul.

## A rétegek a kliensben

- **Album:** a Spotify mintájára, `AlbumFormComponent` → `AlbumFormService` → `AlbumStateService` → `AlbumDataService`
  → `YoutubeLookupClient` (`libs/api`, `httpsCallable`). Új képességek: `matchYoutube$`, `applyYoutubeTrackIds$`,
  `searchYoutubeVideos$`. Mindegyik minden rétegben megjelenik: absztrakt osztály a `libs/api`-ban, implementáció a
  state és a data service-ben, aztán az űrlap service-e, végül a komponens.
- **Szám:** `track-page.store.ts` → `TrackDetailsEffect` → `TrackDetailsRepository` → `YoutubeLookupClient`;
  a `searchYoutubeVideos$` ugyanazzal a klienssel megy.
- **Előadó:** `ArtistFormService` → `ArtistStateService` → `ArtistDataService` → `YoutubeLookupClient`.
- **A közös ablak:** a videókeresés ablaka egyetlen megosztott komponens, az `mc-youtube-video-picker` a
  `libs/ui`-ban (az űrlapok könyvtárak, és nem importálhatnak az `apps/` alól), egy- és többválasztós módban. A döntés (mit választott, mi duplikátum) a hívó service-ében van.

## Adatmodell

| Útvonal                                         | Mező                  | Új?      | Megjegyzés                                                                  |
| ----------------------------------------------- | --------------------- | -------- | --------------------------------------------------------------------------- |
| `artist/{uid}/album/{uid}`                      | `youtubePlaylistId`   | nem      | a keresés tölti az űrlapon, a YouTube Music keresőjéből (ADR-007 módosítás) |
| `artist/{uid}/album/{uid}`                      | `youtubeVideoIds`     | nem      | a keresés hozzáfűz az űrlapon                                               |
| `track/{uid}`                                   | `youtubeVideoId`      | nem      | a szám nyilvános videója: a számlapon a keresés tölti, mindenkinek szól     |
| `track/{uid}`                                   | `youtubeMusicVideoId` | **igen** | a szám YouTube Music-azonosítója: az `album-apply` írja, csak előfizetőnek  |
| `artist/{uid}`                                  | `youtubeVideoIds`     | **igen** | `string[] \| null`, a `parseYoutubeVideoId`-dal validálva                   |
| `user/{uid}/setting/youtube-music` (REQ-YT-007) | `subscriber`          | **igen** | `boolean`, alapértelmezésként `false`, fiókszintű, nem lap-kontextusonkénti |

- Az előadó új mezője a katalógusba kerül, ezért a bundle újraépül (`touchCatalog`). A régi előadóknál a mező hiányzik,
  és `null`-ként olvasandó. Visszatöltés nem kell.
- A példányok release-pillanatfelvételét nem érinti, mert az csak a release mezőit másolja.
- **A szám két mezője (Q-YT-010):** az `album-apply` a `youtubeMusicVideoId`-t írja, és csak oda nézi, hogy üres-e. A
  `youtubeVideoId`-hoz a párosítás nem nyúl. A régi számokon az új mező hiányzik, és `null`-ként olvasandó.
- **A visszatöltés:** a #138 óta a párosítás a `youtubeVideoId`-ba írt. A `tools/sync/backfill-youtube-music-ids.mjs`
  áthelyezi a `youtubeMusicVideoId`-ba azokat az értékeket, amelyek videójának leírásában a YouTube Music-albumsor
  (ADR-007) a szám saját albumát és előadóját nevezi meg, és a `youtubeVideoId`-t üríti. A klip, az élő videó és a más
  album száma nyilvános videó marad, és a kiadáshoz kötött szám (`releaseUid`) sem kerül át, mert a párosítás sem
  párosítja. Nem lista dönt, mert az album listáját a YouTube nem adja meg (#146). A script
  `videos.list`-tel olvas (1 egység 50 videónként), alapból dry run, írni csak `--confirm`-mal ír, a `catalog-sync.mjs`
  `stamp`-jével és egy `touchCatalog`-gal. Az írás csomagonként egy tranzakció: a script újraolvassa a számot, és csak
  akkor helyezi át, ha még ugyanaz a nyilvános videója, nincs YouTube Music-azonosítója, nem kötötték kiadáshoz, és
  ugyanannál az albumnál van, amire a döntés épült; a közben változottat
  békén hagyja, és kiírja. A functions YouTube-kódját a `tools/sync/functions-source.mjs` tölti be
  fordítás nélkül: ez a kiterjesztés nélküli belső importokat `.ts`-re oldja fel.
- A `track` új mezője a katalógusba kerül, ezért a bundle újraépül. A bundle egész dokumentumokat visz, kódváltozás
  nem kell hozzá.
- **Az admin statisztika** a számoknál külön sorban számolja a nyilvános videót (`youtubeVideoId`) és a YouTube
  Music-azonosítót (`youtubeMusicVideoId`).
- **Az előfizetés** a Spotify-fiókhoz hasonlóan a gyűjtő saját beállítása (`user/{uid}/setting/youtube-music`,
  `UserSetting` a `UserSettingsRepository`-n át), fiókszintű, nem lap-kontextusonkénti. A rules
  (`setting/{settingId}`: `isSelf`) már engedi, rules-változás nem kell.

## Az írás

- **Az album mezői** nem íródnak a callable-ben, sosem: az űrlapra kerülnek, és az admin menti (REQ-YT-001, REQ-YT-004).
- **A számok azonosítói** a megerősítés után íródnak, az `album-apply` fajtával, a `spotify-track-writer.ts`
  mintájára. Egyetlen tranzakció, a `catalog-sync.ts` `stamp`-jével, egy `touchCatalog`-gal. A szerver csak azt a párt
  fogadja el, ahol a szám az albumé, nincs `releaseUid`-ja, nincs még `youtubeMusicVideoId`-ja, és a videó a forrásé:
  listánál a lista játszható eleme, Topic-albumnál a csatorna olyan videója, amelynek albumsora ez az album (#146). A
  többit a `skipped` számolja (REQ-YT-003). A `youtubeVideoId`-t ez az út nem olvassa és nem írja.
- **A szám és az előadó videója** az űrlapra vagy a szerkesztett mezőbe kerül, és a meglévő mentés írja.

## Lejátszás

- **Két külön út:** a YouTube Music forrás (csak előfizetőnek) és a nyilvános videók (mindenkinek) nem keverednek. A
  `youtubeAlbumOf` ma egy elemlistába rakja a listát és a videókat; ez kettéválik: a lejátszó forrásaként csak a lista
  (és a Q-YT-010 szerinti számazonosító) szerepel, a videók a „Videók” szakaszból indulnak.
- **A forrás:** az `AvailableSources` és a `chooseSource` YouTube-ága csak akkor él, ha a gyűjtő előfizető **és** az
  albumnak van `youtubePlaylistId`-je. Különben a YouTube Music nem forrás: a fogaskerék-menü nem kínálja, a
  `playableSourcesOf` nem számolja (nincs piros kártya-gomb), és a lap nem mutat YouTube Music-linket.
- **Előfizetőnél** a lista szól a beágyazott lejátszóban, mellette a „Megnyitás a YouTube Musicban” link
  (`https://music.youtube.com/playlist?list=<id>`). Ha az IFrame API `onError` 101/150-es kódot ad (a beágyazás
  tiltott), a lejátszó kiírja, hogy itt nem játszható, és a linket kínálja. Videókra nem vált.
- **A YouTube Music-elemek:** a `YoutubeItem` (`shared/youtube/youtube-playback.store.ts`) harmadik fajtája a
  `{ kind: 'track'; id }`: a szám YouTube Music-száma (a szám `youtubeMusicVideoId`-ja). A `playlist` és a `track`
  YouTube Music-elem, a `video` nyilvános videó. A `shared/youtube/youtube-embed.ts` tiszta modul két függvénye:
    - `youtubeEmbedUrl`: a `playlist` és a `track` elemhez `www.youtube.com`, a `video` elemhez
      `www.youtube-nocookie.com` beágyazási címet ad (a dokk `srcs`-e ezt hívja);
    - `youtubeMusicLink`: a „Megnyitás a YouTube Musicban” link, listánál `music.youtube.com/playlist?list=<id>`,
      számnál `music.youtube.com/watch?v=<id>`, videónál nincs.
- **A hiba állapota:** a `YoutubePlaybackStore` három új állapotot kap. A `failure` (`{ item; code }` vagy `null`) az
  IFrame API `onError` eseményére íródik, és a következő betöltéskor törlődik. Az `unplayable` a `failure`-ből számolt
  érték: a kód 101 vagy 150, és az elem YouTube Music-elem. A `videoTitle` a lejátszó `getVideoData().title`-jéből jön
  (a legutóbbi nem üres cím). Ha egy YouTube Music-elem `unplayable`, a 101/150 az üzenetet és a linket mutatja, és a
  store nem vált videóra: nincs videó-tartalék.
- **A beágyazás domainje:** a dokk ma a `www.youtube-nocookie.com/embed/…` címet tölti be (`youtube-dock.component.ts`).
  Ez a domain nem használja a YouTube-bejelentkezést, ezért rajta az előfizetés (reklámmentesség) sosem érvényesül. A
  YouTube Music-forrás a `www.youtube.com/embed/…` címet tölti be; a nyilvános videók maradhatnak a `nocookie`
  domainen. A CSP `frame-src` mindkettőt engedi, új bejegyzés nem kell. A külső lejátszó hozzájárulása
  (`ExternalPlayerConsentService`) mindkettőre vonatkozik.
- **A bejelentkezés a böngészőé:** az app nem kér Google-bejelentkezést, és nem tudja megkérdezni, hogy a hallgató be
  van-e lépve. Az OAuth (YouTube Data API) a fiók adataihoz ad hozzáférést, a beágyazott lejátszóra nem viszi át az
  előfizetést, ezért nem része. A külső sütiket tiltó böngészőben (például a Safari) a beágyazott lejátszó a
  bejelentkezést nem feltétlenül látja; ott a lista reklámmal szól, a link pedig a YouTube Music saját felületére visz.
  Ezt élesben ellenőrizni kell (`manual`).
- A beágyazás-tiltás albumonként nem tárolódik: minden lejátszáskor újra kiderül. Tárolni csak akkor érdemes, ha a mérés
  szerint gyakori.

## Rádió

- **A sor eleme:** a lejátszó sora (`player-queue.feature.ts`) ma album-uid-ok listája (`queue: string[]`). Ebből
  típusos elem lesz: `{ kind: 'album'; uid }` vagy `{ kind: 'video'; videoId; artistUid }`. A `queueRecords` a videót
  a címével és a `video` jelzéssel adja a listának. A meglévő hívók album-elemet tesznek a sorba, a viselkedésük nem
  változik.
- **A szövés:** a `radio-picks.ts` új tiszta függvénye (`weaveVideos`) a kész lemezlistába minden `RADIO_VIDEO_EVERY`
  (5.) helyre egy videót tesz az előző lemez előadójától, ha van neki. Egy állomáson egy videó egyszer szerepel. A
  véletlen beadható, mint a `shuffle`-nél, így a szövés unit-tesztelhető.
- **A forrás:** a rádió mindenkinek sző, a forrástól függetlenül (Q-YT-011).
- **Mi számít rádiós lemeznek:** az album csak akkor, ha van Spotify-albuma vagy YouTube Music-listája (`isPlayable`;
  a szinkron-kapu 2026-12-30-i döntése). A csak nyilvános videós album nem rádiós lemez.
- **A videóelem:** a lejátszó a videóelemnél törli a sessiont, és nem indít ülést (nincs hallgatási napló).
- **Az adat:** az előadók a katalógusban vannak, a `youtubeVideoIds` a bundle-lel jön. A rádióhangolás így továbbra is
  memóriában fut, lekérdezés nélkül.
- **Kvóta:** a beágyazott lejátszás nem a Data API-n megy, ezért a napi keretből nem fogy.
- **A videó címe:** a keresés (REQ-YT-006) a választáskor csak az azonosítót menti. A címet a lejátszó az IFrame API
  `getVideoData().title`-jéből veszi, amikor a videó szól; a sor listájában addig „<Előadó> – videó” áll.

## Egy lejátszó

A REQ-YT-011 és a REQ-YT-012 a lejátszót érinti, a callable és az adatmodell nem változik (döntések: Q-YT-005–008).

**Ma:**

- A lap kérése (`PlayRequest`, `player-request.ts`) a szám lapján hordozza a szám videóját (`youtubeVideoId`), az album
  listáját és az album videóit. A `youtubeAlbumOf` ebből rakja össze a YouTube-store elemeit, a szám videójával elöl.
- A `player-panel.component.ts` `youtubeAlbum` computedje akkor mutatja a keretet, ha a lap forrása YouTube, **vagy**
  ha van legalább egy videó. Ezért jelenik meg albumon a keret YouTube Music-lista nélkül is.
- A `youtube-playback.store.ts` `nowPlayingTitle`-je videónál `Video <n>`-t ad. Ezt veszi át a `player.store.ts`
  `youtubeNow`-ja, és így a mini-lejátszó és a dokk is ezt mutatja, pedig a `youtubeNow` a `trackId`-t már megtalálja,
  ha a videó a lap számáé.
- A keretben indított videó nem megy át a `togglePage`-en, ezért nem lesz belőle session (`session`,
  `sessionSource`). A `pageSource` ilyenkor a `pickNow`-ból jön, és a Spotify-keret mellett Spotifyt mutathat, miközben
  a videó szól. A másik forrást semmi nem állítja meg.
- A `player-sources.ts` `playableSourcesOf`-ja egy videóval is YouTube-on játszhatónak számolja az albumot, ezért a
  kártyán piros Play gomb áll.

**Változás:**

- **A cím:** a `nowPlayingTitle` a lap számának videójánál a szám nevét adja, a többi videónál az IFrame API
  `getVideoData().title`-jét, amíg az nincs meg, az album címét. Ugyanez kell a rádió videóinak címéhez is
  ([rádió](#rádió)).
- **A keretből indított lejátszás is session:** ha a YouTube-store `playing` lesz egy olyan albumon, amelyik a lap
  kérése, a `player.store` sessionnek veszi (`session` = a lap kérése, `sessionSource: 'youtube'`). Így a `pageActive`,
  a `pageSource` és a hero gomb a videót követi.
- **Egyszerre egy forrás:** a YouTube indulása megállítja a Spotifyt (saját app: `spotify` pause; a lap Spotify-kerete:
  az embed controller `togglePlay`-je, ha szól), a Spotify indulása pedig a YouTube-ot. A váltás egy `effect`-ben él a
  `player.store`-ban, mert mindkét forrás jele ott fut össze.
- **A keret feltétele** (`player-panel` `youtubeAlbum`): csak előfizetőnek és csak YouTube Music-listával
  ([lejátszás](#lejátszás)). Az album videói sosem hozzák elő.
- **A „Videók” szakasz (REQ-YT-013):** egy közös komponens (`shared/youtube/`), bemenete a videó-azonosítók listája. Az
  albumlap az album `youtubeVideoIds`-át, a zeneszám lapja a szám `youtubeVideoId`-ját adja neki. Az előadó lapja a
  zenekar összes videóját adja, egy listában, ismétlés nélkül: az előadó `youtubeVideoIds`-a, majd az albumai (amelyeket
  a lap már betölt) diszkográfia-sorrendben, albumonként az album `youtubeVideoIds`-a és a számai `youtubeVideoId`-ja a
  számok sorrendjében. Az előadó lapja a számokat albumonként olvassa az `AlbumDetailsEffect.trackVideoIdsOf$`-on át, ugyanabból a
  gyorsítótárazott `track?albumUid=` lekérdezésből, amelyet az albumlap is használ (#139, research.md R8). A szakasz
  a közös `mc-videos-section` komponens, amely a `YoutubePlaybackStore.playVideos`-t hajtja (a hozzájárulás
  `embedAllowed`-del kapuzott). Mindenkinek látszik, üres listánál nem jelenik meg. Kattintásra az app
  YouTube-lejátszója a kiválasztott videót játssza, a lap egyetlen lejátszóján át.
    - Kész a #139-ben: a kártya feltétele (a `playableSourcesOf` csak a mentett YouTube Music-listát számolja), és a
      „Videók” szakasz az előadó lapján.
    - A #143-ra marad: a panel feltétele, a `nowPlayingTitle`, az egy-forrás `effect`.
- **A kártya:** a `playableSourcesOf` YouTube-ra csak előfizetőnek és csak a listát nézi.
- **Teszt:** unit a `nowPlayingTitle`-re, a `playableSourcesOf`-ra, a panel feltételére és a forrásváltó `effect`-re
  (YouTube indul → Spotify megáll, és fordítva). A keret és az IFrame API valódi viselkedése `manual`.

## Jogosultság

- Az `album-match`, az `album-apply` és a `video-search` (`album`) fajták a
  `requireCaller(request, 'updateAlbumEntity')`-t hívják. A `video-search` (`track`) fajta az `updateTrackEntity`-t kéri
  (ezzel szerkeszt a számlap is), a `video-search` (`artist`) fajta az `updateArtistEntity`-t.
  A jogosultságot a nyers `kind`/`target` alapján választja a callable, még a kérés értelmezése előtt.
  Az `ADMIN` mindent átenged.
- A gombok ugyanezt kérik a felületen. Rules-változás nem kell: az előadó új mezőjét a meglévő katalógus-írás viszi.

## Deploy-igény

1. Tofu: a `YOUTUBE_API_KEY` secret és az értéke, mindkét projektben. A YouTube Data API v3 engedélyezése a
   projektekben (`google_project_service`).
2. Functions deploy: az új `youtubeLookup` callable. A kliens a kideployolt callable-ökkel beszél, az `nx serve` is,
   ezért callable-deploy nélkül a gombok hibát adnak.
3. Hosting: a kliens.
4. Index- és rules-változás nem kell.
