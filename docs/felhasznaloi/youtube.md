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

Az admin az album szerkesztő űrlapján egy gombbal elindíthatja a YouTube Music-keresést az adott albumra. Egyértelmű
találat esetén a „YouTube Music link” mező kitöltődik az album lejátszási listájával. Az űrlap a mentésig nem ír semmit
az adatbázisba. Egyértelmű az a találat, amelyik ugyanaz a cím ugyanattól az előadótól, a Spotify-párosítás
szabályával (REQ-SPOT-002).

**Felület:** web
**UX:** [album űrlap](../ux/web/youtube.md#album-űrlap)
**Technikai:** [a callable](../technikai/architektura/youtube.md#a-callable)

### REQ-YT-002: Közelítő találat: jelöltek listája

Ha nincs egyértelmű találat, de van közelítő, a gomb ablakban kilistázza a jelölteket (legfeljebb 5). Mindegyiknél
„Megnyitás a YouTube Musicban” link és „Ezt használom” gomb áll. A választott lista kerül a mezőbe. Választás nélkül
semmi nem töltődik be.

**Felület:** web
**UX:** [jelöltek ablaka](../ux/web/youtube.md#jelöltek-ablaka)

### REQ-YT-003: A számok párosítása megerősítéssel

Ha az album már mentett, a gomb a számokat is párosítja a YouTube Music-album lejátszási listájának elemeivel. Az
eredményt ablakban mutatja: a szám, mellette a hozzá talált videó. Minden jelölhető sor alapból be van jelölve. A
„YouTube-azonosítók mentése (n)” gomb csak a jelölt sorokat írja a számok `youtubeVideoId` mezőjébe. Kitöltött
azonosítójú vagy pár nélküli sor nem jelölhető, és a rendszer a kitöltöttet nem írja felül. Csak a saját, kiadás
nélküli számok szerepelnek. A megerősítés az album mentésétől független. Ha a mező már az album YouTube Music-listáját
tartalmazza, a gomb új keresés nélkül ezzel a listával párosítja a számokat.

**Felület:** web
**UX:** [számok összevetése](../ux/web/youtube.md#számok-összevetése)
**Technikai:** [az írás](../technikai/architektura/youtube.md#az-írás)

### REQ-YT-004: Nyilvános videók keresése az albumhoz

Az album szerkesztő űrlapján a „YouTube-videók” mező mellett egy gomb nyilvános videókat keres az albumhoz (előadó és
cím), és csak olyan videót kínál fel, amely a beágyazott lejátszóban lejátszható. A találatok ablakban jelennek meg
bélyegképpel, címmel, csatornával és hosszal, és több is kijelölhető. A
„Hozzáadás (n)” gomb a kijelölteket a mező végére teszi. A mezőben már szereplő videó nem kerül be még egyszer. Az
űrlap a mentésig nem ír semmit.

**Felület:** web
**UX:** [videókeresés](../ux/web/youtube.md#videókeresés)
**Technikai:** [a callable](../technikai/architektura/youtube.md#a-callable)

### REQ-YT-005: Nyilvános videó keresése a számhoz

A szám oldalán, szerkesztés közben, a YouTube-link mező mellett egy gomb a szám videóját keresi (előadó, szám, album).
A találatok ugyanabban az ablakban jelennek meg, mint az albumnál, de egyet lehet választani. A választott videó a
mezőbe kerül. Ha a mező már ki van töltve, a gomb nem cseréli ki, csak felajánlja a találatokat.

**Felület:** web
**UX:** [videókeresés](../ux/web/youtube.md#videókeresés)

### REQ-YT-006: Videók az előadónál

Az előadó szerkesztő űrlapja új „YouTube-videók” mezőt kap, kézi beillesztéssel és a REQ-YT-004 szerinti kereséssel
(az előadó nevére). Az előadó oldalán a videók egy „Videók” szakaszban jelennek meg, és a lapon belül lejátszhatók. A rádió is beszúr belőlük (REQ-YT-010).

Az előadó oldalának „Videók” szakasza és a lejátszás a #139-ben készül; a #138 a mezőt és a keresést hozza.

**Felület:** web
**UX:** [előadó lap](../ux/web/youtube.md#előadó-lap)
**Technikai:** [adatmodell](../technikai/architektura/youtube.md#adatmodell)

### REQ-YT-007: YouTube Music csak előfizetőnek, a Spotify mintájára

A YouTube Music a Spotify alternatívája. A gyűjtő jelzi, hogy van YouTube Music-előfizetése (hol: Q-YT-009). Ha van, a
YouTube Music forrásként jelenik meg a lejátszóban a Spotify mellett, és a forrás ugyanúgy választható, mint ma. Azokon
az albumokon, amelyeknek van YouTube Music-listájuk, a lejátszó a listát játssza, mellette pedig egy „Megnyitás a
YouTube Musicban” link áll. Ha a lista beágyazva nem játszható, a lejátszó ezt kiírja, és a linket kínálja.

Aki nem jelzett előfizetést, annak a YouTube Music sehol nem jelenik meg: se forrásként, se a kártya Play gombjaként,
se linkként. Az album nyilvános videói neki is szólnak (REQ-YT-012), de nem a YouTube Music helyett, hanem attól
függetlenül.

**Felület:** web
**UX:** [lejátszó](../ux/web/youtube.md#youtube-music-előfizetőnek)
**Technikai:** [lejátszás](../technikai/architektura/youtube.md#lejátszás)

### REQ-YT-008: Csak az admin keres

A keresőgombok és a mögöttük álló szerveroldali művelet csak a megfelelő permissionnel érhetők el. Ez az album
esetén az `updateAlbumEntity`, a szám esetén az `updateTrackEntity`, az előadó esetén az `updateArtistEntity`. A
szerver is ellenőriz, nem csak a felület.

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
állomáson ugyanaz a videó egyszer szól. A videó csak akkor kerül sorra, ha a lejátszó a YouTube-forrást használja; a
Spotify-forrás mellett a rádió lemezekből áll, mint eddig. A sor listájában a videó a címével és egy „videó” jelzéssel
látszik, és ugyanúgy átugorható, mint egy lemez. A lejátszás a beágyazott lejátszón fut, ezért a napi keresési keretből
nem fogy (REQ-YT-009).

**Felület:** web
**UX:** [rádió](../ux/web/youtube.md#rádió)
**Technikai:** [rádió](../technikai/architektura/youtube.md#rádió)

### REQ-YT-011: A szám videója a lejátszó egyik forrása

A zeneszám lapján a szám videója nem külön lejátszó, hanem a lap lejátszójának YouTube-forrása. Bármelyik forrás szól,
a lejátszó fejléce, a hero Play gomb és a felső mini-lejátszó ugyanazt mutatja: a szám címét, az előadót és a szóló
forrás jelét (Spotify zöld, YouTube piros). Egyszerre egy forrás szól: ha a videó elindul, a Spotify megáll, és
fordítva. A „Video 1” felirat megszűnik: a szám videójánál a szám címe áll, az album többi videójánál a videó saját
címe.

A hero Play gomb a forrás-beállítás szerint indít, ahogy eddig: Spotify-forrásnál a Spotifyt. A videókeret közben is a
fejléc alatt marad, és ha a hallgató ott elindítja a videót, a lejátszó YouTube-ra vált.

**Felület:** web
**UX:** [zeneszám lejátszója](../ux/web/youtube.md#zeneszám-lejátszója)
**Technikai:** [egy lejátszó](../technikai/architektura/youtube.md#egy-lejátszó)
**Ticket:** #143

### REQ-YT-012: Az albumlapon a YouTube Music az előfizetőé, a videók mindenkié

Az albumlapon a YouTube Music-lista csak előfizetőnek, és csak a lap lejátszójában szól (REQ-YT-007). A fejléc és a
hero Play gomb azt mutatja, ami szól (REQ-YT-011). A lista és a videók nem keverednek egy keretben.

Az album nyilvános videói (klip, élő felvétel, interjú) mindenkinek az albumlap „Videók” szakaszában látszanak,
bélyegképekkel, ahogy az előadónál (REQ-YT-006), akár van YouTube Music-lista, akár nincs. Kattintásra az app YouTube-
lejátszója játssza őket. Az albumkártya piros Play gombja csak előfizetőnek és csak YouTube Music-listás albumon jelenik
meg: videókkal az album a kártyáról nem indul.

**Felület:** web
**UX:** [albumlap lejátszója](../ux/web/youtube.md#albumlap-lejátszója)
**Technikai:** [egy lejátszó](../technikai/architektura/youtube.md#egy-lejátszó)
**Ticket:** #143

## Nem része

- A teljes katalógus tömeges párosítása az appból. Ha kell, a Spotifyhoz hasonló szkript dolga lesz, külön ticketben.
- A YouTube Music-lejátszás vezérlése a lapról: a YouTube Music-alkalmazást az app nem vezérli, csak megnyitja.
- A gyűjtők javaslattevő folyamata (`propose`) ezekre a mezőkre.
- A teljes képernyős színpadon a videó a látvány helyén, és a számok videói sorban egymás után: a 2026-12-29-i döntés
  szerint egyik sem kell (REQ-YT-011).

## Nyitott kérdések

- **Q-YT-009: Hol jelzi a gyűjtő, hogy van YouTube Music-előfizetése?**
    - a) A profilban egy „YouTube Music” szakaszban, a „Spotify” szakasz mellett, mert mindkettő a fiókhoz tartozik.
      **Javaslat.**
    - b) A lejátszó fogaskerék-menüjében, a forrásválasztás alatt (a Q-YT-003 eredeti helye).
- **Q-YT-010: Mi a szám YouTube-azonosítója (`youtubeVideoId`): YouTube Music-szám vagy nyilvános videó?** A #138
  párosítása a YouTube Music-lista elemét írja bele, a számlap videókeresése (REQ-YT-005) egy nyilvános videót.
    - a) Két külön mező lesz. A párosítás a szám YouTube Music-azonosítóját írja, ez csak előfizetőnek szól. A számlap
      keresése egy nyilvános videót tölt, ez mindenkinek szól. Ehhez adatmodell-változás és a #138 párosításának
      átírása kell. **Javaslat.**
    - b) Egy mező marad, és YouTube Music-számnak számít: csak előfizetőnek szól. A szám klipje az album „Videók”
      szakaszába kerül, a számlap videókeresése megszűnik.
    - c) Egy mező marad, és nyilvános videónak számít: mindenkinek szól. A YouTube Music-forrás a számot a lista
      pozíciójából játssza.
- **Q-YT-011: Kinek szőjön a rádió videókat (REQ-YT-010)?**
    - a) Mindenkinek, a forrástól függetlenül, mert a videók nyilvánosak. **Javaslat.**
    - b) Csak a YouTube Music-forrást használó előfizetőnek.

## Döntések

- **Q-YT-001 → a):** a YouTube Data API v3, szerveroldali API-kulccsal. Lásd az
  [ADR-006](../technikai/adr/ADR-006-youtube-data-api-szerveroldali-kulccsal.md)-ot.
- **Q-YT-002 → a):** lejátszási lista keresése, csak az `OLAK5uy_` kezdetű listák jelöltek. A b) (a Topic-csatorna
  listái) csak akkor jön, ha a mérés szerint sok album marad találat nélkül.
- **Q-YT-003 → a):** „Van YouTube Music-előfizetésem” kapcsoló, alapértelmezésként kikapcsolva (REQ-YT-007). A helyét
  a Q-YT-009 újra eldönti.
- **Q-YT-004 → b):** az előadó videói az előadó oldalán szólnak, és a rádió is beszúr belőlük két lemez közé
  (REQ-YT-010).
- **Q-YT-005 → a):** a hero Play a forrás-beállítás szerint indít; a keretben indított videó átváltja a lejátszót
  YouTube-ra (REQ-YT-011).
- **Q-YT-006 → a):** a videókeret Spotify-forrás mellett is látszik a szám lapján (REQ-YT-011).
- **Q-YT-007 → a), 2026-12-30-án kiterjesztve:** az album videói az albumlap „Videók” szakaszában szólnak, mindenkinek,
  akár van YouTube Music-lista, akár nincs (REQ-YT-012).
- **Q-YT-008 → a), 2026-12-30-án szűkítve:** az albumkártya piros Play gombja csak előfizetőnek és csak YouTube
  Music-listás albumon jelenik meg (REQ-YT-012).
- **2026-12-30, a felhasználó döntése:** a YouTube Music a Spotify alternatívája, csak előfizetőnek jelenik meg. A
  nyilvános videók külön, mindenkinek szólnak, és nem a YouTube Music pótlékai (REQ-YT-007, REQ-YT-012).
