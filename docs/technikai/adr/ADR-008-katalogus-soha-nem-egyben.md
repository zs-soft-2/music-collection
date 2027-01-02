# ADR-008: A katalógus soha nem jön le egyben; műfajhoz kötött szerepkörök

**Állapot:** elfogadott (2027-01-02), #155.

## Kontextus

A kliens a katalógust a helyi Firestore-gyorsítótárba tölti (`FirestoreSyncService`). A hatókör (kirakat vagy
műfajok) szűkíti a letöltést, de három úton ma is a teljes katalógus jön le:

- az admin, aki nem követ műfajt: az admin listák a gyorsítótárból olvasnak, ezért neki minden kell;
- a hiányzó vagy el nem érhető bundle: a kliens csendben a teljes letöltésre esik vissza;
- a nem műfajhoz kötött kiadás (release): mindenkinek teljes.

A katalógus nő. Egy teljes letöltés percekig tart, és minden dokumentum egy olvasás. A jogosultság ma lapos: aki
szerkesztheti a katalógust, az minden műfajban szerkesztheti, és ezért is kap mindent.

## Döntés

1. **Nincs hatókör nélküli letöltés a műfajhoz kötött feature-ökre.**
    - Mindenki a kirakatot vagy műfaj-bundle-öket tölt le.
    - A `mc-catalog-whole` jelző és a `useWholeCatalog` megszűnik.
    - Egy hiányzó bundle helyett a kliens egyenként, a szerverről kéri, amit egy lap név vagy azonosító szerint kér.
2. **Az admin listák a szerverről, kurzorral lapoznak** (`orderBy('name')`, `startAfter`, `limit(50)`), nem a
   gyorsítótárból.
3. **A release a műfaj-bundle-be kerül**, az albuma műfaja szerint. A kis, műfajon átívelő entitások (label,
   music-collection, taxonómia, koncert) teljesek maradnak.
4. **Műfajhoz kötött szerepkör.**
    - A `role/{id}` kap egy `genres` listát.
    - Az effektív jogok dokumentuma kap egy `genres` mezőt (`null` = nincs korlát).
    - A szabály a katalógus-írásnál a dokumentum műfaját is nézi.
5. **Denormalizált `genreSlugs` tömb** minden műfajhoz kötött dokumentumon, triggerrel karbantartva. A szabály így
   egy mezőt néz, és nem olvassa a szülőt.

## Következmények

- **Az admin munkája a szervertől függ:** a listák lapoznak, a keresés a név elejére megy (`searchParameters`).
  Offline admin-szerkesztés nincs, de eddig sem volt értelmes.
- **Letöltési idő:** az első betöltés ideje a műfajok méretével nő, nem a katalóguséval.
- **Adat és indexek:** új mező hat kollekción és a zenészen, visszatöltő scripttel. Két új összetett index kell
  feature-önként.
- **Deploy:** a szabály a `genreSlugs`-ra épül, ezért a deploy sorrendje kötött: functions → indexek → visszatöltés →
  rules → hosting.
- **Kirakat:** egy műfaj-bundle vagy a vendég-bundle kiadásának elmaradása ezentúl nem lassú, hanem hiányos lapot ad.
  A bundle admin lap ezért figyelmeztet.
- **Régi kliens:** amíg a kliens régi, a release továbbra is teljesen jön le neki; az új kliens a műfaj-bundle-ből
  kapja.

## Alternatívák

- **Az admin műfajonként, gombbal tölti le a többit:** nem kell lapozott lista, de a gyorsítótár idővel ugyanúgy teljes
  lesz, és a probléma csak később jön elő.
- **Műfajos permission-nevek** (`updateAlbumEntity:rock`): nem kell új mező, de a permission-katalógus műfajonként
  sokszorozódik, és a szerepkör-rács használhatatlan lesz.
- **`get()` a szülőre a szabályban:** nincs denormalizálás, de minden írás egy-két extra olvasás, és a zenésznél (több
  zenekar) nem működik.
- **Külső kereső** (Algolia, Typesense) az admin listákhoz: teljes szöveges keresés, de új szolgáltatás és költség.
  Akkor érdemes, ha a név eleji keresés kevés lesz.
