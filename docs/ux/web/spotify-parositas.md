# Web: Spotify-párosítás

**Követelmények:** [REQ-SPOT-*](../../felhasznaloi/spotify-parositas.md)

A vázlatok kézzel készültek; a megvalósítás után valódi felvételre cseréljük őket.

## Album űrlap

- **Belépés:** az `ADMIN` vagy az `updateAlbumEntity` permissionnel rendelkező felhasználó → album szerkesztése. A
  gomb a Spotify-link mező mellett áll, másnak nem látszik (REQ-SPOT-004).

```
Spotify-link
┌────────────────────────────────────────┐ [ ⟳ Keresés a Spotifyon ]
│                                        │
└────────────────────────────────────────┘
Opcionális. Illeszd be az album linkjét a Spotify-ból…
```

| Állapot | Mit lát az admin |
|---|---|
| keresés | a gomb töltésjelzővel, újabb kattintás addig nem indít keresést |
| egyértelmű találat | a mező kitöltődik az album linkjével; mentésig nincs írás. Mentett albumnál megnyílik a számok ablaka |
| közelítő találat | a jelöltek ablaka (REQ-SPOT-006), választás után kerül a mezőbe |
| nincs találat | „A Spotifyon nincs ilyen album.” |
| a Spotify szünetet kér | „A Spotify szünetet kér. Próbáld újra egy pillanat múlva.” |
| hiba | „A Spotify-keresés nem sikerült. Próbáld újra.”, a gomb újra használható |
| nincs Spotify-kapcsolat | „A kereséshez kapcsold össze a Spotify-fiókodat a profilodban.”; a keresés nem indul, a gomb újra használható |
| a Spotify elutasította a bejelentkezést | „A Spotify nem fogadta el a bejelentkezést. Jelentkezz be újra a profilodban.”, a gomb újra használható |
| a mező már kitöltött | „A Spotify-link már ki van töltve.”, a gomb nem cserél, nem is keres (REQ-SPOT-003) |

## Jelöltek ablaka

- **Belépés:** közelítő találatnál (nincs pontos, de van jelölt). A háttér elsötétül, a maszkra kattintás bezárja.

```
┌ Közeli találatok a Spotifyon ──────────────────────────┐
│ Nincs pontos találat. Válaszd ki a megfelelő albumot,  │
│ vagy zárd be.                                          │
│ Rust in Peace · Megadeth · 1990                        │
│            [Megnyitás a Spotifyon]  [Ezt használom]    │
│ Rust in Peace… Live · Megadeth · 2010                  │
│            [Megnyitás a Spotifyon]  [Ezt használom]    │
│                                              [Mégse]   │
└────────────────────────────────────────────────────────┘
```

Legfeljebb 5 jelölt, a legjobb elöl. Az „Ezt használom” a mezőbe teszi az azonosítót; a „Mégse” és a bezárás
semmit nem tölt be.

## Számok összevetése

- **Belépés:** a mező kitöltése után (egyértelmű találat vagy választott jelölt), de csak mentett albumnál (van
  uid-ja); mentetlen albumnál a számok ablaka nem nyílik meg. Csak a saját, kiadás nélküli számok szerepelnek.

```
┌ Zeneszámok párosítása a Spotifyjal ──────────────────────────┐
│ ☑ 1  Holy Wars…           → Holy Wars… The Punishment        │
│ ☑ 2  Hangar 18            → Hangar 18                        │
│ ☐ 3  Take No Prisoners    Nincs pár                          │
│ ☐ 4  Five Magics          Már van Spotify-azonosítója        │
│        [Mégse]  [✓ Spotify-azonosítók mentése (2)]           │
└───────────────────────────────────────────────────────────────┘
```

- Alapból minden jelölhető sor be van jelölve; a gomb felirata a jelöltek számát mutatja, és nulla jelölésnél
  inaktív.
- A kitöltött azonosítójú vagy pár nélküli sor szürke, és nem jelölhető (REQ-SPOT-005).
- Mentés után az ablak bezárul, és „A zeneszám-azonosítók mentve.” üzenet áll. Az album linkjét ez nem írja.

## Folyamat

```mermaid
flowchart LR
  A[Keresés a Spotifyon] --> A2{Van Spotify-kapcsolat?}
  A2 -->|nincs| A3[Üzenet: kösd össze a profilodban]
  A2 -->|van| B[spotifyAlbum: match]
  B -->|a Spotify elutasította| A4[Üzenet: jelentkezz be újra a profilodban]
  B --> C{Találat}
  C -->|egyértelmű| D[Mező kitöltve]
  C -->|közelítő| E[Jelöltek ablaka]
  C -->|nincs| F[Üzenet]
  E -->|Ezt használom| G[match a választott azonosítóval]
  G --> D
  D --> H{Mentett album?}
  H -->|igen| I[Számok ablaka]
  H -->|nem| K[Mentés: az admin dolga]
  I -->|Spotify-azonosítók mentése| J[spotifyAlbum: apply]
  D --> K
```
