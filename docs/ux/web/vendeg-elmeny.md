# Web: vendég-élmény

**Követelmények:** [REQ-GUEST-*](../../felhasznaloi/vendeg-elmeny.md)

A vázlatok kézzel készültek; a megvalósítás után valódi felvételre cseréljük őket.

## Collection lap vendégként

- **Belépés:** a nyitólap nagy kártyájáról vagy a collection-csempéről (`/collections/:slug`).
- A vendég a lapot most is látja. Új: az album-rács albumain egy „Megvan nekem” kapcsoló, a fejlécben a
  haladás és a „legalább N pont” sor.

```
Fejléc                                    Albumrács, egy album
┌──────────────────────────────┐          ┌──────────┐
│ Bay Area Thrash '83–'90      │          │ [borító] │
│ ▓▓▓▓▓░░░░░░░░░  2 / 8 album  │          │ Kill 'Em │
│ legalább 21 pont             │          │ All      │
└──────────────────────────────┘          │ [✓ Megvan│
                                          │   nekem] │
                                          └──────────┘
```

| Állapot                                   | Mit lát a vendég                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| nincs jelölés                             | a rács „Megvan nekem” gombokkal, a fejlécben „Jelölj meg néhányat, és látod, hol tartasz”    |
| van jelölés                               | haladás-sáv, „legalább N pont”, a [belépési felkérés](#belépési-felkérés)                    |
| felső határ (10) elérve                   | a további gombok letiltva, a magyarázat: „Lépj be, hogy többet is jelölhess”                 |
| nincs a vendég-bundle-ben (REQ-GUEST-008) | az album nem kapja meg a gombot                                                              |
| a tároló nem elérhető                     | a jelölés a lap bezárásáig él, és egy sor jelzi: „Ez a böngésző nem tárol, a jelölés elvész” |
| bejelentkezve                             | a gomb a szokott példány-felvitel, a vendég-ág nem látszik                                   |

## Belépési felkérés

- **Belépés:** az első jelölés után a haladás-sáv alatt.

```
┌──────────────────────────────────────────────────────────┐
│ 2 albumot jelöltél. Lépj be, hogy megmaradjanak, és      │
│ a pontod a polcodra kerüljön.     [ Belépés Google-lel ] │
│                                                      [×] │
└──────────────────────────────────────────────────────────┘
```

| Állapot           | Viselkedés                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------- |
| első jelölés után | megjelenik, nem takar le semmit                                                           |
| elrejtve (×)      | az adott látogatás végéig rejtve; következő látogatáskor, ha van jelölés, újra megjelenik |
| felső határnál    | a szöveg a határra utal                                                                   |
| belépés közben    | a gomb töltés-állapotú, a jelölések megmaradnak                                           |

## Belépés utáni átvitel

- **Belépés:** a bejelentkezés után, a lapon, ahol a vendég volt.

| Állapot              | Üzenet                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------- |
| sikeres              | „2 albumot átvittünk a polcodra.”                                                           |
| részben (duplikátum) | „1 albumot átvittünk, 1 már a polcodon volt.”                                               |
| hiba                 | „Az átvitel nem sikerült, a jelöléseid megmaradtak. A következő belépéskor újra próbáljuk.” |

## Napi kérdés vendégként

- **Belépés:** a nyitólapról egy kártya; belépés nélkül is látszik. (A belépett gyűjtő a meglévő
  `/daily-question` lapot használja.)
- A vendég a tegnapi kérdést kapja, és a felület ezt kimondja (REQ-GUEST-006).

```
┌────────────────────────────────────────────┐
│ Tegnapi kérdés                             │
│ Melyik évben jelent meg a Master of Puppets?│
│  ( ) 1984   ( ) 1986   ( ) 1988   ( ) 1990 │
│                          [ Elküldöm ]      │
└────────────────────────────────────────────┘

Tipp után
┌────────────────────────────────────────────┐
│ ✓ Jó válasz: 1986                          │
│ Belépve ez 18 pontot és az első napot       │
│ hozta volna a sorozatodnak.                │
│              [ Belépek, és játszom a maira ]│
└────────────────────────────────────────────┘
```

| Állapot                        | Mit lát                                                     |
| ------------------------------ | ----------------------------------------------------------- |
| töltés                         | kérdés-helyőrző                                             |
| kérdés                         | a kérdés és a négy lehetőség                                |
| tippelt                        | jó/rossz, a helyes válasz, a „belépve ennyi lett volna” sor |
| ma már tippelt (a böngészőben) | a tipp eredménye újra, a gomb nélkül                        |
| nincs kérdés                   | a kártya nem jelenik meg                                    |
| a végpont nem érhető el        | a kártya nem jelenik meg (nincs hibaüzenet a látogatónak)   |
| bejelentkezve                  | a kártya a mai kérdéshez vezet a meglévő lapon              |
