# Web: katalógus-letöltés és műfaj-adminok

**Követelmények:** [REQ-CATALOG-*](../../felhasznaloi/katalogus-letoltes.md)

A vázlatok kézzel készültek; a megvalósítás után valódi felvételre cseréljük őket.

## Munkaterület az adminnak

- **Belépés:** profil → Gyűjtemény fül, a meglévő műfaj-választó (REQ-CATALOG-007).
- A teljes admin ugyanazt a választót látja, mint a gyűjtő, egy magyarázó sorral. A műfaj-admin a szerepköre műfajait
  zárt (nem levehető) címkeként látja, mellettük a saját választását (REQ-CATALOG-015).

```
Mit gyűjtesz?
Válassz legfeljebb 2 műfajt. A böngésződ csak ezeket tölti le.
Adminként a többi műfajt az admin listák a szerverről mutatják.

[🔒 Rock]  ← a szerepköröd műfaja
[ Jazz ] [ Blues ] [ Metal ] …

[Mentés]
```

| Állapot                        | Mit lát                                                                                |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| nincs választás (teljes admin) | a főoldalon a műfaj-választó, mint a gyűjtőnek (REQ-CATALOG-007)                       |
| mentés után                    | a böngésző a régi gyorsítótárat törli, és újratölt (a meglévő `CatalogSessionService`) |
| műfaj-admin                    | a szerepkör műfajai zárt címkék, a profil műfajai választhatók                         |

## Lapozott admin lista

- **Belépés:** admin → Előadók / Albumok / Kiadások / Kiadók / Zenészek (REQ-CATALOG-008).

```
Albumok                                    [+ Új album]
┌ Keresés a név elejére…──────┐  Műfaj: [Rock ▾]
└─────────────────────────────┘
Név                 Előadó          Év    Műfaj
Ash and Ember       Iron Lantern    1985  Rock
Midnight Forge      Iron Lantern    1983  Rock
…
                         1–50       [‹ Előző]  [Következő ›]
```

| Állapot     | Mit lát                                                                             |
| ----------- | ----------------------------------------------------------------------------------- |
| töltés      | csontváz-sorok az oldal helyén                                                      |
| találat     | legfeljebb 50 sor, a „Következő" csak akkor aktív, ha van még                       |
| üres        | „Nincs ilyen nevű album ebben a műfajban."                                          |
| hiba        | „A lista nem töltődött be. Próbáld újra.", újrapróbálás gombbal                     |
| műfaj-admin | a műfaj-szűrő alapból az ő műfaja; más műfaj sorai szürkék, „csak olvasás" címkével |

- A keresés gépelés után 300 ms-mal indul, és az első oldalra ugrik.
- Telefonon a lista kártyanézet marad (#134), a lapozó gombok a lista alján.

## Szerepkör-szerkesztő műfajlistával

- **Belépés:** admin → Szerepkörök → szerepkör szerkesztése (REQ-CATALOG-016). Csak a teljes admin éri el.

```
Szerepkör: Rock szerkesztő
Műfajok:  [Rock ×]  [+ műfaj]
          Üresen hagyva a szerepkör minden műfajra szól.
Jogok:    ☑ Album létrehozása  ☑ Album szerkesztése  …
```

| Állapot                                                      | Mit lát                                                               |
| ------------------------------------------------------------ | --------------------------------------------------------------------- |
| nincs műfaj                                                  | „Minden műfaj" címke a szerepkör-listán                               |
| van műfaj                                                    | a szerepkör-listán a műfajok címkeként                                |
| kiadó-, felhasználó- vagy szerepkör-jog műfajos szerepkörben | figyelmeztetés: „Ez a jog műfajhoz kötött szerepkörben nem érvényes." |

## Bundle admin figyelmeztetés

- **Belépés:** admin → Bundle-ök (REQ-CATALOG-017).

```
Műfaj-bundle-ök
Rock    5 dokumentum   ma 09:01   ✓ friss
Jazz    —              nincs kiadva   ⚠ [Újraépítés]
Blues   120 dokumentum tegnap     ⚠ 14 változás azóta  [Újraépítés]
```

| Állapot      | Mit lát                                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| friss        | zöld pipa                                                                                                                                 |
| elavult      | sárga jel, a változások száma és az újraépítés gomb                                                                                       |
| nincs kiadva | sárga jel, „nincs kiadva" és az újraépítés gomb; a fejlécben összesítő: „1 műfajnak nincs bundle-je — a követőinek hiányos a katalógusa." |
