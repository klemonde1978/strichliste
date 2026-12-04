# Strichliste PWA – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine installierbare, offline-fähige Web-App, mit der man Getränke in einer Sekunde erfasst und übers Jahr auswertet.

**Architecture:** Statische Seite ohne Build-Schritt: `index.html` lädt native ES-Module. Reine Logik (Rechnen, Statistik) liegt in eigenen Modulen ohne DOM und wird mit `node --test` getestet. Die Daten liegen in IndexedDB hinter einem kleinen Store-Modul, die Oberfläche ist ein Hash-Router mit einer Render-Funktion pro Screen. Ein Service Worker cacht alle Dateien für den Offline-Betrieb.

**Tech Stack:** Vanilla JS (ES2022-Module), HTML/CSS, IndexedDB, Service Worker, Web App Manifest. Tests: `node:test` (Node ≥ 20), `fake-indexeddb` (nur dev), Playwright (vorinstalliert) für End-to-End-Tests.

**Spec:** `docs/superpowers/specs/2026-12-04-strichliste-design.md`

## Global Constraints

- Keine Laufzeit-Abhängigkeiten, kein Framework, kein Bundler. Devdependency nur `fake-indexeddb`.
- Alle Texte auf Deutsch, Zahlen mit `toLocaleString('de-DE')` (Komma als Dezimaltrenner).
- Gramm = `ml * abv / 100 * 0.789`.
- Trinktag-Grenze Standard `5` (Stunde, Ortszeit), einstellbar 0–8.
- Heatmap-Stufen: 0→0, 1→1, 2→2, 3–4→3, ≥5→4.
- Farben und Schriften exakt wie in der Spec, Abschnitt „Look“. Schriften selbst gehostet unter `fonts/`, nicht von Google geladen (offline).
- Touch-Ziele ≥ 44 px; echte `<button>`/`<a>`/`<input>` mit `<label>`; Text-Kontrast ≥ 4.5:1.
- Kein Limit, kein Ziel, keine Bewertung irgendwo in der Oberfläche.
- Daten verlassen das Gerät nie, außer über den Export, den der Nutzer selbst auslöst.
- Läuft auf Android/Chrome und iOS/Safari (ab iOS 16.4). Keine Web-APIs ohne Safari-Unterstützung ohne Ausweichlösung. `<dialog>`, IndexedDB, Service Worker, `datetime-local` sind in beiden vorhanden.
- iOS-Pflichten: `viewport-fit=cover` + `env(safe-area-inset-*)`-Abstände oben und unten, `apple-touch-icon` 180×180, `<meta name="apple-mobile-web-app-capable" content="yes">`, `apple-mobile-web-app-title` „Strichliste“, Eingabefelder mit `font-size` ≥ 16 px (sonst zoomt Safari).

## Review Focus

1. **Nacht über den Jahreswechsel:** Ein Eintrag am 1. Jan um 01:30 muss im Vorjahr und am 31. Dez zählen, nicht im neuen Jahr. → Test in Task 1 (`drinkDay`) und Task 2 (`yearStats`).
2. **Zeitumstellung:** Einträge in der Nacht der Sommer-/Winterzeit-Umstellung (29.3./25.10.2026) landen am richtigen Trinktag, und es gibt keinen doppelten oder fehlenden Tag in der Heatmap. → Test in Task 1 und Task 2.
3. **Leeres Jahr / kein Vorjahr:** keine Division durch 0. „Veränderung zum Vorjahr“ zeigt `—`, Ø pro Woche `0`. → Test in Task 2.
4. **Komma-Eingabe:** Ein eigenes Getränk mit „4,9“ % und „0,33“ l wird als 4.9 / 330 ml gespeichert, ungültige Eingaben werden mit Meldung abgelehnt. → Test in Task 1 (`parseDecimal`) und Task 6 (E2E).
5. **Import doppelt ausgeführt:** Das gleiche Backup zweimal importieren darf keine doppelten Einträge erzeugen. Kaputte Dateien ändern nichts. → Test in Task 3.

---

## Dateistruktur

```
strichliste/
  index.html               App-Shell, Bottom-Navigation, <main id="app">
  manifest.webmanifest
  sw.js                    Service Worker (Cache-first)
  styles.css               Farben als CSS-Variablen, Komponenten
  fonts/                   Inter + Space Grotesk (woff2)
  icons/                   icon-192.png, icon-512.png, maskable-512.png
  src/
    drinks.js              Vorgaben, Rechnen, Trinktag, Zahlformat (rein)
    stats.js               Tages-/Wochen-/Jahresauswertung (rein)
    store.js               IndexedDB: Einträge, Getränke, Einstellungen, Backup
    app.js                 Start, Router, Snackbar, Service-Worker-Registrierung
    ui/today.js            Screen „Heute“
    ui/picker.js           Sheet „Anderes Getränk“ + „Eigenes Getränk“
    ui/history.js          Screen „Verlauf“ + Eintrag bearbeiten
    ui/year.js             Screen „Jahr“
    ui/settings.js         Getränke verwalten, Trinktag-Grenze, Backup
  tests/
    drinks.test.js
    stats.test.js
    store.test.js
    e2e/app.e2e.mjs        Playwright-Skript gegen lokalen Server
  package.json             scripts: test, e2e, serve
```

Datenmodell (in `store.js`, von allen genutzt):

```js
// Drink:   { id: string, name: string, ml: number, abv: number, order: number, hidden: boolean, builtin: boolean }
// Entry:   { id: string, ts: number /* ms epoch */, drinkId: string, name: string, ml: number, abv: number }
// Settings:{ dayStartHour: number /* 0–8, default 5 */ }
```

---

### Task 1: Projektgerüst + Rechenkern

**Files:**
- Create: `package.json`, `.gitignore`, `src/drinks.js`, `tests/drinks.test.js`

**Interfaces:**
- Produces:
  - `DEFAULT_DRINKS: Drink[]` (8 Vorgaben aus der Spec, `builtin: true`, `order` 0–7)
  - `gramsOf({ml, abv}): number`
  - `drinkDay(ts: number, dayStartHour = 5): string` → `'YYYY-MM-DD'` (Ortszeit)
  - `formatLiters(ml): string` → `'1,3'`; `formatVolume(ml): string` → `'0,5 l'` bzw. `'2 cl'` unter 100 ml
  - `parseDecimal(text: string): number | null` (akzeptiert `,` und `.`, sonst `null`)
  - `newId(): string` (`crypto.randomUUID()`)

- [ ] **Step 1:** `git init`, `package.json` mit `"type":"module"`, Scripts `"test": "TZ=Europe/Berlin node --test tests/*.test.js"`, `"serve": "npx --yes http-server -c-1 -p 8080 ."`, `"e2e": "node tests/e2e/app.e2e.mjs"`. Devdependency `fake-indexeddb`. Prüfen: `npm install` läuft durch.
- [ ] **Step 2: Failing Tests in `tests/drinks.test.js`** (die Zeitzone kommt aus dem `test`-Script, alle Daten in Ortszeit Berlin):
  - `gramsOf({ml:500, abv:5})` ≈ `19.725` (auf 3 Stellen)
  - `gramsOf({ml:500, abv:0}) === 0`
  - `drinkDay(new Date(2027,0,1,1,30).getTime()) === '2026-12-31'`
  - `drinkDay(new Date(2026,11,3,5,0).getTime()) === '2026-12-03'`
  - `drinkDay(new Date(2026,11,3,4,59).getTime()) === '2026-12-02'`
  - Zeitumstellung: `drinkDay(new Date(2026,2,29,3,30).getTime()) === '2026-03-28'`, `drinkDay(new Date(2026,9,25,2,30).getTime()) === '2026-10-24'`
  - `drinkDay(new Date(2026,11,3,1,0).getTime(), 0) === '2026-12-03'`
  - `formatLiters(1300) === '1,3'`, `formatVolume(500) === '0,5 l'`, `formatVolume(20) === '2 cl'`
  - `parseDecimal('4,9') === 4.9`, `parseDecimal('0.33') === 0.33`, `parseDecimal('abc') === null`, `parseDecimal('') === null`
  - `DEFAULT_DRINKS.length === 8`, erstes Element `id 'bier05'`, `ml 500`, `abv 5`
- [ ] **Step 3:** `npm test` → FAIL (Modul fehlt).
- [ ] **Step 4:** `src/drinks.js` implementieren. `drinkDay`: Datum aus `ts` bilden, `setHours(getHours() - dayStartHour)` mit lokalem `Date` (nicht mit `ts - h*3600000`, wegen Zeitumstellung), dann lokales Jahr/Monat/Tag formatieren.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: Rechenkern für Getränke und Trinktag`.

---

### Task 2: Statistik

**Files:**
- Create: `src/stats.js`, `tests/stats.test.js`

**Interfaces:**
- Consumes: `gramsOf`, `drinkDay` aus Task 1
- Produces:
  - `dayLevel(count: number): 0|1|2|3|4`
  - `daySummary(entries, day: 'YYYY-MM-DD', dayStartHour): {count, ml, grams, entries: Entry[] /* neueste zuerst */}`
  - `weekSummary(entries, anyDay: 'YYYY-MM-DD', dayStartHour, today: 'YYYY-MM-DD'): {days: [{day, weekday:'Mo'..'So', count: number|null /* null = Zukunft */}], total, dryDays}`
  - `yearStats(entries, year: number, dayStartHour, today: 'YYYY-MM-DD'): YearStats` mit
    `{count, ml, grams, drinkingDays, dryDays, longestDryStreak, avgPerWeek, strongestWeekday: 'Mo'..'So'|null, perMonth: number[12], perWeekday: number[7] /* Mo zuerst */, byDrink: [{name, count}] /* absteigend */, calendar: [{month:0..11, days:[{day, count, level, future:boolean}]}], changeVsPrevYear: number|null /* Prozent, null wenn Vorjahr 0 */}`

- [ ] **Step 1: Failing Tests** mit einer kleinen Fixture (in der Datei gebaut über `new Date(...)`):
  - `dayLevel`: 0→0, 1→1, 2→2, 3→3, 4→3, 5→4, 9→4
  - Eintrag 01.01.2027 01:30 zählt in `yearStats(…, 2026, 5, '2027-01-05').count` und nicht in `yearStats(…, 2027, …)`
  - Laufendes Jahr: `today='2026-12-03'`, 2 Trinktage → `drinkingDays 2`, `dryDays 335` (337 − 2)
  - Vergangenes Jahr 2025 ohne Einträge → `count 0`, `dryDays 365`, `avgPerWeek 0`, `strongestWeekday null`
  - Schaltjahr: `yearStats([], 2028, 5, '2029-01-01').dryDays === 366`
  - `changeVsPrevYear`: Vorjahr 10, dieses Jahr 12 → `20`; Vorjahr 0 → `null`
  - `longestDryStreak`: Einträge am 2026-01-01 und 2026-01-20, today 2026-01-25 → `18` (5 Tage bis heute sind kürzer)
  - `perMonth` summiert sich auf `count`; `perWeekday[4]` (Fr) zählt einen Eintrag vom Freitag, 04.12.2026, 23:00
  - Kalender: 12 Monate, Februar 2026 hat 28 Tage, Tage nach `today` haben `future: true`
  - Zeitumstellung: Einträge am 28.03. 22:00 und 29.03. 03:30 → beide am Tag `2026-03-28`, Kalender März hat genau 31 Tage
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `src/stats.js` implementieren. Die Einträge einmal nach `drinkDay` in eine `Map<day, Entry[]>` gruppieren, alle Zahlen daraus ableiten. `avgPerWeek = count / (gezählte Tage / 7)`, auf 1 Stelle gerundet. Tage über lokale `Date`-Objekte iterieren (nicht in Millisekunden-Schritten).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: Tages-, Wochen- und Jahresstatistik`.

---

### Task 3: Speicher (IndexedDB) + Backup

**Files:**
- Create: `src/store.js`, `tests/store.test.js`

**Interfaces:**
- Consumes: `DEFAULT_DRINKS`, `newId` aus Task 1
- Produces (alle `async`):
  - `openStore(name = 'strichliste'): Store`, legt beim ersten Start die Vorgaben an und setzt `dayStartHour: 5`
  - `store.addEntry(drink: Drink, ts = Date.now()): Entry` (kopiert `name`, `ml`, `abv`)
  - `store.updateEntry(entry: Entry): void`, `store.deleteEntry(id): void`, `store.restoreEntry(entry): void` (für „Rückgängig“)
  - `store.listEntries(fromTs?: number, toTs?: number): Entry[]` (aufsteigend nach `ts`, Index auf `ts`)
  - `store.listDrinks({includeHidden = false} = {}): Drink[]` (nach `order`), `store.saveDrink(drink): void`
  - `store.getSettings(): Settings`, `store.saveSettings(s): void`
  - `store.exportJSON(): string` → `{app:'strichliste', version:1, exportedAt, drinks, entries, settings}`
  - `store.importJSON(text): {added: number, skipped: number}`, führt per `id` zusammen und wirft bei ungültigem Format einen `Error` mit deutscher Meldung, ohne etwas zu ändern
  - `store.exportCSV(): string`, Kopfzeile `Datum;Uhrzeit;Trinktag;Getränk;ml;Vol-%;Gramm`, Semikolon, Dezimalkomma

- [ ] **Step 1: Failing Tests** mit `import 'fake-indexeddb/auto'`, je Test ein eigener DB-Name:
  - Erststart: `listDrinks()` hat 8 Einträge, `getSettings().dayStartHour === 5`
  - `addEntry(bier05)` → Eintrag hat `name 'Bier'`, `ml 500`, `abv 5`. Danach `saveDrink({...bier05, abv: 6})` → der alte Eintrag hat weiter `abv 5`
  - `deleteEntry` + `restoreEntry` → Eintrag wieder da, gleiche `id`
  - `listEntries(from, to)` liefert nur Einträge im Bereich, aufsteigend
  - Versteckte Getränke fehlen in `listDrinks()` und sind mit `includeHidden: true` dabei
  - Export → Import in eine leere DB → gleiche Einträge. Zweiter Import derselben Datei → `{added: 0, skipped: n}`, keine Duplikate
  - `importJSON('{kaputt')` und `importJSON('{"app":"anders"}')` werfen einen Fehler, die Anzahl der Einträge bleibt gleich
  - CSV: Kopfzeile wie oben; Zeile für Bier 0,5 l enthält `;500;5;19,7`
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `src/store.js` implementieren. Object Stores `entries` (keyPath `id`, Index `ts`), `drinks` (keyPath `id`), `settings` (key `'settings'`). Kleine Promise-Hilfsfunktion für Requests. Import in einer Transaktion: erst komplett validieren, dann schreiben.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: IndexedDB-Speicher mit Backup und CSV`.

---

### Task 4: App-Shell + Screen „Heute“

**Files:**
- Create: `index.html`, `styles.css`, `fonts/*`, `src/app.js`, `src/ui/today.js`, `tests/e2e/app.e2e.mjs`

**Interfaces:**
- Consumes: Store (Task 3), `daySummary` (Task 2), `drinkDay`, `formatLiters`, `formatVolume`, `gramsOf` (Task 1)
- Produces:
  - Router in `app.js`: Hash-Routen `#/heute` (Standard), `#/verlauf`, `#/jahr`, `#/getraenke`, `#/auswahl`. Jede Screen-Datei exportiert `render(root: HTMLElement, ctx: AppCtx): void | Promise<void>`
  - `AppCtx = { store, settings, today: () => 'YYYY-MM-DD', navigate(hash), showSnack(text, undoFn?) , refresh() }`
  - `data-testid`s für E2E: `add-bier05`, `add-bier03`, `open-picker`, `today-count`, `today-list`, `snack`, `snack-undo`, `nav-heute|verlauf|jahr|getraenke`

- [ ] **Step 1: Failing E2E-Test** `tests/e2e/app.e2e.mjs`: Startet `http-server` auf Port 8080 als Kindprozess, öffnet mit Playwright (Chromium, Viewport 390×844, `timezoneId: 'Europe/Berlin'`) `http://localhost:8080/#/heute` und prüft:
  - `today-count` zeigt `0`
  - Klick `add-bier05` → `today-count` = `1`, `snack` enthält „Bier 0,5 l eingetragen“
  - Klick `add-bier03` → `2`, Text „0,8 l“ sichtbar
  - Klick `snack-undo` → `1`
  - Seite neu laden → weiterhin `1` (gespeichert)
  - Keine Konsolenfehler

  Bei Fehler mit Exit-Code 1 beenden.
- [ ] **Step 2:** `npm run e2e` → FAIL.
- [ ] **Step 3:** Umsetzen nach dem Mockup-Screen „Heute“:
  - Kopf mit Datum
  - Karte mit großer Zahl, „Getränk/Getränke“, Liter, Gramm und Strichen (0,3 l kürzer, nach jedem 5. Strich eine Lücke)
  - Gelber Knopf 150 px hoch, darunter zwei Knöpfe, dann die Liste von heute
  - Bottom-Navigation
  - Schriften (Inter, Space Grotesk; woff2 von der Google-Fonts-CSS-API laden und unter `fonts/` ablegen; OFL-Lizenz mit ablegen)
  - Die Snackbar verschwindet nach 5 s.
- [ ] **Step 4:** `npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: App-Shell und Screen Heute`.

---

### Task 5: „Anderes Getränk“ + eigenes Getränk + Nachtragen

**Files:**
- Create: `src/ui/picker.js`
- Modify: `tests/e2e/app.e2e.mjs` (neue Prüfungen anhängen)

**Interfaces:**
- Consumes: Store, `ctx` (Task 4), `parseDecimal`, `formatVolume`, `gramsOf`
- Produces: `openPicker(ctx, {presetTs?: number}): void`. Das Sheet über dem aktuellen Screen nutzt `<dialog>` mit `showModal()`. testids: `picker`, `pick-<drinkId>`, `when-now`, `when-yesterday`, `when-custom`, `when-input` (datetime-local), `picker-submit`, `new-drink`, `new-drink-name`, `new-drink-ml`, `new-drink-abv`, `new-drink-save`, `form-error`

- [ ] **Step 1: Failing E2E-Prüfungen:**
  - `open-picker` → `pick-wein` → `picker-submit` → heute 1 Eintrag „Wein 0,2 l“
  - `when-yesterday` → der Eintrag erscheint nicht unter heute (Kontrolle später im Verlauf, Task 6)
  - Eigenes Getränk „Helles“, ml „0,33 l“ als Eingabe `0,33` mit Einheit Liter, Vol-% `4,9` → erscheint in der Auswahl, Eintrag hat 330 ml
  - Vol-% `abc` → `form-error` sichtbar, nichts gespeichert
  - Escape bzw. Schließen-Knopf schließt ohne Eintrag
- [ ] **Step 2:** `npm run e2e` → FAIL.
- [ ] **Step 3:** Umsetzen nach Mockup „Anderes Getränk“: Raster mit 2 Spalten (Name; Menge · % · g), Zeit-Chips, schwarzer Knopf „<Name> <Menge> eintragen“. „Gestern Abend“ = Vortag des aktuellen Trinktags, 21:00. Mengen-Feld im Formular für eigene Getränke mit Auswahl l/cl/ml. Erlaubte Werte: ml 1–5000, Vol-% 0–100.
- [ ] **Step 4:** `npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: Getränkeauswahl, eigene Getränke, Nachtragen`.

---

### Task 6: Verlauf + Eintrag bearbeiten

**Files:**
- Create: `src/ui/history.js`
- Modify: `tests/e2e/app.e2e.mjs`

**Interfaces:**
- Consumes: `weekSummary`, `daySummary`, `dayLevel` (Task 2), Store, `openPicker` (Task 5)
- Produces: testids `week-day-<YYYY-MM-DD>`, `history-entry-<id>`, `entry-edit-time`, `entry-edit-drink`, `entry-save`, `entry-delete`, `history-add`, `week-prev`, `week-next`

- [ ] **Step 1: Failing E2E-Prüfungen:**
  - Der „Gestern Abend“-Eintrag aus Task 5 steht unter dem gestrigen Tag
  - Ein Tag ohne Eintrag zeigt „Kein Getränk – alkoholfreier Tag“
  - Eintrag antippen → Uhrzeit ändern → speichern → Liste aktualisiert
  - Löschen → Snackbar mit „Rückgängig“ → stellt ihn wieder her
  - `week-prev` zeigt die Vorwoche, `week-next` geht nicht über die aktuelle Woche hinaus
- [ ] **Step 2:** `npm run e2e` → FAIL.
- [ ] **Step 3:** Umsetzen nach Mockup „Verlauf“:
  - Wochenleiste mit Kreisen in Heatmap-Farbe (Stufe 4: weißer Text), heute mit Ring, Zukunft nur als Umriss
  - Kopfzeile „Diese Woche: X Getränke · Y Tage ohne“
  - Liste der letzten 14 Trinktage, „Mehr laden“ für weitere 14
  - Bearbeiten in einem `<dialog>`
  - FAB „Nachtragen“ öffnet den Picker mit „Zeit wählen“
- [ ] **Step 4:** `npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: Verlauf mit Bearbeiten und Löschen`.

---

### Task 7: Jahresauswertung

**Files:**
- Create: `src/ui/year.js`
- Modify: `tests/e2e/app.e2e.mjs`

**Interfaces:**
- Consumes: `yearStats` (Task 2), Store
- Produces: testids `year-title`, `year-prev`, `year-next`, `year-count`, `year-change`, `kpi-liters`, `kpi-grams`, `kpi-drinking-days`, `kpi-dry-days`, `kpi-longest-pause`, `kpi-strongest-weekday`, `year-calendar`, `year-months`, `year-weekdays`, `year-by-drink`

- [ ] **Step 1: Failing E2E-Prüfungen** (Testdaten vorher über `page.evaluate` direkt per Store-Import einspielen: 3 Einträge 2026, 2 Einträge 2025):
  - `year-title` „Jahr 2026“, `year-count` „3“, `year-change` „+50 %“
  - `year-prev` → „Jahr 2025“, `year-count` „2“, `year-change` „—“
  - `year-next` ist im aktuellen Jahr deaktiviert
  - `year-calendar` hat 12 Zeilen
  - Leeres Jahr 2024: alle Kacheln zeigen 0 bzw. „—“, kein `NaN` auf der Seite (`page.content()` enthält nicht `NaN`)
- [ ] **Step 2:** `npm run e2e` → FAIL.
- [ ] **Step 3:** Umsetzen nach Mockup „Jahr“:
  - Schwarze Kopfkarte, 6 Kacheln
  - Kalender: 12 Zeilen × 31 Zellen à 8 px, ungültige Tage transparent, Zukunft als Umriss, Legende
  - Monatsbalken mit Zahlen darüber, Wochentagsbalken, gestapelter Balken nach Getränk
  - Gramm ab 1000 als „x,y kg“
  - Jede Zelle und jeder Balken mit `title` und `aria-label` (z. B. „3. Dez: 3 Getränke“)
- [ ] **Step 4:** `npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: Jahresauswertung`.

---

### Task 8: Getränke verwalten, Einstellungen, Backup

**Files:**
- Create: `src/ui/settings.js`
- Modify: `tests/e2e/app.e2e.mjs`

**Interfaces:**
- Consumes: Store (`listDrinks({includeHidden:true})`, `saveDrink`, `getSettings`, `saveSettings`, `exportJSON`, `importJSON`, `exportCSV`)
- Produces: testids `drink-row-<id>`, `drink-hide-<id>`, `drink-up-<id>`, `drink-down-<id>`, `daystart-select`, `backup-export`, `backup-import` (file input), `csv-export`, `import-result`

- [ ] **Step 1: Failing E2E-Prüfungen:**
  - „Sekt“ ausblenden → fehlt im Picker, Einträge mit Sekt bleiben im Verlauf
  - Sortierung ändern → Reihenfolge im Picker folgt
  - Trinktag-Grenze auf 0 → Eintrag von 01:00 zählt zum selben Kalendertag
  - `backup-export` löst einen Download `strichliste-backup-YYYY-MM-DD.json` aus (Playwright `waitForEvent('download')`)
  - Dieselbe Datei importieren → `import-result` „0 neu, N schon vorhanden“
  - CSV-Download `strichliste-YYYY.csv`
- [ ] **Step 2:** `npm run e2e` → FAIL.
- [ ] **Step 3a (iOS):** Für Export zuerst `navigator.canShare({files:[file]})` prüfen und dann `navigator.share` nutzen (iPhone: „In Dateien sichern“). Sonst Download über `<a download>`. Import über `<input type="file" accept=".json,application/json">`.
- [ ] **Step 3:** Umsetzen: Liste der Getränke mit Bearbeiten (gleiches Formular wie in Task 5), Ausblenden und Hoch/Runter. Vorgaben können nicht gelöscht, nur ausgeblendet werden. Hinweistext: „Deine Daten liegen nur auf diesem Handy. Mach ab und zu ein Backup.“ Download über `Blob` + `<a download>`.
- [ ] **Step 4:** `npm run e2e` → PASS.
- [ ] **Step 5:** Commit `feat: Getränke verwalten, Einstellungen, Backup`.

---

### Task 9: PWA (installierbar + offline)

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/maskable-512.png`
- Modify: `index.html` (Manifest-Link, `theme-color` `#F3F3EF`), `src/app.js` (SW-Registrierung, `navigator.storage.persist()`), `tests/e2e/app.e2e.mjs`

**Interfaces:**
- Produces: `sw.js` mit `CACHE = 'strichliste-v1'` und fester Liste aller App-Dateien. Cache-first, beim `activate` alte Caches löschen.

- [ ] **Step 1: Failing E2E-Prüfungen:**
  - `navigator.serviceWorker.ready` wird erfüllt
  - Manifest abrufbar mit `name 'Strichliste'`, `display 'standalone'`, `start_url './#/heute'` und Icons 192/512 + maskable
  - `context.setOffline(true)` + Neuladen → App lädt, `add-bier05` funktioniert
- [ ] **Step 2:** `npm run e2e` → FAIL.
- [ ] **Step 3:** Umsetzen. Icons als einfache Glas-Silhouette (`#17181A` auf `#F2B01E`), per Playwright aus einer kleinen SVG gerendert und als PNG gespeichert. Ein neuer Service Worker übernimmt per `skipWaiting` + `clients.claim()`. Bei neuer Version zeigt die App die Snackbar „Neue Version – neu laden“.
- [ ] **Step 4:** `npm run e2e` → PASS. Zusätzlich `npm test` → PASS.
- [ ] **Step 4a (iOS):** `icons/apple-touch-icon.png` (180×180) und die iOS-Meta-Tags aus den Global Constraints ergänzen. Den E2E-Test zusätzlich mit Playwright-WebKit und dem Gerät „iPhone 13“ laufen lassen, falls WebKit in der Umgebung verfügbar ist. Ist es das nicht, steht im Ergebnis ausdrücklich „iOS nur manuell geprüft“, und Task 10 enthält den Handtest.
- [ ] **Step 5:** Commit `feat: installierbar und offline`.

---

### Task 10: Veröffentlichen

**Voraussetzung:** Der Nutzer entscheidet, wo die App liegt (offene Frage unten). Ohne Entscheidung endet der Plan nach Task 9 mit einer lauffähigen App lokal.

- [ ] **Step 1:** Repository anlegen bzw. verbinden, Dateien pushen.
- [ ] **Step 2:** Hosting einrichten (Empfehlung: GitHub Pages, HTTPS inklusive. Ein Service Worker braucht HTTPS).
- [ ] **Step 3:** Prüfen: Die öffentliche URL lädt, das Manifest wird gefunden. `npm run e2e` mit `BASE_URL=<url>` gegen die echte Seite → PASS.
- [ ] **Step 4:** Kurze Anleitung für Freunde in `README.md`:
  - **Android:** Link in Chrome öffnen → Menü → „App installieren“.
  - **iPhone:** Link in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Wichtig: Die App immer über das Symbol auf dem Home-Bildschirm öffnen, nicht über einen Browser-Tab. Daten im normalen Safari-Tab kann iOS nach längerer Nichtnutzung löschen.
  - Für beide: ab und zu ein Backup machen.
- [ ] **Step 5 (Handtest):** Je ein echtes Android-Handy und iPhone (durch den Nutzer bzw. die Freunde): installieren, 3 Getränke eintragen, App schließen und neu öffnen, Flugmodus an → App öffnet, Backup exportieren.

---

## Offene Fragen an den Nutzer (vor Task 10)

1. **Hosting:** Wo darf die App liegen? Empfehlung: GitHub Pages (kostenlos, HTTPS). Dafür braucht es ein GitHub-Konto.

---

## Nachtrag (2026-12-04): Biersorte am Knopf

**Wunsch des Nutzers:** Biersorte mit Vol-% angeben. Entscheidung: „Sorte am Knopf merken“. Unter dem großen Knopf steht die aktuelle Sorte. Antippen öffnet eine Sortenauswahl, und beide Bier-Knöpfe (0,5 l / 0,3 l) zählen mit dieser Sorte, bis man wechselt.

### Task 11: Biersorten

**Files:** Modify `src/drinks.js`, `src/store.js`, `src/ui/today.js`, `src/ui/picker.js`, `src/ui/settings.js`, `sw.js`, `tools/build-artifact.mjs`; Create `src/ui/styles.js`; Tests in `tests/drinks.test.js`, `tests/store.test.js`, `tests/e2e/app.e2e.mjs`.

**Interfaces:**
- `DEFAULT_BEER_STYLES: {id, name, abv}[]`: bier 5 (Standard), pils 4,8, helles 5, weizen 5,4, export 5,2, dunkel 5, bock 6,8, ipa 6, alkoholfrei 0,5 (typische Werte, anpassbar).
- `BEER_DRINK_IDS = ['bier05', 'bier03']`; `applyStyle(drink, style): Drink` ersetzt bei Bier-Getränken `name` und `abv` durch die der Sorte, andere bleiben unverändert.
- Settings: `{dayStartHour, beerStyleId: 'bier', beerStyles: DEFAULT_BEER_STYLES}`. `importJSON` übernimmt gültige Sorten und führt sie per `id` zusammen.
- `currentStyle(settings): style` (Fallback: erste Sorte).
- `openStylePicker(ctx)` in `src/ui/styles.js`, testids `style-button`, `style-sheet`, `style-<id>`, `style-new`, `style-name`, `style-abv`, `style-save`, `form-error`. In „Getränke“: `style-edit-<id>`, `style-delete-<id>`.
- Ein Eintrag mit Sorte speichert `name` = Sortenname. Dadurch zeigen Verlauf und Jahr automatisch z. B. „Weizen 0,5 l“.

**Tests:** `applyStyle` (Bier vs. Wein); Default-Settings mit Sorten; Import führt Sorten zusammen. E2E: Sorte wählen → Knopf „+ Weizen 0,5 l“ → Eintrag „Weizen 0,5 l“ mit 21 g, bleibt nach Neuladen; neue Sorte „Kölsch 4,8 %“; ungültige Vol-% abgelehnt; Picker-Kachel zeigt Sorte; Jahr zeigt „Weizen 0,5 l“; Sorte in „Getränke“ bearbeiten und löschen (die aktuelle Sorte kann nicht gelöscht werden).
