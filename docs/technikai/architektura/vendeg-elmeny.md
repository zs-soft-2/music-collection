# Vendég-élmény architektúra

**Követelmények:** [REQ-GUEST-*](../../felhasznaloi/vendeg-elmeny.md)

## Ami ma megvan

- **Vendég-bundle:** a be nem jelentkezett kliens a `@guest` hatókörű, zárt bundle-t kapja
  (`CatalogScopeService`, `CatalogSessionService`, `composeGuestBundleDaily`). Ami a nyitólapról elérhető,
  az benne van (#63).
- **Pontozás:** `resolveMusicCollection`, `compareWithCollection`, `scoreCollection` (`libs/domain/music/music-collection`).
  Tiszta függvények, a kliensen futnak, semmit nem tárolnak. A bemenetük `OwnedCopy[]`.
- **Napi kérdés:** a `daily-question/{day}` olvasása `isAuthed()`, a megfejtés a `secret` almappában van
  (`allow read, write: if false`). Az `answerDailyQuestion` callable `request.auth.uid`-t kér, kiértékel, és a
  pontot a `user/{uid}/game/daily-question` kasszába írja. Egy tipp egy napra, tranzakcióban.
- **Mérés:** `AnalyticsService.track(name, params)`, zárt eseménylistával (`libs/core/api/.../analytics.ts`).
  Ma a keresésre, a belépésre és a felvitelekre van bekötve.
- **Belépés:** `AuthenticationStateService.dispatchLogin()` (Google).

## Ami változik

```
Collection lap (komponens)
   │
   ▼
CollectionDetailPageStore ──► GuestShelfEffect ──► GuestShelfRepository (localStorage)
   │                               │
   │                               └─ flush(): belépéskor ► CollectionItemEffect (meglévő felvitel)
   ▼
OwnedCopy[] (vendég + fiók) ──► scoreCollection (változatlan)
```

A rétegek a szokott láncot követik: komponens → store → effect → repository. A komponens nem fér a
`localStorage`-hoz.

## A mini-polc

- **Modell:** `GuestShelfEntry { albumId, markedAt }`. Verziózott dokumentum egy kulcs alatt:
  `mc-guest-shelf` (`{ version: 1, entries: [...] }`). Nincs benne név, fotó vagy pont: csak az album azonosítója.
- **`GuestShelfRepository`:** olvas, ír, töröl. Hibatűrő: ha a `localStorage` nem elérhető (privát mód,
  megtelt), a mini-polc a memóriában marad, és a felület ezt jelzi.
- **`GuestShelfEffect`:** az üzleti szabályok helye.
    - jelölés / visszavonás, felső határ (10, REQ-GUEST-001), duplikátum-védelem;
    - zárt kirakat: csak a vendég-bundle-ben lévő albumot fogad el (REQ-GUEST-008);
    - `toOwnedCopies(entries)`: album-szintű `OwnedCopy` (hordozó nélküli általános kiadás: 5 pont, Gyakori,
      egységes sorozatba nem számít). Ezt a szintet a #121 vezeti be, nélküle a vendég-jelölés nem pontozható.
    - `flush()`: belépéskor végigmegy a bejegyzéseken, és a meglévő felvitelen át létrehozza a példányokat.
      Idempotens: ha az album már a fiókban van, kihagyja. A siker után törli a helyi bejegyzést, hiba esetén
      megtartja.
- **Store:** a `CollectionDetailPageStore` a vendég jelöléseit és a fiók példányait egy `OwnedCopy[]` listába
  fűzi, és a meglévő `scoreCollection`-nel számol. Bejelentkezve a vendég-ág üres, és semmi nem változik.
- **Átvitel indítása:** a bejelentkezés utáni állapotváltás (`selectIsAuthenticated$`) hívja a `flush()`-t.
  Az eredmény (átvitt darabszám) a felületen egy értesítésben jelenik meg.

## A vendég kérdése

A mai kérdés megfejtésének kiszivárgása a fő kockázat: egy hitelesítés nélküli végpont négy hívással
megtalálná a megfejtést, és belépve pontot érne érte. Ezért a vendég a **tegnapi** kérdést kapja
(REQ-GUEST-006, REQ-GUEST-007).

- **Callable:** `previewDailyQuestion` (hitelesítés nélkül hívható). Csak az előző napra ad kérdést és
  értékelést. A mai napra mindig `failed-precondition`.
- **Miért biztonságos:** a tegnapi kérdés megfejtése már nem ér pontot, a `answerDailyQuestion` pedig a
  napot a szerver órájából veszi, és `stale-day` hibát ad a régi napra. A preview semmit nem ír: nem kapcsol
  pontot, sorozatot vagy ranglistát.
- **Kérdés olvasása:** a tegnapi kérdés a callable válaszában jön, a `daily-question/{day}` rules nem lazul.
  Így a `firestore.rules` nem változik a vendég miatt.
- **Visszaélés:** a végpont az előző nap kérdéséhez korlátlanul hívható, ami ártalmatlan, mert nincs mit
  nyerni vele. A hívásszám korlátját (példányszám, költségkeret) a megvalósításkor kell ellenőrizni.
- **Vendég tippje:** a böngészőben tárolódik (`mc-guest-daily`, nap + tipp), hogy a vendég ugyanarra a
  kérdésre ne tippelhessen újra az oldal frissítésével. Ez kényelem, nem védelem.

## Jogosultságok és rules

- A mini-polc csak a böngészőben él, ezért nincs Firestore-írás és nincs rules-változás.
- A `previewDailyQuestion` nem érint dokumentumot, amit a rules védene.
- A flush a bejelentkezett gyűjtő saját példányait írja, a meglévő útvonalon és a meglévő jogosultsággal.

## Mérés

Új események az `AnalyticsEventName` listában, a zárt lista szabályai szerint (csak darab, fajta, forrás):

| Esemény                   | Mikor                                 | Paraméterek                  |
| ------------------------- | ------------------------------------- | ---------------------------- |
| `guest_album_marked`      | a vendég megjelölt egy albumot        | `count` (hányadik), `source` |
| `sign_in_prompt_shown`    | megjelent a belépési felkérés         | `source`                     |
| `sign_in_prompt_accepted` | a felkérésről indult belépés          | `source`                     |
| `guest_daily_answered`    | a vendég megválaszolta a napi kérdést | `correct` (bool)             |
| `guest_shelf_transferred` | a belépés után átment a mini-polc     | `count`                      |

A meglévő `login` eseményhez egy `source` paraméter kerül, hogy a tölcsér a vendég-útról érkezőket meg tudja
különböztetni. A belépés ma elindíthat másik oldalról is, ezért a forrást a felkérés adja át a belépésnek.

## Deploy-igény

- **Function:** `previewDailyQuestion`. Deploy nélkül a vendég napi kérdése hibát ad, ezért a felület rejti a
  gombot, ha a hívás `not-found`-ot ad.
- **Rules / index:** nem kell.
- **Vendég-bundle:** nem változik.

## Függőségek

- **#121** (három pontossági szint): az album-szintű példány nélkül a mini-polc nem pontozható, és az átvitel
  sem tud mit létrehozni. A mini-polc a #121 után építhető.
