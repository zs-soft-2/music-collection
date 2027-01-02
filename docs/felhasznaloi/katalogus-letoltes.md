# Katalógus-letöltés: részletekben, soha nem egyben

**Azonosító-előtag:** CATALOG
**Technikai:** [katalógus-letöltés architektúra](../technikai/architektura/katalogus-letoltes.md), [ADR-008](../technikai/adr/ADR-008-katalogus-soha-nem-egyben.md)
**UX:** [web katalógus-letöltés](../ux/web/katalogus-letoltes.md)
**Ticket:** #155 (doksi); feature-ticketek: #156–#160

## Felhasználói leírás

Az app a katalógust a böngészőbe tölti, hogy a lapok gyorsan és offline is működjenek. A letöltés ma a hatókörtől
függ: a vendég a kirakatot kapja, a műfajt választott gyűjtő a műfajai bundle-jét. Három úton azonban ma is a teljes
katalógus jön le:

- az admin, aki nem követ műfajt, szándékosan mindent letölt, mert az admin listák a helyi gyorsítótárból olvasnak;
- ha egy műfaj- vagy a vendég-bundle hiányzik vagy nem tölthető be, a kliens csendben a teljes letöltésre esik vissza;
- a nem műfajhoz kötött entitások (kiadás, kiadó, collection, koncert) mindenkinek teljesen jönnek le.

Egy nagy katalógusnál ez percekig tartó letöltés és sok Firestore-olvasás. A cél: **a katalógus soha nem jön le
egyben.** Mindenki csak a munkájához kellő műfajokat tölti le, a többit igény szerint, részletekben kapja meg.

Ehhez két új dolog kell:

- **Az admin is műfajokban dolgozik.** A helyi gyorsítótárban csak a választott műfajai vannak, az admin listák pedig
  a szerverről, lapozva töltenek, így más műfajt is elér, letöltés nélkül.
- **Műfaj-adminok.** Egy szerepkör megkaphat egy műfajlistát. Aki ezt a szerepkört hordozza, csak ezekben a
  műfajokban szerkeszthet katalógust, és alapból csak ezek töltődnek le neki.

## Követelmények

### REQ-CATALOG-001: A katalógus soha nem jön le egyben

Az app egyetlen felhasználónak, egyetlen állapotban sem tölti le egyben a műfajhoz kötött katalógust (előadó, album,
kiadás, szám, zenész, tagság, közreműködés). Minden letöltés egy hatókörhöz tartozik: a kirakathoz vagy egy-egy
műfajhoz. Ami ezen kívül esik, azt az app név vagy azonosító szerint, egyenként vagy lapozva kéri le.

**Felület:** mindkettő
**Technikai:** [hatókörök](../technikai/architektura/katalogus-letoltes.md#hatókörök)
**Ticket:** #158

### REQ-CATALOG-002: Hiányzó bundle-nél nincs visszaesés

Ha egy műfaj- vagy a vendég-bundle nincs kiadva vagy nem tölthető be, az app nem tölti le helyette a teljes
katalógust. Amit a többi bundle hozott, azt mutatja, és amit egy lap név vagy azonosító szerint kér (egy előadó, egy
album), azt egyenként lekéri. A felhasználó ebből nem lát hibaüzenetet, az admin a bundle admin lapon figyelmeztetést
kap (REQ-CATALOG-017).

**Felület:** mindkettő
**Technikai:** [visszaesés](../technikai/architektura/katalogus-letoltes.md#visszaesés-helyett-egyenkénti-lekérés)
**Ticket:** #158

### REQ-CATALOG-003: Vendég és műfaj nélküli gyűjtő: a kirakat

A vendég és a műfajt még nem választott gyűjtő a kirakatot kapja, ahogy ma. A műfaj nélküli gyűjtőnek a főoldalon
a műfaj-választó áll (#63), mögötte a kirakaton túl semmi nem töltődik le.

**Felület:** mindkettő
**Ticket:** #158

### REQ-CATALOG-004: Gyűjtő: csak a műfajai

A műfajt választott gyűjtő csak a választott (legfeljebb két) műfaj bundle-jét tölti le, ahogy ma. A REQ-CATALOG-002
miatt egy hiányzó műfaj-bundle sem húzza le a teljes katalógust.

**Felület:** mindkettő
**Ticket:** #158

### REQ-CATALOG-005: A kiadás a műfaj-bundle-be kerül

A kiadás (release) az albuma műfaját kapja, és a műfaj-bundle része lesz. A kiadás ma mindenkinek teljesen jön le.

**Felület:** mindkettő
**Technikai:** [adatmodell](../technikai/architektura/katalogus-letoltes.md#adatmodell)
**Ticket:** #156, #158

### REQ-CATALOG-006: A kis entitások teljesek maradnak

A kiadó (label), a collection-definíció (music-collection), a taxonómiák (műfaj, stílus), valamint a koncert és a
helyszín továbbra is teljesen töltődnek le. Ezek kicsik, és több műfajon átívelnek.

**Felület:** mindkettő
**Ticket:** #158

### REQ-CATALOG-007: A teljes jogú admin is műfajokban dolgozik

A teljes jogú admin (`ADMIN` permission) helyi gyorsítótárában is csak a választott műfajai vannak. A műfajt ugyanott
választja, ahol a gyűjtő: a profil Gyűjtemény fülén. A teljes katalógus-jelző (`mc-catalog-whole`) megszűnik. Amíg
nem választott műfajt, ugyanazt kapja, mint a műfaj nélküli gyűjtő: a kirakatot és a főoldalon a műfaj-választót. Az
admin listák (REQ-CATALOG-008) ettől függetlenül működnek.

**Felület:** web
**UX:** [munkaterület](../ux/web/katalogus-letoltes.md#munkaterület-az-adminnak)
**Ticket:** #158

### REQ-CATALOG-008: Az admin listák a szerverről, lapozva töltenek

Az admin listák (előadó, album, kiadás, kiadó, zenész) nem a helyi gyorsítótárból olvasnak, hanem a szerverről,
oldalanként. A listán lehet keresni a név elejére, rendezni név szerint, és szűrni műfajra. A lista egyszerre egy
oldalnyit (50 sort) tölt le, és a következő oldalt csak kérésre.

**Felület:** web
**UX:** [lapozott admin lista](../ux/web/katalogus-letoltes.md#lapozott-admin-lista)
**Technikai:** [lapozott lekérdezés](../technikai/architektura/katalogus-letoltes.md#lapozott-admin-listák)
**Ticket:** #157

### REQ-CATALOG-009: Az admin vezérlőpult számai a szerverről jönnek

A vezérlőpult darabszámai és statisztikái (albumok, előadók, számok, tagságok) szerveroldali összesítésből jönnek,
nem a teljes lista letöltéséből.

**Felület:** web
**Ticket:** #157

### REQ-CATALOG-010: A kapcsolatháló a hatókörön belül marad

A kapcsolatháló a letöltött műfajok előadóiból és tagságaiból épül. Egy másik műfaj előadója akkor jelenik meg, ha a
háló egy zenészen át odavezet, és akkor azt az egy előadót kéri le az app.

**Felület:** web
**Ticket:** #158

### REQ-CATALOG-011: A release-kérések elbírálása azonosító szerint tölt

A release-kérések admin lapja csak azokat a kiadásokat és albumokat kéri le, amelyekre a nyitott kérések
hivatkoznak, nem a teljes kiadás-listát.

**Felület:** web
**Ticket:** #157

### REQ-CATALOG-012: A collection-szerkesztő választói szerverről keresnek

A collection-szerkesztő előadó- és zenész-választója gépelésre a szerverről keres (név eleje szerint), nem a teljes
listából szűr.

**Felület:** web
**Ticket:** #157

### REQ-CATALOG-013: Műfajhoz kötött szerepkör

A szerepkör (role) kaphat egy műfajlistát. Ha a lista üres, a szerepkör jogai minden műfajra érvényesek, ahogy ma. Ha
nem üres, a szerepkör katalógus-jogai (létrehozás, szerkesztés, törlés) csak ezekre a műfajokra érvényesek.

**Felület:** web
**Technikai:** [jogosultság](../technikai/architektura/katalogus-letoltes.md#jogosultság)
**Ticket:** #160

### REQ-CATALOG-014: A műfaj-admin csak a saját műfajában ír

A műfaj-admin csak olyan katalógus-entitást hozhat létre, szerkeszthet vagy törölhet, amelyik a szerepköre
műfajaiba tartozik. Ezt a Firestore-szabály kényszeríti, nem csak a felület. Egy másik műfajú albumot a felület
csak olvasásra mutat neki.

**Felület:** web
**Technikai:** [szabályok](../technikai/architektura/katalogus-letoltes.md#szabályok)
**Ticket:** #156, #160

### REQ-CATALOG-015: A műfaj-admin alapból a saját műfajait tölti le

A műfaj-admin letöltési hatókörét a szerepköre műfajai és a profilban gyűjtőként választott műfajai együtt adják.
A szerepkör műfajai a választóban zárt címkék, nem vehetők le; a profilban legfeljebb két további műfajt választhat.

**Felület:** web
**Ticket:** #160

### REQ-CATALOG-016: Műfajlista a szerepkör-szerkesztőben

Az `/admin/role` szerkesztőjében a szerepkörhöz műfajokat lehet rendelni a taxonómiából. A szerepkör-listán látszik,
melyik szerepkör melyik műfajokra szól.

**Felület:** web
**UX:** [szerepkör-szerkesztő](../ux/web/katalogus-letoltes.md#szerepkör-szerkesztő-műfajlistával)
**Ticket:** #160

### REQ-CATALOG-017: A bundle admin lap figyelmeztet a hiányzó bundle-re

A bundle admin lap (`/admin/bundles`) megjelöli azt a műfajt, amelyiknek nincs kiadott bundle-je, vagy amelyik
bundle-je régebbi a műfaj legutóbbi változásánál, és felajánlja az újraépítést.

**Felület:** web
**UX:** [bundle figyelmeztetés](../ux/web/katalogus-letoltes.md#bundle-admin-figyelmeztetés)
**Ticket:** #159

### REQ-CATALOG-018: A műfaj-admin eléri az admin felületet

A műfaj-admin az admin felületen a katalógus lapjait (előadó, album, kiadás, zenész) látja. A listák alapból az ő
műfajaira szűrnek. A felhasználó- és szerepkör-kezelés, valamint a kiadó csak a teljes jogú adminé.

**Felület:** web
**Ticket:** #160

### REQ-CATALOG-019: A több műfajú entitások szerkesztése

Zenészt az a műfaj-admin hozhat létre, szerkeszthet vagy törölhet, akinek legalább egy közös műfaja van vele (a
zenész műfajai a zenekarai műfajai). Kiadót csak a műfajkorlát nélküli admin írhat.

**Felület:** web
**Technikai:** [jogosultság](../technikai/architektura/katalogus-letoltes.md#jogosultság)
**Ticket:** #156, #160

### REQ-CATALOG-020: A műfaj-admin a saját műfajában bírál és épít bundle-t

A műfaj-admin a saját műfajaiban elbírálhatja a release-kéréseket, és újraépítheti a műfaja bundle-jét a bundle admin
lapon. Collection-t nem definiálhat, mert a collection több műfajon átívelhet; ez a műfajkorlát nélküli adminé marad.

**Felület:** web
**Technikai:** [jogosultság](../technikai/architektura/katalogus-letoltes.md#jogosultság)
**Ticket:** #160

## Nem része

- A mobil app katalógus-letöltése: a mobil app ugyanezt a szinkron-szolgáltatást használja, a változás oda is
  átmegy, külön követelmény nélkül.
- Teljes szöveges keresés az admin listákban (külső keresőszolgáltatás). A név eleji keresés marad, amíg kevés nem
  lesz.
- A koncert és a helyszín igény szerinti letöltése: külön ticket, ha a koncertadat megnő.
- A katalógus tartalmi szűrése (melyik album melyik műfajba tartozik): a műfaj-hozzárendelés a meglévő `genre`
  mezőből jön.
