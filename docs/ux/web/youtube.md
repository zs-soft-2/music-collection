# Web: YouTube-integráció

**Követelmények:** [REQ-YT-*](../../felhasznaloi/youtube.md)

Az „Előadó lap”, a „Rádió”, a „Profil: YouTube Music” és a „YouTube Music előfizetőnek” szakasz valódi felvételt
kap: a megvalósított komponensekből készültek 2026-12-31-én, 390×844-es és 1280 px széles viewporttal. A többi
vázlat kézzel készült, és a megvalósítás után ezeket is felvételre cseréljük. Telefonon (720 px alatt) minden
keresőgomb csak ikon (`mc-phone-icon`), a felirat a `title`-ben marad, hogy a link mezőjének több hely jusson.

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

| Állapot                                                      | Mit lát az admin                                                                                                                                                                  |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| keresés                                                      | a gomb töltésjelzővel, újabb kattintás addig nem indít keresést, a YouTube Music-mező addig nem szerkeszthető                                                                     |
| egyértelmű találat, mentett album                            | megnyílik a számok ablaka az előadó YouTube Music-csatornájának számaival; a YouTube Music link mező nem változik                                                                 |
| egyértelmű találat, nem mentett album                        | „Az album YouTube Musicban megvan. A számok párosításához előbb mentsd az albumot.”                                                                                               |
| közelítő találat                                             | a jelöltek ablaka (REQ-YT-002): hasonló nevű albumok az előadó csatornáján; választás után a számok ablaka, nem mentett albumnál a „mentsd előbb az albumot” üzenet               |
| nincs találat                                                | „A YouTube Musicban nincs ilyen album.”                                                                                                                                           |
| elfogyott a napi keret                                       | „A YouTube napi keresési kerete elfogyott, holnap újra próbálhatod.”, a kézi beillesztés működik (REQ-YT-009)                                                                     |
| hiba                                                         | „A YouTube-keresés nem sikerült. Próbáld újra.”, a gomb újra használható; ezt látja akkor is, ha egyértelmű a találat, de a számokat nem sikerült beolvasni (a mező nem változik) |
| kitöltött, mentett album, érvényes YouTube Music-lista       | a gomb nem keres és nem cserél: megnyitja a számok összevetését a mezőben lévő listával                                                                                           |
| kitöltött, de nem mentett album vagy nem YouTube Music-lista | „A YouTube Music link már ki van töltve.”: a gomb nem cserél, nem is keres                                                                                                        |
| mentett album, nincs saját szám                              | „Az albumnak nincs saját száma, amit párosítani lehetne.” A bemásolt lista ettől még kitöltődik; a Topic-csatornás találat nem tölt ki semmit                                     |
| a lista bekerült, a számok olvasása nem sikerült             | „A lista bekerült, de a számokat nem sikerült beolvasni. Nyomd meg újra a párosításhoz.”                                                                                          |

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

- **Belépés:** az előadó oldala, ha a zenekarnak van legalább egy videója: az előadónak, valamelyik albumának vagy
  valamelyik albuma számának. Videó nélkül a szakasz nem jelenik meg.

![Az előadó lap Videók szakasza, 1280 px](img/youtube/artist-videos-1280.webp)

![Az előadó lap Videók szakasza, 390 px](img/youtube/artist-videos-390.webp)

A kártyán csak a bélyegkép látszik, mert a videónak csak az azonosítója tárolódik. A kártyára kattintva a videó a
meglévő YouTube-dokkban szól, a lapon belül. A címe a videó saját címe, ahogy a YouTube-lejátszó megnevezi; amíg
nem tudja, az előadó neve áll ott. Nyitott teljes képernyős lejátszónál a videó a színpad közepén áll, nem a sarokban.
A külső lejátszók engedélye nélkül a kártya a YouTube-ra linkel. Telefonon a sor vízszintesen görgethető, egyszerre
másfél kártya látszik.

## YouTube Music előfizetőnek

- **Belépés:** az albumlap lejátszója (REQ-YT-007).

| Állapot                                                        | Mit lát a hallgató                                                                                                          |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| előfizető, az albumnak van YouTube Music-listája               | a forrásválasztóban Spotify és YouTube Music; YouTube Musicnál a lista szól, mellette a „Megnyitás a YouTube Musicban” link |
| előfizető, be van jelentkezve a YouTube-ra ebben a böngészőben | a lista reklám nélkül szól (a YouTube Music-forrás a `youtube.com` beágyazást használja)                                    |
| előfizető, de ebben a böngészőben nincs bejelentkezve          | a lista reklámmal szól; a „Megnyitás a YouTube Musicban” link a saját appjába visz                                          |
| előfizető, a lista beágyazva nem játszható                     | „Ez az album itt nem játszható.” és a „Megnyitás a YouTube Musicban” link; videóra nem vált                                 |
| előfizető, az albumnak nincs listája                           | csak a Spotify, ahogy ma                                                                                                    |
| nem előfizető                                                  | YouTube Music sehol: se forrás, se link, se piros kártya-gomb                                                               |
| bárki, az albumnak vannak videói                               | a „Videók” szakasz, a lejátszótól függetlenül ([albumlap](#albumlap-lejátszója))                                            |

A „nem játszható” állapot: a lista helyén fekete keret, alatta a hibaüzenet és a „Megnyitás a YouTube Musicban” link.

![Az album YouTube-panelje, ha a lista nem játszható, 1280 px](img/youtube/panel-unplayable-1280.webp)

![Az album YouTube-panelje, ha a lista nem játszható, 390 px](img/youtube/panel-unplayable-390.webp)

## Rádió

- **Belépés:** a rádió lap és a lejátszó állomás-paneljének „Következik” listája, bármelyik forrással.

![A Következik lista videós sorral, 1280 px](img/youtube/radio-up-next-1280.webp)

![A Következik lista videós sorral, 390 px](img/youtube/radio-up-next-390.webp)

| Állapot                 | Mit lát a hallgató                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| videó a sorban          | „<Előadó> – videó” a bélyegképével és a „videó” jelzéssel; kattintásra szól                                                                                          |
| a videó szól            | a YouTube-dokk a videót mutatja (nyitott színpadon középen), a cím a videó saját címe, amíg nem tudni, „<Előadó> – videó”; a „Következő” gomb a következő elemre lép |
| Spotify-forrás          | ugyanígy: a videó a sorban marad, és az app YouTube-lejátszóján szól; a Spotify közben megáll                                                                        |
| a videó lejárt          | a lejátszó magától a következő elemre lép                                                                                                                            |
| a videó nem beágyazható | a lejátszó magától a következő elemre lép                                                                                                                            |
| a videó nem indul el    | ha az app nem tudja vezérelni a YouTube-lejátszót (például egy bővítmény letiltja), a sor átugorja a videót, és a következő elem szól                                |
| a fejléc számlálója     | csak a lemezeket számolja: „még 2 lemez várakozik” két lemez és egy videó mellett; ha már csak videó van hátra, „még 1 videó várakozik”                              |

## Profil: YouTube Music

- **Belépés:** a profil lejátszás-beállításai, a „Spotify” szakasz mellett (REQ-YT-007, Q-YT-009).

![A profil YouTube Music-kapcsolója, 1280 px](img/youtube/profile-youtube-music-1280.webp)

![A profil YouTube Music-kapcsolója, 390 px](img/youtube/profile-youtube-music-390.webp)

| Állapot     | Mit lát a hallgató                                                                                                                              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| kikapcsolva | a lejátszó forrásai között nincs YouTube Music; a fogaskerék-menü és a profil lejátszás-beállítása csak Automatikus és Spotify választást kínál |
| bekapcsolva | a fogaskerék-menüben és a profilban: ( ) Automatikus ( ) Spotify ( ) YouTube Music; a választás a mai módon                                     |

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

| Az album YouTube-adatai | Előfizetőnek                                 | Nem előfizetőnek    | „Videók” szakasz    |
| ----------------------- | -------------------------------------------- | ------------------- | ------------------- |
| lista és videók         | YouTube Music forrás, piros kártya-gomb      | nincs YouTube Music | mindenkinek látszik |
| csak lista              | YouTube Music forrás, piros kártya-gomb      | nincs YouTube Music | nincs               |
| csak videók             | nincs YouTube Music, nincs piros kártya-gomb | ugyanígy            | mindenkinek látszik |
| semmi                   | csak Spotify, ha van                         | ugyanígy            | nincs               |

A „Videók” szakasz az albumlapon ugyanaz, mint az [előadó lapján](#előadó-lap): bélyegkép-kártyák egy sorban, telefonon
vízszintesen görgetve. Mindig látszik, ha az albumnak van videója, előfizetéstől és listától függetlenül. A YouTube
Music-lista és a videók nem keverednek egy keretben.

## Videók szakasz

- **Belépés:** az előadó lapja, az albumlap és a zeneszám lapja, ha az adott előadónak, albumnak vagy számnak van
  videója (REQ-YT-013). Mindenkinek látszik.

| Lap            | Mit mutat                                   | Ha nincs videó |
| -------------- | ------------------------------------------- | -------------- |
| előadó lapja   | a zenekar összes videója (lásd lent)        | nincs szakasz  |
| albumlap       | az album videói (`youtubeVideoIds`)         | nincs szakasz  |
| zeneszám lapja | a szám nyilvános videója (`youtubeVideoId`) | nincs szakasz  |

Az előadó lapján a sorrend: az előadó saját videói, aztán az albumok a diszkográfia sorrendjében, albumonként előbb az
album videói, utána a számai videói a számok sorrendjében. Ami többször szerepel (ugyanaz a klip az albumon és a
számon), az egyszer látszik, az első helyén.

A szakasz mindhárom lapon ugyanaz, mint az [előadó lapján](#előadó-lap): bélyegkép-kártyák egy sorban, telefonon
vízszintesen görgetve. A kártyára kattintva a lap lejátszója játssza a videót ([zeneszám lejátszója](#zeneszám-lejátszója)).
A videó a lemez helyére lép: ami a Spotifyon szólt, megáll, és ha rádió szólt, az állomás véget ér, mert egy általa nem
indított videóról nem tud továbblépni. Külső lejátszó engedélye nélkül (például vendégként) a kártya a videót a
YouTube-on nyitja meg, új lapon.
