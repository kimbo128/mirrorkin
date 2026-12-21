# Mirrorkin – Übergabe an das nächste Modell

Stand: 21.12.2026. Dieses Dokument enthält alles, was du brauchst, um an Mirrorkin weiterzuarbeiten.

**Design-Branch `worktree-design` in PR #2 auf Basis von PR #1** – Abschnitt 8 beschreibt den ursprünglichen Stand vor dem Redesign.
Die Startseite öffnet jetzt den Atlas mit festem Koordinatenraster. DM Sans und Instrument Serif sind lokal eingebunden. Die URL speichert Feld, Skalierung, Versatz und Ebene. Distribution zeigt Erstöffnungen und Fundzahlen. Escape oder Herauszoomen am Ursprung des Feldes führt zurück. /top ist der Katalog mit lokal gespeicherten Funden und einem Histogramm des Abstands zur Spiegelachse. Die Aktivitäten sind nur noch über Methods zugänglich. Memory Chase ist aus dem Atlas entfernt.

public/observation.js vergleicht Markierungen auf demselben Feld einschliesslich Spiegelung und Zoomwechsel. Der Server sperrt die Feldzeile in einer Transaktion vor dem Vergleich. Bestandsdaten bleiben unverändert. Die Kennung MK-000001 entspricht der bisherigen Datenbank-ID 1. Gleiche Formen in anderen Feldern werden nicht erkannt. /api/export.json enthält zusätzlich Region, Tiefe und projizierte Feldkoordinaten. Für genaue Auswertungen den Pfad und cx, cy, r verwenden. Die Dichte hängt auch vom Suchverhalten ab.

MK1 und MK2 sind unverändert. Pro Zoomstufe wählt d eine Zelle A bis Y, M ist die Mitte. Die Detailansicht zeigt MK1 mit 2304 px und MK2 mit 1536 px als Quelle. PNG enthält den dargestellten Ausschnitt mit optionalem lokalem Kontrast. JSON und verify.mjs prüfen weiterhin die unveränderte 1536-px-Quelle eines Fundes.

Alte Links mit x, y oder z öffnen weiterhin den Atlas. MK1 hat mit Zustimmung des Inhabers vor dem Launch eine neue Schattierung erhalten.
Das Feld und die Adressen bleiben gleich. Acht Referenzbilder decken alle vier Regionen ab. Vor dem Railway-Upload
waren öffentlich null Wesen eingetragen. Die lokalen Testfunde stammen noch aus der früheren Darstellung.
Inzwischen gibt es öffentliche Funde. MK1 bleibt eingefroren. Deployments erfolgen direkt aus worktree-design.

### Historischer Stand vor dem Feldatlas – Atlas und Memory Chase

Über den Ausreisser auf der Karte starten vier Gedächtnisrunden. public/trails.js wählt vier echte Adressen der Region und eine Sprungfolge. public/chase.js steuert Wiedergabe und Eingabe. Taste 1 bis 4 oder Tippen wiederholt die Route. Optionale Klänge entstehen über Web Audio. Vier eigene SVG-Figuren erscheinen nach und nach im Journal. Die Abzeichen bleiben in mk-stray-0 bis mk-stray-3 im Browser. Das Spiel schreibt keine Funde auf den Server.

### Pip, Journal und Bildnachweis

Die vier Regionen haben eigene Bewohner. Die Libelle Pip sucht die vier Teile ihres Spiegelbilds. Pro Region führen drei Bildausschnitte durch die Suche. In symmetrischen Ansichten zählen beide Spiegelhälften. public/lore.js enthält die Geschichten und die Auswahl kontrastreicher Ausschnitte. public/quest.js verwaltet das Spiel und das Journal. Fortschritt und gemerkte Fund-IDs bleiben lokal in mk-pip-1 und mk-pins. Die Quest erstellt keine öffentlichen Wesen.
Auf Kacheln und Fundseiten lädt JSON die Koordinaten mit SHA-256 der vollständigen RGBA-Pixel herunter. public/record.js enthält die gemeinsame Ausschnittsberechnung. node verify.mjs datei.json zeichnet die Quelle unabhängig neu und prüft Prüfsumme und Geometrie. Die Datei ist kein signierter Nachweis der Urheberschaft.

---

## 1. Worum es geht

**Mirrorkin – The Noise Bestiary** (Domain `mirrorkin.org`) ist ein englischsprachiges Mitmach-Projekt.
Code erzeugt eine unendliche Welt aus gespiegelten Rauschbildern. Menschen finden darin „Wesen“, also Gesichter
und Figuren, die das Gehirn in symmetrischen Mustern sieht (Pareidolie, wie beim Rorschach-Test). Sie markieren
diese Wesen, geben ihnen Namen und tragen sie in ein gemeinsames Bestiarium ein.

Das Vorbild ist **https://www.threebodyorbits.com**, ein Atlas periodischer Dreikörper-Bahnen mit Karte, Familien,
Battle, Leaderboard und Hunt. Der Inhaber will die Mechanik bewusst **wie dort** haben, weil sie erprobt ist.

Der Ausgangspunkt war der deutsche Prototyp `prototype/Wesenfinder.html` (WebGL, 4 Stile, nur localStorage).
Er dient nur als Referenz und wird nicht mehr verwendet.

## 2. Feste Entscheidungen des Inhabers (nicht neu verhandeln)

- **Nichts überentwickeln.** Immer die einfachste Lösung. Im Zweifel so machen wie threebodyorbits.com.
- **Kein KI-Modell** im Produkt: keine automatische Erkennung, keine Prüfung, keine Namensmoderation per Modell.
  Nur Menschen tragen Wesen ein.
- **Kein Account, keine E-Mail.** Man wählt einen Explorer-Namen, und der Browser bekommt einen geheimen Schlüssel dafür.
  Mit dem Schlüssel nimmt man den Namen auf andere Geräte mit, genau wie bei der Orbit-Seite.
- **Namen sind frei.** Der Inhaber prüft sie gelegentlich von Hand, per SQL auf der Railway-Datenbank.
- **Die Welt ist unendlich:** ein Kachelraster, die Koordinaten sind beliebige sichere Ganzzahlen (±2^53).
- **Open Source:** Das Repo ist öffentlich, der Code steht unter MIT, die Daten des Bestiariums unter CC BY 4.0.
  Darum gehören nie Secrets, private Namen oder Mailadressen ins Repo.
- **Die Oberfläche ist englisch.** Mit dem Inhaber sprichst du **Deutsch** (Schweiz, ohne ß).
- **Hosting:** Die App läuft auf **Railway** (Workspace `moonwalk`), Domain und DNS liegen bei **Hostinger**.

## 3. Aktueller Stand

| Was | Stand |
|---|---|
| Repo | https://github.com/kimbo128/mirrorkin (öffentlich), Default-Branch `main` |
| Code | **PR #1** (`worktree-mvp`) ist offen und noch nicht gemergt. `main` enthält nur das Grundgerüst. |
| Worktree | `C:\Coding\Mirrorkin\.claude\worktrees\mvp` (Branch `worktree-mvp`) |
| Live (Test) | https://web-production-31b49053.up.railway.app (deployt mit `railway up` aus dem Worktree) |
| Railway | Projekt `mirrorkin`, Service `web` (Node) und `Postgres`. Variablen `DATABASE_URL`, `IP_SALT` sind gesetzt. Noch **nicht** mit GitHub verbunden. |
| Produktiv-DB | leer, es gibt noch keine echten Wesen |
| mirrorkin.org | Hauptdomain und www bei Railway registriert. Hostinger hat ALIAS für @, CNAME für www und beide TXT-Verifizierungen. MX, SPF und DMARC sind unverändert. |
| Lokale DB | Docker-Container `mirrorkin-pg` (Port 5433), für die Design-Tests gestartet. Bei Bedarf neu starten mit `npm run db`. |

## 4. Architektur

Node.js 24, Express 5, Postgres (`pg`). Es gibt **keinen Build-Schritt**: Das Frontend besteht aus Vanilla-JS-Modulen
in `public/`, die direkt ausgeliefert werden. Es gibt kein Framework und keine Bundler.

```
public/
  index.html        App-Shell: Kopfleiste mit Navigation, <main id="view">, Toast
  style.css         das ganze Styling (eine Datei, CSS-Variablen in :root)
  favicon.svg       Logo (rote Libelle), auch als <symbol id="mark"> genutzt
  mk1.js            DER GENERATOR (siehe Abschnitt 5)
  worker.js         Web Worker: rendert Kacheln mit mk1.js
  painter.js        Worker-Pool (bis 4), Warteschlange, Cache für 900 Kacheln
                    peek() = nicht blockierend für die Karte, tile() = Promise mit Vorrang
  app.js            Router (History API), api(), h()-DOM-Helfer, Toast, Explorer-Identität,
                    creatureCanvas() (Ausschnitt um ein Wesen), creatureCard()
  views/
    home.js         "/": Titelseite, Einstieg in Atlas, Zufallskachel und vier Regionen
    atlas.js        "/atlas": Sternkarte auf <canvas>, Ziehen, Zoom (Rad, Pinch, +/−, Tasten), Halo für besuchte Kacheln,
                    Ringe für Wesen, Stats-Leiste, "Origin", "Random expedition", Sprung zu "x, y"
    tile.js         "/t/:x/:y": Kachel 640px, Wesen antippen und Kreis ziehen, Name, Eintragen,
                    "Reveal the mirror", Liste der Wesen, Nachbar-Pfeile
    creature.js     "/c/:id": Wesen im Ausschnitt, Fakten, Rang, Teilen
    battle.js       "/battle": zwei Wesen, eins wählen, Elo; Pfeiltasten links/rechts
    top.js          "/top": beste Wesen (ab 5 Battles), neueste Funde, Explorer-Tabelle
    about.js        "/about": Erklärung, Datenschutz, Lizenzen, Link zu GitHub und zum Export
    you.js          "/you": eigener Name, Zähler, Schlüssel anzeigen und kopieren, Schlüssel eines
                    anderen Geräts verwenden, Name aus diesem Browser entfernen
server/
  index.js          API, Seiten, Sicherheits-Header, Rate-Limits im Speicher
  db.js             Pool und Schema (CREATE TABLE IF NOT EXISTS beim Start)
test/mk1.test.js    Snapshot-Test des Generators und Spiegelsymmetrie
prototype/          alter deutscher Prototyp, nur zur Referenz
```

### Regeln im Frontend, die du einhalten musst

- **Content Security Policy** (in `server/index.js`): `default-src 'self'`. Das heisst:
  - kein Inline-`<script>`, kein `style="…"` in HTML-Strings und kein `<style>`-Block. Stile per JS über `el.style.x = …` gehen.
  - keine externen Fonts und CDNs. **Fonts müssen selbst gehostet werden**, also in `public/` liegen
    und dort mit Lizenz eingecheckt sein. Willst du die CSP lockern, begründe es.
- **Kein `innerHTML` mit Nutzerdaten.** Alles läuft über `h(tag, attrs, ...kids)` aus `app.js`, das nur Textknoten erzeugt.
  Wesen- und Explorer-Namen sind beliebiger Text, auch `<script>`.
- Interne Links brauchen `data-nav`, damit der Router sie abfängt.
- Ein View ist `export default function (viewEl, params) { …; return cleanup }`.
- Die Kachelbilder kommen **immer** aus `mk1.js` über `painter.js` und laufen nie im Main-Thread.

## 5. Der Generator `public/mk1.js` (wichtigste Datei)

- Eine Kachel `(x, y)` ist eine reine Funktion ihrer Adresse: `render(x, y, size)` liefert RGBA-Pixel.
  Bei gleicher Adresse entsteht auf jedem Gerät, in jedem Browser und in Node **bitgleich** dasselbe Bild.
  Nur deshalb lassen sich Wesen wiederfinden.
- Berechnet wird nur die linke Hälfte, die rechte ist ihr Spiegelbild. Das erzeugt die Gesichter.
- Mittel: domain-warped fbm aus Value-Noise mit Integer-Hash (`Math.imul`).
  **Erlaubt sind nur** `+ - * /`, Vergleiche, `Math.floor/abs/min/max/imul` und Bit-Operationen.
  `Math.sin/cos/exp/pow/sqrt` und `**` sind **verboten**, weil sie je nach JS-Engine leicht andere Werte liefern.
- Es gibt vier Regionen („Realms“). Sie werden über Noise im Kachelraster bestimmt, deshalb bilden Nachbarkacheln Inseln:
  `Abyssal Drift` (Tiefsee, türkis), `Stone Reach` (Stein-Relief), `Ember Nebula` (Nebel mit Sternen), `Ink Marsh` (Tinte auf Papier).
  Jede Region macht etwa 25 % aus. Pro Kachel variieren Tönung, Warp und Massstab.
- Tempo: abhängig von Auflösung und Gerät. Der Atlas verwendet 96, 192 und 384 px je nach Entfernung und Fokus.
- **Einfrieren:** `test/mk1.test.js` vergleicht SHA-256-Hashes fester Kacheln.
  - **Vor dem Launch**, solange die Produktiv-DB leer ist, darfst du den Look von MK1 noch ändern,
    zum Beispiel Paletten, Stile oder Realms. Danach müssen die Snapshot-Hashes im Test neu gesetzt werden.
    Halte Rücksprache mit dem Inhaber, wenn du das vorhast.
  - **Nach dem Launch**, sobald echte Wesen eingetragen sind, ist MK1 eingefroren. Ein neuer Look ist dann nur
    als neuer Generator `MK2` möglich (Spalte `creatures.gen` gibt es dafür schon). An MK1 wird nichts geändert.
- Adressformat in der UI: `MK1 · 40 · −7`, mit typografischem Minus und schmalen Leerzeichen als Tausendertrennung.

## 6. API

| Methode | Pfad | Zweck |
|---|---|---|
| GET | `/api/stats` | Zähler: tiles, creatures, explorers, battles |
| GET | `/api/area?x0&x1&y0&y1` | erkundete Kacheln und Wesen im Rechteck (max. 100×100) |
| GET | `/api/tiles/:x/:y` | Erstbesuch der Kachel und Wesen darauf |
| POST | `/api/tiles/:x/:y/visit` | Kachel als erkundet markieren; benannte Explorer bekommen die Erst-Ehre |
| GET | `/api/explorers/suggest` | zufälliger Name wie „Quiet Heron 42“ |
| POST | `/api/explorers` `{name}` | Explorer anlegen und `{id, name, key}` zurückgeben; in der DB liegt nur der Hash des Schlüssels |
| GET | `/api/me` | eigener Name und Zähler (Header `x-explorer-key`) |
| POST | `/api/creatures` `{x,y,cx,cy,r,name}` | Wesen eintragen. `cx, cy, r` sind Anteile der Kachel (0–1). Ist das Wesen schon eingetragen, kommt 409 mit `id`. |
| GET | `/api/creatures/:id` | Details und Rang |
| GET/POST | `/api/battle` | Paar holen bzw. Wahl `{a,b,winner,voter}` senden; Elo mit K=32, jede Person zählt pro Paar einmal |
| GET | `/api/top` | Rangliste, neueste Funde, Explorer |
| GET | `/api/export.json` | alle Wesen als offene Daten |

Rate-Limits liegen im Speicher, was nur für eine einzige Instanz funktioniert. IP-Adressen werden nur als Hash mit `IP_SALT` gespeichert.
Es gibt keine Cookies. Im Browser liegen in `localStorage`: `mk-name`, `mk-key`, `mk-voter` und `mk-hint`.

## 7. Datenmodell (Postgres)

- `explorers(id, name UNIQUE ci, key_hash, created_at)`
- `tiles(x, y, first_by → explorers, first_at)`: erkundete Kacheln
- `creatures(id, gen 'MK1', x, y, cx, cy, r, name, explorer_id, elo 1500, battles, wins, created_at)`
- `battles(id, a, b, winner, voter_hash, created_at, UNIQUE(voter_hash, a, b))`

`BIGINT` wird in `db.js` als JS-Number geparst. Das ist sicher, weil die Koordinaten vorher als safe integer geprüft werden.

## 8. Design: Ausgangslage und Aufgabe

**Das Urteil des Inhabers:** „technisch schon okay, aber das Design ist natürlich schwach.“

Ist-Zustand: dunkles UI (`--bg #0b0a10`), Akzentfarbe Gelb `#ffd23f`, Überschriften in System-Serif
(Iowan/Palatino/Georgia), Fliesstext in system-ui, Glas-Panels über der Karte. Das funktioniert, wirkt aber generisch.

Schwächen, die ich selbst gesehen habe:
- Die Seite hat keine eigene Identität. Sie sieht aus wie ein beliebiges dunkles Dashboard, nicht wie ein „Bestiarium“ oder ein Atlas.
- Es gibt keinen Einstieg: Wer neu kommt, landet direkt auf der Karte, ohne zu verstehen, worum es geht.
  Die Orbit-Seite hat eine Startseite mit klaren Handlungsaufrufen („Open the atlas“, „Join the hunt“).
- Die Karte zeigt rausgezoomt nur ein Raster von Thumbnails. Bei der Orbit-Seite sieht man rausgezoomt ein Sternbild
  und sieht beim Reinzoomen die Bahnen laufen. Unsere HUD-Elemente (Stats, Hinweis, Legende, Steuerung) wirken zusammengewürfelt.
- Kachel- und Wesen-Seite sind schlicht. Die Wesen werden nicht inszeniert, wie man es von einem Bestiarium
  oder einem Naturkunde-Katalog erwarten würde.
- Battle, Top, You und About sind reine Standard-Layouts.
- Auf dem Handy ist die Navigation eng: Unter 480px wird das Logo-Textfeld ausgeblendet. Zoomen mit zwei Fingern fehlt.
- Die Namen auf der Kachel werden direkt ins Canvas gezeichnet und sind klein.

Spielraum:
- UI, Typografie, Farben, Layout, Animationen, Startseite und die Inszenierung der Wesen sind frei.
- Möglich sind auch eigene Fonts (selbst gehostet, Lizenz beachten), eine Landing-Sektion und Übergänge zwischen Karte und Kachel.
- Funktionsumfang und Mechanik bleiben gleich (Abschnitt 2). Kein Framework und kein Build-Schritt nur fürs Design,
  ausser du begründest es und der Inhaber stimmt zu.
- Den Look der Kachelbilder selbst (MK1) nur vor dem Launch und nach Rücksprache ändern (Abschnitt 5).
- Barrierefreiheit beibehalten: Fokus-Rahmen, `aria-*`, `prefers-reduced-motion`, Touch-Ziele ab 44 px.

## 9. Arbeitsweise auf diesem Rechner

- Windows 11, Shell im Tool ist Git Bash. Allgemeine Regeln stehen in `C:\Coding\CLAUDE.md`, Projektregeln in `CLAUDE.md` im Repo.
- **Jede Änderung in einem eigenen Worktree und Branch und am Ende als Pull Request** (Skill `worktree-pr`).
  Nie direkt auf `main` committen. **Gemergt wird nur mit OK des Inhabers.**
  Soll die Design-Arbeit auf dem noch offenen PR #1 aufbauen, nimm den Branch `worktree-mvp` als Basis
  oder warte, bis PR #1 gemergt ist.
- Commit-Identität im Repo: `Artur Markus <29596490+kimbo128@users.noreply.github.com>`. Sie ist lokal gesetzt.
  Mit der privaten Gmail blockt GitHub Pushes.
- Commit-Nachrichten enden mit `Co-Authored-By: …` (Attribution aus den Systemhinweisen).
- Der Inhaber hat Deployments auf Railway und die Verknüpfung von mirrorkin.org inklusive www freigegeben. Weitere Hostinger-Änderungen und Käufe vorher bestätigen lassen.

### Befehle

```sh
npm install
npm run db      # Postgres in Docker, Port 5433 (Docker Desktop muss laufen)
npm run dev     # liest .env; im Worktree ist PORT=3100 gesetzt
npm test        # Generator-Snapshot und Symmetrie
railway up --service web --ci   # Deploy auf Railway (CLI ist als moonwalk eingeloggt, Projekt verlinkt)
```

`.env` (lokal, nie committen): `DATABASE_URL=postgres://postgres:dev@localhost:5433/mirrorkin`, `IP_SALT=…`, `PORT=…`.

### Fallstricke

- Das Playwright-MCP schreibt `page.screenshot({path})` relativ zum **Hauptordner** `C:\Coding\Mirrorkin`, nicht zum Worktree.
  Gib absolute Pfade an und räume danach auf. `.playwright-mcp/` steht in `.gitignore`.
- Git warnt bei jeder Datei vor LF/CRLF. Das ist harmlos.
- `railway up` beachtet `.gitignore`, `.env` wird also nicht hochgeladen.
- Express 5: SPA-Routen sind per RegExp in `server/index.js` aufgezählt. Neue Seiten-Routen musst du dort **und** im Router in `app.js` eintragen.

## 10. Offene Punkte (ausser Design)

1. PR #1 mergen, wenn der Inhaber zustimmt.
2. Railway-Service `web` mit dem GitHub-Repo verbinden, damit `main` automatisch deployt wird.
3. Vor dem Ende des Testbetriebs den Stand der öffentlichen Sammlung prüfen. Danach: Snapshot im Test bestätigen und MK1 als eingefroren betrachten.
4. Spätere Ideen, nur auf Wunsch: Families-Seiten, ein „persönliches Wesen“ aus dem Namen (wie Cosmic Signature
   bei der Orbit-Seite), Drucke, OG-Vorschaubilder für geteilte Links (bräuchten serverseitiges PNG-Rendering).
