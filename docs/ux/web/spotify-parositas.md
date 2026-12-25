# Web: Spotify-párosítás

**Követelmények:** [REQ-SPOT-*](../../felhasznaloi/spotify-parositas.md)

A vázlatok kézzel készültek; a megvalósítás után valódi felvételre cseréljük őket.

## Album űrlap

- **Belépés:** admin → album szerkesztése. A gomb a Spotify-link mező mellett áll .

```
Spotify-link
┌────────────────────────────────────────┐ [ ⟳ Keresés a Spotifyon ]
│                                        │
└────────────────────────────────────────┘
Opcionális. Illeszd be az album linkjét a Spotify-ból…
```

| Állapot | Mit lát az admin |
|---|---|
| üres mező | a gomb aktív |
| keresés | a gomb töltésjelzővel |
| egyértelmű találat | a mező kitöltődik az azonosítóval, mellette a Spotify-link, hogy rá lehessen nézni; mentésig nincs írás |
| közelítő találat | jelöltek listája linkkel, választás után kerül a mezőbe (REQ-SPOT-006) |
| nincs találat | „A Spotify-on nem találtam ilyen albumot.” |
| hiba | rövid hibaüzenet, a gomb újra használható |
| a mező már kitöltött | a gomb nem cserél, legfeljebb a másik találatot ajánlja fel (REQ-SPOT-003) |

## Számok összevetése

- **Belépés:** az album űrlapján a keresés után, ha az albumhoz vannak számok.

```
┌ Spotify-számok párosítása ────────────────────────────┐
│ ☑ 1  Holy Wars…           → Holy Wars… The Punishment │
│ ☑ 2  Hangar 18            → Hangar 18                 │
│ ☐ 3  Take No Prisoners    → nincs egyértelmű pár      │
│                                [Mégse] [Párosítás (2)] │
└────────────────────────────────────────────────────────┘
```

A kitöltött azonosítójú szám szürke, és nem jelölhető (REQ-SPOT-005).

## Folyamat

```mermaid
flowchart LR
  A[Gomb] --> B[Callable: keresés]
  B --> C{Találat}
  C -->|egyértelmű| D[Mező kitöltve]
  C -->|közelítő| E[Jelöltek listája]
  C -->|nincs| F[Üzenet]
  E --> D
  D --> G[Mentés: az admin dolga]
```
