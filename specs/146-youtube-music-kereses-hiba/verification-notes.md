# Mérési jegyzet: #146

## Kvóta

| Dátum      | Mit                                                                                     | Egység |
| ---------- | --------------------------------------------------------------------------------------- | ------ |
| 2026-12-30 | Kutatás (research R1, A–F2)                                                             | ~500   |
| 2026-12-30 | Fixture (T002): csatornakeresés, keresés a Topic-csatornán (50), `videos.list` 26 id-re | 201    |

A fixture-mérés eredménye: 5 csatornatalálat, ebből kettő pontosan „Xentrix - Topic”; a csatornán belüli keresés 26
videót adott (nincs második oldal), ebből 10 az „Allied with the Enemy” album száma, a többi más albumoké (Shattered
Existence, Seven Words, For Whose Advantage?, Kin, Scourge, kislemezek). Mind a 26 beágyazható.
| 2026-12-30 | AC-3 mérés, 9 album: előtte 9 × 100, utána 7 × 201 + 301 + 302 | 2910 |
| 2026-12-30 | AC-3 mérés, 10. album (Alter Bridge): 100 + 201 | 301 |
| 2026-12-30 | A Vendetta-hiány oka: csatornakeresés, két csatorna keresése, `videos.list` | 301 |

## Találati arány

A dev katalógus 10 albuma, Spotify-azonosítóval, mind más előadótól, a bundle-ből választva (1 dokumentumolvasás, írás
nélkül). **Előtte**: a mai keresés (`search type=playlist`, 10 találat), talált = van `OLAK5uy_` lista. **Utána**: az új
kód lefordítva (`handleYoutubeLookup` a valódi klienssel, a saját számokkal; az író hibát dob, semmi nem íródik).

| Előadó – album                            | Előtte           | Utána                                                                  | Párosított szám | Egység |
| ----------------------------------------- | ---------------- | ---------------------------------------------------------------------- | --------------- | ------ |
| Megadeth – Countdown To Extinction (1992) | nincs (10 lista) | biztos találat                                                         | 11 / 11         | 301    |
| AC/DC – Powerage (1978)                   | nincs (10 lista) | biztos találat                                                         | 8 / 9           | 301    |
| Pariah – The Kindred (1988)               | nincs (10 lista) | biztos találat                                                         | 8 / 10          | 301    |
| Revocation – Netherheaven (2022)          | nincs (10 lista) | biztos találat                                                         | 9 / 9           | 301    |
| Testament – Para Bellum (2025)            | nincs (10 lista) | biztos találat                                                         | 10 / 10         | 301    |
| At The Gates – With the Pantheons Blind   | nincs (3 lista)  | jelölt: „With The Pantheons Blind - EP” (AT THE GATES - Topic, 6 szám) | — (jelölt)      | 301    |
| Vendetta – Brain Damage (1988)            | nincs (10 lista) | nincs (két Topic-csatorna olvasva)                                     | —               | 401    |
| Anthrax – Cursum Perficio (2026)          | nincs (10 lista) | biztos találat                                                         | 11 / 11         | 301    |
| Metal Church – Metal Church (1984)        | nincs (10 lista) | biztos találat (második oldallal)                                      | 8 / 9           | 402    |
| Alter Bridge – Pawns & Kings (2022)       | nincs (10 lista) | biztos találat                                                         | 10 / 10         | 301    |

Előtte 0 / 10, utána 8 / 10 biztos találat és 1 jelölt (SC-002: utána ≥ előtte).

- A jelölt helyes: a YouTube Music „ - EP” toldalékkal írja a címet, ezért nem biztos találat; a REQ-YT-002 szerint
  jelöltként jön.
- A Vendetta-hiány oka (külön mérés, 301 egység): a `q="Vendetta - Topic"` csatornakeresés öt csatornát ad, ebből négy
  „Vendetta - Topic” nevű, mind más-más előadóé. A kód az első kettőt olvassa (ADR-007, research R4): az elsőn egyetlen,
  más előadó („The Vendetta”) száma van, a második üres. A német thrash Vendetta csatornája hátrébb van. Ez a két
  csatornás korlát ára egy gyakori nevű előadónál; rossz albumot nem ad, csak nem találja meg.
- A pár nélkül maradt számok (AC/DC „Next To The Moon”, Pariah „La Guerra (instrumental)” és „Inhumane”, Metal Church
  „(My Favorite) Nightmare”) cím szerint nem egyeztek: rossz pár nem keletkezett, a szám kézzel párosítható marad.

## A ticket-komment vázlata (AC-1, AC-3)

Kiküldés csak a maintainer jóváhagyásával: `gh issue comment 146 --body-file <ez a szakasz>`.

> **Gyökérok (AC-1).** A YouTube Data API `search.list` hívása `type=playlist`-tel soha nem ad vissza YouTube
> Music-albumlistát (`OLAK5uy_…`). Mért válasz a Xentrix – Allied with the Enemy albumra (2026-12-30, dev kulcs):
>
> | Mit kérdeztünk                                                                | Mit kaptunk                                                                 |
> | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
> | `search type=playlist q="Xentrix Allied with the Enemy"`, 10, majd 50 találat | csak rajongói `PL…` listák, egy `OLAK5uy_` sem                              |
> | `search type=channel q="Xentrix - Topic"`                                     | két „Xentrix - Topic” csatorna                                              |
> | `playlists.list` a Topic-csatornára                                           | 13 üres, cím nélküli `PLQyl8…` lista, `OLAK5uy_` nincs                      |
> | `search type=video` a Topic-csatornán belül, `q="Allied with the Enemy"`      | az album mind a 10 száma, más albumok számaival keverve                     |
> | `videos.list` a talált videókra                                               | a leírás: `Provided to YouTube by …` / `<szám> · Xentrix` / `<album>` sorok |
>
> A gomb tehát nem a hasonlítás miatt mondta, hogy nincs ilyen album: a keresés nem is adott vissza listát. Az Odesli
> nyilvános API megszűnt (401), a MusicBrainz release-en nincs YouTube Music-link.
>
> **Javítás (ADR-007).** Az album az előadó Topic-csatornájának számaiból áll össze: csatornakeresés, keresés a
> csatornán belül az album címére, a videók leírásának album sora, cím szerinti párosítás. Egy keresés 201 egység,
> második csatornával vagy oldallal 301.
>
> **Találati arány (AC-3).** 10 album a dev katalógusból, mind más előadótól: előtte 0 / 10, utána 8 / 10 biztos
> találat és 1 jelölt (At The Gates – With the Pantheons Blind: a YouTube Music „ - EP” toldalékkal írja). A Vendetta –
> Brain Damage nem lett meg: négy „Vendetta - Topic” nevű csatorna van, mind más előadóé, és a kód az első kettőt
> olvassa; rossz albumot nem ad. A biztos találatoknál 4 szám maradt pár nélkül eltérő cím miatt, rossz pár nem
> keletkezett. A részletes tábla: `specs/146-youtube-music-kereses-hiba/verification-notes.md`.
