# Mirrorkin

Mirrorkin – The Noise Bestiary (mirrorkin.org): ein englisches Mitmach-Projekt nach dem Vorbild von threebodyorbits.com.
Leute finden "Wesen" (Pareidolie) in gespiegelten, per Code erzeugten Bildern einer unendlichen Kachelwelt und tragen sie ein.

## Stack
- Node.js 24, Express 5, Postgres (`pg`). Frontend ohne Build-Schritt: Vanilla-JS-Module in `public/`.
- `public/mk1.js`: der Generator. **Eingefroren** - nie seine Ausgabe aendern (Test `test/mk1.test.js`).
  Neuer Look = neuer Generator (MK2). Nur Grundrechenarten, kein Math.sin/exp/pow/sqrt (sonst nicht ueberall gleich).
- `server/index.js`: API + Seiten, `server/db.js`: Schema (wird beim Start angelegt).
- Kein Login: Explorer-Name + geheimer Schluessel (Hash in der DB). Stimmen anonym (Zufalls-ID + IP-Hash).

## Befehle
- Installieren: `npm install`
- DB lokal: `npm run db` (Docker, Port 5433)
- Entwickeln: `npm run dev` (liest `.env`)
- Testen: `npm test`

## Deployment
- Railway, Workspace `moonwalk`, Projekt `mirrorkin` (Service `web` + Postgres). Variablen: `DATABASE_URL`, `IP_SALT`.
- Domain/DNS bei Hostinger (Konto von arturmarkus.com).

## Konventionen
- Immer die einfachste Loesung, nichts ueberentwickeln. Im Zweifel machen wie threebodyorbits.com.
- Oeffentliches Repo (Open Source): nie Secrets, Namen oder Mailadressen in den Code.
- Secrets nur in `.env` (nie committen) bzw. in Railway-Variablen.
- Namen werden nicht automatisch geprueft; ab und zu von Hand ansehen (SQL auf der Railway-DB).
