# Vendég-élmény: a belépésig vezető út

**Azonosító-előtag:** GUEST
**Technikai:** [vendég-élmény architektúra](../technikai/architektura/vendeg-elmeny.md)
**UX:** [web vendég-élmény](../ux/web/vendeg-elmeny.md)

## Felhasználói leírás

A be nem jelentkezett látogató ma a kirakatot nézi: a nyitólapot, a katalógust és a collection-ök lapjait.
Amit ki lehetne próbálni (a polc, a napi kérdés), az belépés mögött van, ezért a „Csatlakozz” gomb olyasmit
kér, amit a látogató még nem kapott meg.

A cél a **regisztráció**: a látogató azért lépjen be, mert addigra már kapott valamit, és a belépés ezt
megtartja neki. Két dolgot próbálhat ki belépés nélkül:

- a **mini-polcot**: néhány lemezt megjelöl egy collection lapján, és azonnal látja a haladását és a pontját;
- a **napi kérdést**: egy kérdésre tippel, és látja, jó volt-e.

A belépés a kettőt a fiókba viszi. A vendég semmit nem ír a szerverre, és semmi nem vész el.

## Követelmények

### REQ-GUEST-001: Mini-polc belépés nélkül

A vendég a collection lapján (`/collections/:slug`) az album-rács albumain megjelölheti, hogy megvan neki.
A jelölés album-szintű (hordozó és kiadás nélkül), mert egy látogató ennél pontosabbat nem tud, és nem is
akar megadni. A vendég legfeljebb 10 albumot jelölhet meg: egy collection 6–10 albumos, és az átvitel így
kiszámítható marad. A jelölés más oldalon nem érhető el, a nagy kártya és a csempék a collection lapjára
visznek.

**Felület:** web
**UX:** [Collection lap vendégként](../ux/web/vendeg-elmeny.md#collection-lap-vendégként)

### REQ-GUEST-002: Azonnali haladás és pont

A jelölés után a collection lapja azonnal mutatja a haladást (hány album van meg) és a „legalább N pont”
értéket, ugyanazzal a számítással és képletekkel, mint a bejelentkezett gyűjtőnek. A vendég jelölése
album-szintű példányként számít (REQ-COPY-008…012, REQ-SCORE-005).

**Felület:** web
**UX:** [Collection lap vendégként](../ux/web/vendeg-elmeny.md#collection-lap-vendégként)

### REQ-GUEST-003: A mini-polc a böngészőben marad

A vendég jelölései csak a böngészőben tárolódnak. A szerverre nem kerül belőlük semmi, amíg a vendég nem
lép be. Ha a vendég törli a böngésző adatait, a mini-polc elvész, és erről a felület nem ígér mást.

**Felület:** web

### REQ-GUEST-004: A mini-polc átmegy a fiókba

Belépéskor a vendég jelölései album-szintű példányként a fiókba kerülnek. Ami már a fiókban van (ugyanaz az
album), azt a felvitel nem duplikálja. Az átvitel végén a felület megmondja, mennyit vitt át, és a helyi
mini-polc kiürül. Ha az átvitel nem sikerül, a helyi mini-polc megmarad, és a következő belépés újra
megpróbálja.

**Felület:** web
**Függ:** a három pontossági szint (#121)

### REQ-GUEST-005: A belépést a haladás kéri

A belépés kérése nem előzi meg a kipróbálást. Az első jelölés után a haladás-sáv alatt megjelenik egy
mondat és egy gomb: a haladás megmarad, ha belép. A felület nem takarja le az oldalt, és nem tér vissza,
ha a vendég elrejtette.

**Felület:** web
**UX:** [Belépési felkérés](../ux/web/vendeg-elmeny.md#belépési-felkérés)

### REQ-GUEST-006: Napi kérdés vendégként

A vendég a nyitólapról eljut a **tegnapi** napi kérdéshez, egyszer tippelhet, és a tipp után látja, jó volt-e,
és mi a helyes válasz. A felület kimondja, hogy a tegnapi kérdésről van szó. A vendég nem kap pontot,
sorozatot és ranglista-helyet. A tipp után a felület megmutatja, mit hozott volna a belépés: a pontot és a
sorozat kezdetét. Belépés után a vendég a mai kérdésre a szokott módon tippelhet, a vendég-tipp nem számít bele.

**Felület:** web
**UX:** [Napi kérdés vendégként](../ux/web/vendeg-elmeny.md#napi-kérdés-vendégként)

### REQ-GUEST-007: A vendég válasza nem rontja a játékot

A vendég-változat nem adhat előnyt a pontért játszóknak. Nem szivárogtathatja ki a pontot érő kérdés
megfejtését: a hitelesítés nélküli végpont a mai napra soha nem válaszol, csak a tegnapira.

**Felület:** web
**Technikai:** [A vendég kérdése](../technikai/architektura/vendeg-elmeny.md#a-vendég-kérdése)

### REQ-GUEST-008: Zárt kirakat

A mini-polc csak olyan albumot kínál, amelyik a vendég-bundle-ben van (#63 elve: ami a nyitólapról elérhető,
az benne van). A vendég nem jelölhet olyat, ami a belépés után máshogy oldódna fel.

**Felület:** web

### REQ-GUEST-009: A tölcsér mérése

Az app méri a vendég útját: a jelölés kezdetét, a belépési felkérés megjelenését és elfogadását, a vendég
napi kérdésének megválaszolását. Az események csak darabszámot, fajtát és forrást hordoznak, soha az albumot
vagy a választ.

**Felület:** web
**Technikai:** [Mérés](../technikai/architektura/vendeg-elmeny.md#mérés)

## Nem része

- Firebase anonim hitelesítés. A látogatók `isAuthed`-vé válnának a rules-ban, és a vendég-bundle kulcsa
  (`@guest`) a bejelentkezési állapotból jön.
- Vendég-pont, vendég-sorozat, vendég a ranglistán.
- Vendég-értékelés és vendég-kívánságlista.
- Szerveroldali vendég-tárolás.
