# Spotify-párosítás

**Azonosító-előtag:** SPOT

## Felhasználói leírás

A Spotify-lejátszás egy albumnál csak akkor működik, ha az albumnak megvan a Spotify-azonosítója
(`spotifyAlbumId`), a számoknak pedig a sajátjuk (`spotifyTrackId`). Eddig ezeket az admin kézzel írta be,
albumonként és számonként. A `tools/sync/backfill-spotify-ids.mjs` szkript (#122) tömegesen párosít, de parancssorból
fut, és az admin az űrlapon nem látja.

Az album szerkesztő űrlapján, az adatok külső betöltésének mintájára („Hiányzó adatok betöltése”) egy gomb a Spotify
keresőjéből kikeresi az albumot, és a hozzá tartozó azonosítót az űrlapra tölti. A mentés az admin dolga, ahogy a
külső adatoknál is.

## Követelmények

### REQ-SPOT-001: Az album Spotify-azonosítójának betöltése az űrlapra

Az admin az album szerkesztő űrlapján egy gombbal elindíthatja a Spotify-keresést az adott albumra. Egyértelmű találat
esetén az album Spotify-link mezője kitöltődik az album azonosítójával. Az űrlap a mentésig nem ír semmit az adatbázisba. A keresés a profilban már összekötött Spotify-fiókkal megy, ezért az űrlapon semmit nem kell újra megadni; ha a Spotify még nincs összekötve, az űrlap a profilra utal.

**Felület:** web
**UX:** [album űrlap](../ux/web/spotify-parositas.md#album-űrlap)
**Technikai:** [callable és rétegek](../technikai/architektura/spotify-parositas.md#a-callable)
**Ticket:** #131

### REQ-SPOT-005: A számok azonosítóinak párosítása megerősítéssel

Ha az album már mentett (van uid-ja), a gomb a számokat is párosítja az album Spotify-tracklistájával. Az eredményt
ablakban mutatja (szám, a hozzá talált Spotify-szám): minden jelölhető sor alapból be van jelölve, a „Spotify-azonosítók
mentése (n)” gomb csak a jelölteket írja a számok dokumentumaiba. A kitöltött `spotifyTrackId`-jű vagy pár nélküli
sor nem jelölhető, a kitöltöttet a rendszer nem írja felül. Csak a saját (kiadás nélküli) számok szerepelnek. A
megerősítés az album mentésétől független; az album saját Spotify-linkjét ez sosem írja.

**Felület:** web
**UX:** [számok összevetése](../ux/web/spotify-parositas.md#számok-összevetése)
**Technikai:** [írás](../technikai/architektura/spotify-parositas.md#az-írás)
**Ticket:** #131

### REQ-SPOT-006: Közelítő találat: jelöltek listája

Ha nincs egyértelmű találat, de van közelítő, a gomb ablakban kilistázza a jelölteket (legfeljebb 5), mindegyiknél
„Megnyitás a Spotifyon” linkkel és „Ezt használom” gombbal. A választott azonosító kerül a mezőbe (mentett albumnál
ezután a számok ablaka is megnyílik). Választás nélkül semmi nem töltődik be.

**Felület:** web
**UX:** [album űrlap](../ux/web/spotify-parositas.md#album-űrlap)
**Ticket:** #131

### REQ-SPOT-002: Ugyanaz a döntés, mint a szkriptnél

A gomb ugyanazzal a párosító logikával dönt, mint a szkript (`spotify-match.ts`): csak az az album egyértelmű, amelyik
ugyanaz a cím ugyanattól az előadótól. A közelítő találat (élő album a stúdióé helyett, „Part II” a „Part I” helyett)
sosem töltődik be magától (lásd REQ-SPOT-006).

**Felület:** web
**Technikai:** [a callable](../technikai/architektura/spotify-parositas.md#a-callable)
**Ticket:** #131

### REQ-SPOT-003: A kitöltött azonosítót a gomb nem írja felül

Ha a Spotify-link mező már ki van töltve, a gomb nem cseréli ki. A másik találatot legfeljebb felajánlja.

**Felület:** web
**Ticket:** #131

### REQ-SPOT-004: Csak az admin használhatja

A gomb és a mögötte álló szerveroldali művelet csak a megfelelő permissionnel (lásd a technikai doksit) érhető el.
A szerver is ellenőriz, nem csak a felület.

**Felület:** web
**Technikai:** [jogosultság](../technikai/architektura/spotify-parositas.md#jogosultság)
**Ticket:** #131

## Nem része

- A teljes katalógus tömeges párosítása az appból: az a szkript (#122, #130) dolga marad.
- Nem Spotify-forrás párosítása. A YouTube-é a [YouTube-integráció](youtube.md) dolga.
