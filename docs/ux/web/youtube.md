# Web: YouTube-integráció

**Követelmények:** [REQ-YT-*](../../felhasznaloi/youtube.md)

A vázlatok kézzel készültek. A megvalósítás után valódi felvételre cseréljük őket, 390×844-es és 1280 px széles
viewporttal. Telefonon (720 px alatt) minden keresőgomb csak ikon (`mc-phone-icon`), a felirat a `title`-ben marad,
hogy a link mezőjének több hely jusson.

## Album űrlap

- **Belépés:** az `ADMIN` vagy az `updateAlbumEntity` permissionnel rendelkező felhasználó → album szerkesztése. A két
  gomb másnak nem látszik (REQ-YT-008).

```
YouTube Music link
┌────────────────────────────────────────┐ [ 🔍 Keresés a YouTube Musicban ]
│                                        │
└────────────────────────────────────────┘
Opcionális. Illeszd be az album linkjét a YouTube Musicból…

YouTube-videók
┌────────────────────────────────────────┐ [ 🔍 Videók keresése ]
│ https://www.youtube.com/watch?v=…      │
└────────────────────────────────────────┘
```

| Állapot                                                      | Mit lát az admin                                                                                              |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| keresés                                                      | a gomb töltésjelzővel, újabb kattintás addig nem indít keresést, a YouTube Music-mező addig nem szerkeszthető |
| egyértelmű találat                                           | a mező kitöltődik az album linkjével, mentésig nincs írás. Mentett albumnál megnyílik a számok ablaka         |
| közelítő találat                                             | a jelöltek ablaka (REQ-YT-002), választás után kerül a mezőbe                                                 |
| nincs találat                                                | „A YouTube Musicban nincs ilyen album.”                                                                       |
| elfogyott a napi keret                                       | „A YouTube napi keresési kerete elfogyott, holnap újra próbálhatod.”, a kézi beillesztés működik (REQ-YT-009) |
| hiba                                                         | „A YouTube-keresés nem sikerült. Próbáld újra.”, a gomb újra használható                                      |
| kitöltött, mentett album, érvényes YouTube Music-lista       | a gomb nem keres és nem cserél: megnyitja a számok összevetését a mezőben lévő listával                       |
| kitöltött, de nem mentett album vagy nem YouTube Music-lista | „A YouTube Music link már ki van töltve.”: a gomb nem cserél, nem is keres                                    |
| mentett album, nincs saját szám                              | „Az albumnak nincs saját száma, amit párosítani lehetne.” (a lista ettől még kitöltődik)                      |
| a lista bekerült, a számok olvasása nem sikerült             | „A lista bekerült, de a számokat nem sikerült beolvasni. Nyomd meg újra a párosításhoz.”                      |

## Jelöltek ablaka

- **Belépés:** közelítő találatnál. A háttér elsötétül, a maszkra kattintás bezárja.

```
┌ Közeli találatok a YouTube Musicban ───────────────────┐
│ Nincs pontos találat. Válaszd ki a megfelelő albumot,  │
│ vagy zárd be.                                          │
│ [▣] Orchid · Opeth - Topic · 12 szám                   │
│        [Megnyitás a YouTube Musicban]  [Ezt használom] │
│ [▣] Orchid (Remastered) · Opeth - Topic · 7 szám       │
│        [Megnyitás a YouTube Musicban]  [Ezt használom] │
│                                              [Mégse]   │
└────────────────────────────────────────────────────────┘
```

Legfeljebb 5 jelölt, a legjobb elöl, bélyegképpel. Telefonon a két gomb a sor alá kerül, egymás mellé, teljes
szélességben.

## Számok összevetése

- **Belépés:** a mező kitöltése után (egyértelmű találat vagy választott jelölt), de csak mentett albumnál. Csak a
  saját, kiadás nélküli számok szerepelnek.

```
┌ Zeneszámok párosítása a YouTube Musiccal ────────────────────┐
│ ☑ 1  In Mist She Was Standing  → In Mist She Was Standing    │
│ ☑ 2  Under the Weeping Moon    → Under the Weeping Moon      │
│ ☐ 3  Silhouette                Már van azonosítója           │
│ ☐ 4  Forest of October         Nincs pár                     │
│                       [Mégse]  [YouTube-azonosítók mentése (2)] │
└──────────────────────────────────────────────────────────────┘
```

| Állapot          | Mit lát az admin                                  |
| ---------------- | ------------------------------------------------- |
| mentés           | a gomb töltésjelzővel                             |
| kész             | „A YouTube-azonosítók mentve.”, az ablak bezárul  |
| részben kihagyva | „n mentve, m kihagyva (közben kitöltötték).”      |
| hiba             | „A mentés nem sikerült.”, a jelölések megmaradnak |

Telefonon a táblázat kártyákra bomlik (a szám felül, alatta a pár), ahogy a betöltött adatok táblázata.

## Videókeresés

- **Belépés:** az album „Videók keresése” gombja (több választás), a szám YouTube-link mezője melletti gomb (egy
  választás), vagy az előadó „Videók keresése” gombja (több választás).

```
┌ Videók: Opeth – Orchid ──────────────────────────────────┐
│ ☐ [bélyeg] Opeth - In Mist She Was Standing (Live)  14:09 │
│            Opeth · 2019                                   │
│ ☑ [bélyeg] Opeth - Forest of October (Official)      13:04 │
│            Candlelight Records · 2008                     │
│ ☐ [bélyeg] … már a listában                               │
│                              [Mégse]  [Hozzáadás (1)]     │
└───────────────────────────────────────────────────────────┘
```

| Állapot                | Mit lát az admin                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------- |
| töltés                 | csontváz-sorok                                                                        |
| találat                | legfeljebb 10 sor; a már a mezőben lévő videó szürke, „már a listában”, nem jelölhető |
| nincs találat          | „Nincs találat a YouTube-on.”                                                         |
| elfogyott a napi keret | lásd az album űrlapot                                                                 |
| egy választás (szám)   | jelölőnégyzet helyett rádiógomb, a gomb felirata „Ezt használom”                      |

A bélyegkép a YouTube-é (`i.ytimg.com`), a sorra kattintva a videó új lapon nyílik.

## Előadó lap

- **Belépés:** az előadó oldala, ha van legalább egy videója. Videó nélkül a szakasz nem jelenik meg.

```
Videók
┌──────────┐ ┌──────────┐ ┌──────────┐
│ [bélyeg] │ │ [bélyeg] │ │ [bélyeg] │   → vízszintesen görgethető sor
└──────────┘ └──────────┘ └──────────┘
```

A kártyán csak a bélyegkép látszik, mert a videónak csak az azonosítója tárolódik. A kártyára kattintva a videó a
meglévő YouTube-dokkban szól, a lapon belül. Telefonon a sor vízszintesen görgethető,
egyszerre másfél kártya látszik.

## Lejátszó előfizetés nélkül

- **Belépés:** az albumlap lejátszója, YouTube-forrással.

| Állapot                            | Mit lát a hallgató                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------ |
| előfizető (REQ-YT-007)             | a YouTube Music-album szól, mellette a „Megnyitás a YouTube Musicban” link           |
| nem előfizető, a lista beágyazható | a beágyazott lista szól, ahogy ma                                                    |
| a lista nem beágyazható, van videó | a videók szólnak, felette egy sor: „Az album itt nem játszható, a videóit hallod.”   |
| nincs játszható elem               | „Ez az album csak a YouTube Musicban szól.” és a „Megnyitás a YouTube Musicban” link |

## Rádió

- **Belépés:** a rádió lap és a lejátszó állomás-paneljének „Következik” listája, YouTube-forrással.

```
Következik
  Opeth – Blackwater Park
  Opeth – videó                [videó]
  Katatonia – Brave Murder Day
```

| Állapot                 | Mit lát a hallgató                                                          |
| ----------------------- | --------------------------------------------------------------------------- |
| videó a sorban          | „<Előadó> – videó” és a „videó” jelzés; amikor szól, a videó saját címe     |
| a videó szól            | a YouTube-dokk a videót mutatja, a „Következő” gomb a következő lemezre lép |
| Spotify-forrás          | nincs videó a sorban, a lista csak lemezekből áll                           |
| a videó nem beágyazható | a lejátszó magától a következő elemre lép                                   |

## Lejátszó-beállítás

- **Belépés:** a lejátszó fogaskerék-menüje, a forrás-választás alatt (REQ-YT-007).

```
Forrás:  ( ) Automatikus  ( ) Spotify  (•) YouTube
[ ] Van YouTube Music-előfizetésem
```

## Zeneszám lejátszója

- **Belépés:** a zeneszám lapja, ha a számnak van videója (REQ-YT-011).

```
[borító]  A1 · FOR WHOSE ADVANTAGE? · XENTRIX
          QUESTIONS                          [▶ Play (zöld/piros)] [Teljes képernyő] [Szerkesztés]

┌ lejátszó ──────────────────────────────────────────────────────────┐
│ [borító] Questions                                  [⤢] [⚙]        │
│          ● Xentrix        ← a szóló forrás jele: zöld vagy piros   │
│ ┌ videókeret ──────────────┐                                       │
│ │        ▶                 │                                       │
│ └──────────────────────────┘                                       │
└────────────────────────────────────────────────────────────────────┘
mini-lejátszó:  [borító] Questions · Xentrix  [⏸]
```

| Állapot                        | Fejléc és mini-lejátszó         | Hero Play gomb           | Videókeret                           |
| ------------------------------ | ------------------------------- | ------------------------ | ------------------------------------ |
| semmi nem szól, forrás Spotify | „Questions”, Spotify-jel        | zöld, a Spotifyt indítja | látszik, áll                         |
| a Spotify szól                 | „Questions”, Spotify-jel        | zöld, szünet             | látszik, áll                         |
| a keretben elindul a videó     | „Questions”, YouTube-jel        | piros, szünet            | szól; a Spotify megáll               |
| a videó szól, Play megnyomva   | „Questions”, YouTube-jel        | piros, folytatás         | szünetel                             |
| az album egy másik videója     | a videó saját címe, YouTube-jel | piros                    | szól                                 |
| forrás YouTube                 | „Questions”, YouTube-jel        | piros, a videót indítja  | látszik                              |
| a számnak nincs videója        | ahogy ma                        | ahogy ma                 | nincs (ha az albumnak nincs listája) |

**Folyamat:** Play (Spotify szól) → a hallgató a keretben elindítja a videót → a Spotify megáll, a fejléc és a
mini-lejátszó jele pirosra vált, a cím marad „Questions” → a hero gomb most a videót állítja meg.

## Albumlap lejátszója

- **Belépés:** az albumlap lejátszója (REQ-YT-012).

| Az album YouTube-adatai                      | YouTube-keret                                 | Albumkártya Play gombja            |
| -------------------------------------------- | --------------------------------------------- | ---------------------------------- |
| YouTube Music-lista, videókkal vagy nélkülük | megjelenik, a választóban a lista és a videók | piros, ha a forrás YouTube         |
| csak videók                                  | nincs; a videók a „Videók” szakaszban         | nincs piros gomb; Spotify-jal zöld |
| semmi                                        | nincs                                         | csak Spotify, ha van               |

A „Videók” szakasz az albumlapon ugyanaz, mint az [előadó lapján](#előadó-lap): bélyegkép-kártyák egy sorban, telefonon
vízszintesen görgetve. Csak akkor látszik, ha az albumnak van videója és nincs YouTube Music-listája; listával a videók
a keret választójában vannak, ahogy eddig.
