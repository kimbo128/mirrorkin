# Mirrorkin

Mirrorkin – The Noise Bestiary (mirrorkin.org): ein englisches Mitmach-Projekt nach dem Vorbild von threebodyorbits.com.
Leute finden "Wesen" (Pareidolie) in gespiegelten, per Code erzeugten Bildern einer unendlichen Kachelwelt und tragen sie ein.

## Stack
- Node.js 24, Express 5, Postgres (`pg`), Frontend ohne Build-Schritt (Vanilla-JS-Module)

## Deployment
- Railway, Workspace `moonwalk`. Domain/DNS bei Hostinger (Konto von arturmarkus.com).

## Konventionen
- Immer die einfachste Loesung, nichts ueberentwickeln. Im Zweifel machen wie threebodyorbits.com.
- Oeffentliches Repo (Open Source): nie Secrets, Namen oder Mailadressen in den Code.
- Secrets nur in `.env` (nie committen) bzw. in Railway-Variablen.
