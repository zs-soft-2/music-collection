# Katalógus-letöltés architektúra

**Követelmények:** [REQ-CATALOG-*](../../felhasznaloi/katalogus-letoltes.md)
**Döntés:** [ADR-008](../adr/ADR-008-katalogus-soha-nem-egyben.md)

## Ami ma megvan

- **Hatókör:** a `CatalogScopeService` (`libs/api/src/lib/core/firebase/catalog-scope.service.ts`) dönti el.
    - Vendég: `{genres: [], guest: true}`, ez a kirakat.
    - Bejelentkezve: `{genres: <választott>, guest: !whole}`.
    - A műfaj nélküli gyűjtő is a kirakatot kapja. Hatókör nélkül (kulcs `''`) csak az az admin marad, aki nem követ
      műfajt.
- **Teljes-jelző:** a `useWholeCatalog` egyetlen hívója az `authorization.effects.ts`. A szerepkör nevéből dönt
  (`effective.roles.includes(RoleNames.ADMIN)`), és az értéket a `mc-catalog-whole` localStorage-kulcsban tárolja.
- **Letöltés:** a `FirestoreSyncService.scopeBundles` üres listát ad négy esetben:
    - a feature nem műfajhoz kötött;
    - admin, műfaj nélkül;
    - vendég, kiadott vendég-bundle nélkül;
    - ha akár egy választott műfajnak nincs bundle-je.

    Üres lista után a `refresh` a hatókör nélküli úton megy tovább: feature-bundle és változások, vagy `downloadAll`,
    azaz teljes `collectionGroup`-lekérdezés. Ugyanez történik, ha a `refreshFromScope` nem tudja betölteni a bundle-t.

- **Műfajhoz kötött feature-ök** (`GENRE_SCOPED_FEATURES`): artist, album, musician, track, membership, contribution.
  A release, a label, a document, a genre, a music-collection és a concert/venue mindenkinek teljes.
- **Lapok, amelyek a teljes gyorsítótárból olvasnak:**
    - az admin listák a `libs/domain/music/{artist,album,release,label,musician}/app/admin` alatt (a resolver
      `dispatchListEntitiesAction()`-t hív);
    - az admin vezérlőpult (`TrackStatsEffect`, `ArtistLineupEffect`);
    - a kapcsolatháló;
    - a release-kérések admin lapja (a teljes kiadás-lista);
    - a collection-szerkesztő választói.
- **Már meglévő, egyenkénti utak:**
    - `SyncedQuery.narrow`: egy szűk lekérdezés, amit a bundle-ök üresen hagytak, a szerverről jön;
    - `lookupModels$`: `array-contains` a `searchParameters` mezőn, `limit`-tel;
    - `listModelsByIds$` (`where uid in`).

    Kurzoros lapozás (`startAfter`) ma sehol nincs.

- **Jogosultság:** a `hasPerm(p)` a `security/users/{uid}/effective_permissions.permissions`-t nézi, és az `ADMIN`
  ott helyettesítő jog. A szerepkör (`role/{id}`) szerkezete: `{name, permissions[], description}`. Műfajhoz kötött
  jogosultság sehol nincs.

## Hatókörök

A hatókör-kulcs ezentúl mindig egy bundle-halmazt jelöl. A `''` kulcs (minden feature hatókör nélkül) megszűnik.

| Ki                  | Hatókör                                 | Honnan jön                              |
| ------------------- | --------------------------------------- | --------------------------------------- |
| vendég              | `@guest`                                | bejelentkezés hiánya                    |
| gyűjtő műfaj nélkül | `@guest` + műfaj-választó               | nincs műfaj a profilban                 |
| gyűjtő              | a profil műfajai (≤ 2)                  | `user/{uid}/setting/genre-scope`        |
| teljes admin        | a profil műfajai; műfaj nélkül `@guest` | mint a gyűjtőé                          |
| műfaj-admin         | a szerepkör műfajai ∪ a profil műfajai  | `effective_permissions.genres` + profil |

- A `CatalogScopeService.useWholeCatalog` és a `mc-catalog-whole` kulcs megszűnik.
- Új bemenet: `useRoleGenres(slugs)`. Az `authorization.effects.ts` hívja az `effective_permissions.genres` mezőből.
- A `GENRE_SCOPE_LIMIT` (2) csak a profilban választható műfajokra vonatkozik. A szerepkörből jövő műfajokra nem.

## Visszaesés helyett egyenkénti lekérés

- A `scopeBundles` egy hiányzó műfaj-bundle esetén nem ad üres listát. A meglévő műfajok részeit adja, és a hiányzó
  műfaj slugját visszajelzi.
- A `refresh` hatókörrel soha nem megy a `downloadAll` vagy a feature-bundle útra. Ha a bundle nem töltődik be:
    - a teljes listát kérő (nem szűk) lekérdezés a gyorsítótár tartalmát adja;
    - a szűk lekérdezés (`narrow`) a szerverről jön, ahogy ma a nem zárt kirakatnál (`refreshNarrow`).
- A vendég, ha nincs kiadott vendég-bundle, nem tölti le a teljes katalógust. A nyitólapja a collection-definíciókból
  és a szűk lekérdezésekből épül.
- A hatókör nélküli út (feature-bundle + `downloadChanges`) csak a nem műfajhoz kötött, kis feature-öknek marad:
  label, genre, music-collection, concert, venue.

## Adatmodell

- **`genreSlugs: string[]`** minden műfajhoz kötött dokumentumon:

    | Dokumentum   | Érték                                                 |
    | ------------ | ----------------------------------------------------- |
    | artist       | a saját `genre`-jének slugja                          |
    | album        | a saját `genre`-jének slugja, ha az nincs, az előadóé |
    | release      | az albumáé                                            |
    | track        | az albumáé                                            |
    | contribution | az albumáé                                            |
    | membership   | az előadóé                                            |
    | musician     | az összes zenekarának slugja, egyedi elemekkel        |

- **Karbantartás:**
    - egy `onDocumentWritten` trigger írja az artist, az album, a track, a release, a membership és a contribution
      dokumentumra;
    - egy album vagy előadó műfajváltása a gyerekein is végigmegy;
    - a zenészét a tagság és a közreműködés írása frissíti.
    - A meglévő adatot egy visszatöltő script (`tools/sync/backfill-genre-slugs.mjs`) tölti fel, a szokásos dry run →
      `--confirm` menettel.
    - **Bélyeg nélkül ír** (`writeServerOnlyFields`, a functionsben és a `tools/sync/catalog-sync.mjs`-ben is). Ez az
      egyetlen kivétel a `FirestoreSyncService` / bélyeg szabály alól: a mező csak a szabályoknak és a szerveroldali
      lapozott listáknak kell, a kliens gyorsítótára nem olvassa. Bélyeggel a visszatöltés a teljes katalógust
      újraküldené minden kliensnek, a trigger pedig minden műfajváltásnál a gyerekek egész fáját.
    - A trigger csak akkor számol, ha a dokumentum új, ha hiányzik róla a `genreSlugs`, vagy ha a bemenete (műfaj,
      szülő-hivatkozás) megváltozott. A saját írása így nem indít újabb kört.
- **A release a műfaj-bundle-be kerül:** `GENRE_SCOPED_FEATURES` += `release`. A `build-genre-bundles.mjs` és a
  `rebuildGenreBundle` a release-t az albuma szerint sorolja be.
- **Szerepkör:** `role/{id}.genres?: string[]` (slugok). Üres vagy hiányzó érték: minden műfaj.
- **Effektív jogok:** `security/users/{uid}/effective_permissions.genres: string[] | null`.
    - `null`: nincs műfajkorlát. Ez az eset, ha bármelyik szerepkör műfajkorlát nélkül ad katalógus-jogot.
    - Egyébként a műfajjal korlátozott szerepkörök műfajainak uniója.
    - Az `effective-permissions.ts` uniója kiegészül ezzel a mezővel.

## Lapozott admin listák

```
Admin lista (komponens)
   │
   ▼
<Entity>AdminListStore ──► <Entity>AdminListEffect ──► <Entity>AdminListRepository
   (oldal, keresés,            (lapozás, kurzor)          (Firestore: orderBy('name'),
    műfaj-szűrő)                                           where searchParameters array-contains,
                                                           where genreSlugs array-contains,
                                                           startAfter(kurzor), limit(50))
```

- A lista nem a szinkronizált gyorsítótárat olvassa, hanem egy külön, nem szinkronizált lekérdezést (`getDocs`).
- **Indexek:** összetett index kell
    - a `genreSlugs` (array-contains) + `name` (asc) párra;
    - a `searchParameters` (array-contains) + `name` párra.

    Az album és a release beágyazott kollekció, ezért az indexük `COLLECTION_GROUP`; az artist, a musician és a label
    gyökér-kollekció, azoké `COLLECTION`.

    A kettő együtt nem használható, mert egy lekérdezésben csak egy `array-contains` lehet. Kereséskor a műfaj-szűrő a
    kliens oldalon szűr, az oldal méretén belül.

- **Érintett feature-ök:** artist, album, release, label, musician. A label műfaj nélküli, ott nincs műfaj-szűrő.
- **Szerkesztés után:** a lista az aktuális oldalt újratölti, nem a teljes listát.

## Többi lap, amely a teljes listára épült

- **Admin vezérlőpult:** `getCountFromServer` és aggregációs lekérdezések (a meglévő `EntityQuantity` mintájára). A
  `TrackStatsEffect` és az `ArtistLineupEffect` teljes `list$()`-je megszűnik.
- **Kapcsolatháló:** a hatókör előadóiból és tagságaiból épül. Egy másik műfajú előadóhoz vezető élnél az előadó
  `listModelsByIds$`-szel jön.
- **Release-kérések:** a kért release- és album-azonosítókat `listModelsByIds$`-szel tölti (10-es csomagokban).
- **Collection-szerkesztő:** az előadó- és a zenész-választó `lookupModels$`-szel keres.
- **Entitás-űrlapok választói** (`artist-form.service.ts`, `album-form.service.ts`, `release-form.service.ts`):
  `lookupModels$`-szel keresnek, nem a `selectEntities`-ből.

## Jogosultság

- **Katalógus-írás:** `hasPerm(p) && inGenre(doc)`. Az `inGenre` igaz, ha:
    - `effective_permissions.genres == null` (nincs korlát), vagy
    - a dokumentum `genreSlugs`-a és az effektív `genres` metszete nem üres.
- **Új dokumentumnál** a kliens tölti ki a `genreSlugs`-ot, és a szabály a kért értéket ellenőrzi. A trigger utána
  felülírja a számítottal; ha ez kivinné a dokumentumot a szerkesztő műfajából, a trigger naplóz.
- **Kiadó, felhasználó, szerepkör és collection-definíció:** csak a műfajkorlát nélküli jog írhatja (REQ-CATALOG-019,
  REQ-CATALOG-020). A zenészt az a műfaj-admin is írhatja, akinek közös műfaja van vele.
- **Route guard:** az admin katalógus-lapjai permissionre őriznek (`viewArtistListPage` stb.), nem a szerepkör nevére
  (`only: [RoleNames.ADMIN]` helyett). A felhasználó-, a szerepkör- és a kiadó-lapok a korlát nélküli jogot kérik.
- **Callable-ök:** a `rebuildCatalogBundle` és a release-kérés elbírálása a műfaj-admintól a saját műfaját fogadja el
  (REQ-CATALOG-020).

## Szabályok

```
function effectiveGenres() {
  return get(/databases/$(database)/documents/security/users/$(request.auth.uid)/effective_permissions)
    .data.get('genres', null);
}
function inGenre(slugs) {
  return effectiveGenres() == null || slugs.hasAny(effectiveGenres());
}
```

- A `hasPerm` ugyanezt a dokumentumot olvassa, így egy kérésen belül nincs extra olvasás.
- **Update-nél** a régi és az új `genreSlugs` is a műfajban kell legyen, hogy a műfaj-admin ne vihessen ki egy
  entitást a saját műfajából, és ne hozhasson be egy másikat.
- A `permission-catalog.spec.ts` a `genres` mezőt is ellenőrzi a szerepkör-szerkesztőben.

## Deploy-igény

- **Sorrend:**
    1. functions (trigger, effective-permissions);
    2. indexek;
    3. a visszatöltő script lefut;
    4. rules;
    5. hosting;
    6. a műfaj-bundle-ök újraépítése, mert a release bekerül.
- A rules a `genreSlugs`-ra támaszkodik. Visszatöltés nélkül a műfaj-admin semmit nem tudna írni; a teljes adminra ez
  nem vonatkozik, mert ott `genres == null`.
