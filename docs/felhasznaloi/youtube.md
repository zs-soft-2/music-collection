# YouTube-integráció

**Azonosító-előtag:** YT

## Felhasználói leírás

Az app ma is tud YouTube-on lejátszani. Az album tárolja a YouTube Music-albumot, vagyis a hozzá tartozó lejátszási
listát (`youtubePlaylistId`, például `OLAK5uy_…`), és a nyilvános videóit (`youtubeVideoIds`). A szám a saját
videóját tárolja (`youtubeVideoId`). Az albumlap lejátszója ezeket játssza a beágyazott YouTube-lejátszóban. Mindhárom
mezőt csak kézzel lehet kitölteni: az admin megkeresi a YouTube-on, kimásolja a linket, és beilleszti. Az előadónak
nincs videós mezője.

A Spotify-párosítás mintájára az admin egy gombbal megkeresheti az album YouTube Music-albumát, párosíthatja a számokat
a saját videójukkal, és nyilvános videókat (klipet, élő felvételt, interjút) kereshet az albumhoz, a számhoz és az
előadóhoz.

A lejátszásban két külön dolog van. A **YouTube Music** a Spotify alternatívája: aki előfizet, annak a lejátszó
forrásként kínálja, aki nem, annak sehol nem jelenik meg. A **nyilvános videók** (klip, élő felvétel, interjú) ettől
függetlenek: mindenki látja és lejátszhatja őket, előfizetéstől függetlenül.

## Követelmények

### REQ-YT-001: Az album YouTube Music-albumának betöltése az űrlapra

Az admin az album szerkesztő űrlapján egy gombbal elindíthatja a YouTube Music-keresést az adott albumra. A keresés az
előadó YouTube Music-csatornáján (Topic-csatorna) keresi meg az album számait (ADR-007). Egyértelmű találatnál, mentett
albumon, a számok összevetése nyílik meg (REQ-YT-003). Mentetlen albumon az űrlap azt kéri, hogy előbb mentsék az
albumot. Egyértelmű az a találat, amelyik ugyanaz a cím ugyanattól az előadótól, a Spotify-párosítás szabályával
(REQ-SPOT-002). Egyértelmű találatnál a keresés a „YouTube Music link” mezőt is kitölti az album listájával
(`music.youtube.com/playlist?list=OLAK5uy_…`), ha a mező üres. A listát a YouTube Music saját keresője adja, mert a
hivatalos felület nem adja meg (ADR-007). Kitöltött mezőt a keresés nem cserél le.

**Felület:** web
**UX:** [album űrlap](../ux/web/youtube.md#album-űrlap)
**Technikai:** [a callable](../technikai/architektura/youtube.md#a-callable)

### REQ-YT-002: Közelítő találat: jelöltek listája

Ha nincs egyértelmű találat, de az előadó csatornáján van hasonló nevű album (például deluxe vagy remastered kiadás), a
gomb ablakban kilistázza a jelölteket (legfeljebb 5), a számuk darabszámával. Mindegyiknél „Megnyitás a YouTube
Musicban” link (az album első száma) és „Ezt használom” gomb áll. A választott album számai kerülnek az összevetésbe.
Választás nélkül semmi nem történik.

**Felület:** web
**UX:** [jelöltek ablaka](../ux/web/youtube.md#jelöltek-ablaka)

### REQ-YT-003: A számok párosítása megerősítéssel

Ha az album már mentett, a gomb a számokat is párosítja a YouTube Music-album lejátszási listájának elemeivel. Az
eredményt ablakban mutatja: a szám, mellette a hozzá talált videó. Minden jelölhető sor alapból be van jelölve. A
„YouTube-azonosítók mentése (n)” gomb csak a jelölt sorokat írja a számok YouTube Music-azonosítójába
(`youtubeMusicVideoId`, Q-YT-010). Ez a szám nyilvános videójától (REQ-YT-005) külön mező. Kitöltött azonosítójú vagy
pár nélküli sor nem jelölhető, és a rendszer a kitöltöttet nem írja felül. Csak a saját, kiadás nélküli számok
szerepelnek. A megerősítés az album mentésétől független. Ha a mező már az album YouTube Music-listáját tartalmazza, a
gomb új keresés nélkül ezzel a listával párosítja a számokat.

**Felület:** web
**UX:** [számok összevetése](../ux/web/youtube.md#számok-összevetése)
**Technikai:** [az írás](../technikai/architektura/youtube.md#az-írás)

### REQ-YT-004: Nyilvános videók keresése az albumhoz

Az album szerkesztő űrlapján a „YouTube-videók” mező mellett egy gomb nyilvános videókat keres az albumhoz (előadó és
cím), és csak olyan videót kínál fel, amely a beágyazott lejátszóban lejátszható. A találatok ablakban jelennek meg
bélyegképpel, címmel, csatornával és hosszal, és több is kijelölhető. A „Hozzáadás (n)” gomb a kijelölteket a mező
végére teszi. A mezőben már szereplő videó nem kerül be még egyszer. Az űrlap a mentésig nem ír semmit.

**Felület:** web
**UX:** [videókeresés](../ux/web/youtube.md#videókeresés)
**Technikai:** [a callable](../technikai/architektura/youtube.md#a-callable)

### REQ-YT-005: Nyilvános videó keresése a számhoz

A szám oldalán, szerkesztés közben, a YouTube-link mező mellett egy gomb a szám videóját keresi (előadó, szám, album). A
találatok ugyanabban az ablakban jelennek meg, mint az albumnál, de egyet lehet választani. A választott videó a mezőbe
kerül. Ez a szám nyilvános videója (`youtubeVideoId`): mindenkinek szól, és független a szám YouTube
Music-azonosítójától (REQ-YT-003). Ha a mező már ki van töltve, a gomb nem cseréli ki, csak felajánlja a találatokat.

**Felület:** web
**UX:** [videókeresés](../ux/web/youtube.md#videókeresés)

### REQ-YT-006: Videók az előadónál

Az előadó szerkesztő űrlapja új „YouTube-videók” mezőt kap, kézi beillesztéssel és a REQ-YT-004 szerinti kereséssel (az
előadó nevére). Az előadó oldalán a zenekar összes videója egy „Videók” szakaszban jelenik meg (REQ-YT-013), és a lapon belül
lejátszható. A rádió
is beszúr belőlük (REQ-YT-010).

Az előadó oldalának „Videók” szakasza és a lejátszás a #139-ben készül; a #138 a mezőt és a keresést hozza.

**Felület:** web
**UX:** [előadó lap](../ux/web/youtube.md#előadó-lap)
**Technikai:** [adatmodell](../technikai/architektura/youtube.md#adatmodell)

### REQ-YT-007: YouTube Music csak előfizetőnek, a Spotify mintájára

A YouTube Music a Spotify alternatívája. A gyűjtő a profiljában, a „Spotify” szakasz mellett egy „YouTube Music”
szakaszban jelzi, hogy van előfizetése (Q-YT-009). Ha van, a YouTube Music forrásként jelenik meg a lejátszóban a
Spotify mellett, és a forrás ugyanúgy választható, mint ma. A zeneszám lapján a YouTube Music-forrás a szám YouTube
Music-azonosítóját játssza (REQ-YT-003). Azokon az albumokon, amelyeknek van YouTube Music-listájuk, a lejátszó a listát
játssza, mellette pedig egy „Megnyitás a YouTube Musicban” link áll. Ha a lista beágyazva nem játszható, a lejátszó ezt
kiírja, és a linket kínálja.

A YouTube Music-nak nincs olyan lejátszó-felülete, amelyen az app a hallgató fiókjával játszhatna, ahogy a Spotifynál.
A hallgatónak ezért nem kell kulcsot vagy fiókot megadnia: a beágyazott lejátszó attól tudja, hogy előfizető, hogy a
hallgató ugyanabban a böngészőben be van jelentkezve a YouTube-ra (Google-fiókkal). Ilyenkor reklám nélkül szól. Ha nincs
bejelentkezve, a lista akkor is szól, csak reklámmal. A „Megnyitás a YouTube Musicban” link mindig ott van: a YouTube
Music saját appjában vagy oldalán a hallgató mindig be van jelentkezve, telefonon ez a kényelmes út.

Aki nem jelzett előfizetést, annak a YouTube Music sehol nem jelenik meg: se forrásként, se a kártya Play gombjaként, se
linkként. Az album nyilvános videói neki is szólnak (REQ-YT-012), de nem a YouTube Music helyett, hanem attól
függetlenül.

**Felület:** web
**UX:** [lejátszó](../ux/web/youtube.md#youtube-music-előfizetőnek)
**Technikai:** [lejátszás](../technikai/architektura/youtube.md#lejátszás)
**Ticket:** #139

### REQ-YT-008: Csak az admin keres

A keresőgombok és a mögöttük álló szerveroldali művelet csak a megfelelő permissionnel érhetők el. Ez az album esetén az
`updateAlbumEntity`, a szám esetén az `updateTrackEntity`, az előadó esetén az `updateArtistEntity`. A szerver is
ellenőriz, nem csak a felület.

**Felület:** web
**Technikai:** [jogosultság](../technikai/architektura/youtube.md#jogosultság)

### REQ-YT-009: A napi keret kímélése

Keresés csak gombnyomásra fut, oldalbetöltésre vagy gépelésre soha. Ha a YouTube napi kerete elfogyott, az űrlap ezt
mondja („A YouTube napi keresési kerete elfogyott, holnap újra próbálhatod.”), és a kézi beillesztés továbbra is
működik.

**Felület:** web
**Technikai:** [kvóta](../technikai/architektura/youtube.md#kvóta)

### REQ-YT-010: Az előadó videói a rádióban

A rádió minden ötödik helyre egy videót tesz két lemez közé, ha az előző lemez előadójának van videója (REQ-YT-006). Egy
állomáson ugyanaz a videó egyszer szól. A videók nyilvánosak, ezért mindenkinek szólnak, a forrástól és az előfizetéstől
függetlenül (Q-YT-011). A sor listájában a videó a címével és egy „videó” jelzéssel látszik, és ugyanúgy átugorható,
mint egy lemez. A lejátszás a beágyazott lejátszón fut, ezért a napi keresési keretből nem fogy (REQ-YT-009).

**Felület:** web
**UX:** [rádió](../ux/web/youtube.md#rádió)
**Technikai:** [rádió](../technikai/architektura/youtube.md#rádió)
**Ticket:** #139

### REQ-YT-011: A szám videója a lejátszó egyik forrása

A zeneszám lapján a szám nyilvános videója (`youtubeVideoId`) nem külön lejátszó, hanem a lap lejátszójában szól,
mindenkinek. Bármelyik forrás szól, a lejátszó fejléce, a hero Play gomb és a felső mini-lejátszó ugyanazt mutatja: a
szám címét, az előadót és a szóló forrás jelét (Spotify zöld, YouTube piros). Egyszerre egy forrás szól: ha a videó
elindul, a Spotify megáll, és fordítva. A „Video 1” felirat megszűnik: a szám videójánál a szám címe áll, az album többi
videójánál a videó saját címe.

A hero Play gomb a forrás-beállítás szerint indít, ahogy eddig: Spotify-forrásnál a Spotifyt. A videókeret közben is a
fejléc alatt marad, és ha a hallgató ott elindítja a videót, a lejátszó YouTube-ra vált.

**Felület:** web
**UX:** [zeneszám lejátszója](../ux/web/youtube.md#zeneszám-lejátszója)
**Technikai:** [egy lejátszó](../technikai/architektura/youtube.md#egy-lejátszó)
**Ticket:** #143

### REQ-YT-012: Az albumlapon a YouTube Music az előfizetőé, a videók mindenkié

Az albumlapon a YouTube Music-lista csak előfizetőnek, és csak a lap lejátszójában szól (REQ-YT-007). A fejléc és a hero
Play gomb azt mutatja, ami szól (REQ-YT-011). A lista és a videók nem keverednek egy keretben.

Az album nyilvános videói (klip, élő felvétel, interjú) mindenkinek az albumlap „Videók” szakaszában látszanak,
bélyegképekkel, ahogy az előadónál (REQ-YT-006), akár van YouTube Music-lista, akár nincs. Kattintásra az app YouTube-
lejátszója játssza őket. Az albumkártya piros Play gombja csak előfizetőnek és csak YouTube Music-listás albumon jelenik
meg: videókkal az album a kártyáról nem indul.

**Felület:** web
**UX:** [albumlap lejátszója](../ux/web/youtube.md#albumlap-lejátszója)
**Technikai:** [egy lejátszó](../technikai/architektura/youtube.md#egy-lejátszó)
**Ticket:** #143

### REQ-YT-013: Minden videó ott látszik, ahová tartozik

Amit az admin videóként belinkel, az a hallgató számára is elérhető. Az előadó lapja a zenekar összes videóját
mutatja: az előadó saját videóit, az albumai videóit és az albumai számainak videóit, mindegyiket egyszer. Az albumlap
csak az album videóit, a zeneszám lapja csak a szám videóját mutatja. Mindhárom helyen egy „Videók” szakaszban,
bélyegképekkel. A
szakasz mindenkinek látszik, előfizetéstől függetlenül, és csak akkor jelenik meg, ha van mit mutatni. Kattintásra a lap
lejátszója játssza a videót (REQ-YT-011). A három lap ugyanazt a szakaszt használja.

**Felület:** web
**UX:** [videók szakasz](../ux/web/youtube.md#videók-szakasz)
**Technikai:** [egy lejátszó](../technikai/architektura/youtube.md#egy-lejátszó)
**Ticket:** #139, #143

## Nem része

- A teljes katalógus tömeges párosítása az appból. Ha kell, a Spotifyhoz hasonló szkript dolga lesz, külön ticketben.
- A YouTube Music-lejátszás vezérlése a lapról: a YouTube Music-alkalmazást az app nem vezérli, csak megnyitja.
- A gyűjtők javaslattevő folyamata (`propose`) ezekre a mezőkre.
- A teljes képernyős színpadon a videó a látvány helyén, és a számok videói sorban egymás után: a 2026-12-29-i döntés
  szerint egyik sem kell (REQ-YT-011).

## Döntések

- **Q-YT-001 → a):** a YouTube Data API v3, szerveroldali API-kulccsal. Lásd az
  [ADR-006](../technikai/adr/ADR-006-youtube-data-api-szerveroldali-kulccsal.md)-ot.
- **Q-YT-002 → a), 2026-12-30-án leváltva:** a lejátszási lista keresése a mérés szerint soha nem ad albumlistát, és a
  Topic-csatorna listái is üresek (#146). Helyette az előadó Topic-csatornájának számai adják az albumot
  ([ADR-007](../technikai/adr/ADR-007-youtube-music-album-a-topic-csatornabol.md), REQ-YT-001).
- **Q-YT-003 → a):** „Van YouTube Music-előfizetésem” kapcsoló, alapértelmezésként kikapcsolva (REQ-YT-007). A helyét
  a Q-YT-009 leváltotta.
- **Q-YT-004 → b):** az előadó videói az előadó oldalán szólnak, és a rádió is beszúr belőlük két lemez közé
  (REQ-YT-010).
- **Q-YT-005 → a):** a hero Play a forrás-beállítás szerint indít; a keretben indított videó átváltja a lejátszót
  YouTube-ra (REQ-YT-011).
- **Q-YT-006 → a):** a videókeret Spotify-forrás mellett is látszik a szám lapján (REQ-YT-011).
- **Q-YT-007 → a), 2026-12-30-án kiterjesztve:** az album videói az albumlap „Videók” szakaszában szólnak, mindenkinek,
  akár van YouTube Music-lista, akár nincs (REQ-YT-012).
- **Q-YT-008 → a), 2026-12-30-án szűkítve:** az albumkártya piros Play gombja csak előfizetőnek és csak YouTube
  Music-listás albumon jelenik meg (REQ-YT-012).
- **Q-YT-009 → a):** az előfizetést a gyűjtő a profilban jelzi, egy „YouTube Music” szakaszban a „Spotify” mellett,
  mert mindkettő a fiókhoz tartozik (REQ-YT-007). Ez leváltja a Q-YT-003 helyét (fogaskerék-menü).
- **Q-YT-010 → a):** a szám két külön mezőt kap: a párosítás a YouTube Music-azonosítót írja (`youtubeMusicVideoId`,
  csak előfizetőnek szól), a számlap keresése a nyilvános videót (`youtubeVideoId`, mindenkinek) (REQ-YT-003,
  REQ-YT-005).
- **Q-YT-011 → a):** a rádió mindenkinek sző videókat, a forrástól függetlenül (REQ-YT-010).
- **2026-12-30, a felhasználó döntése:** minden belinkelt videó látszik ott, ahová tartozik: az album alatt az albumé,
  a szám alatt a számé, az előadó alatt pedig a zenekar összes videója (az előadóé, az albumaié és a számaié), mert az
  előadó lapján egyben kell látni a zenekar videóit (REQ-YT-013). Belinkelni csak azt érdemes, ami elérhető.
- **2026-12-30, a felhasználó döntése:** a YouTube Music a Spotify alternatívája, csak előfizetőnek jelenik meg. A
  nyilvános videók külön, mindenkinek szólnak, és nem a YouTube Music pótlékai (REQ-YT-007, REQ-YT-012).
