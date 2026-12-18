# Mirrorkin – The Noise Bestiary

An endless world of mirrored noise, and a shared bestiary of the creatures people find in it.
Live at [mirrorkin.org](https://mirrorkin.org).

- **Atlas:** a map of tiles that never ends. Every tile is computed from its address alone, so `MK1 · 40 · −7` shows the same picture on every device.
- **Tiles:** only the left half is computed; the right half is its mirror image. Your brain does the rest (pareidolia).
- **Bestiary:** tap a creature, size the circle, give it a name. The first explorer keeps it.
- **Battle:** two creatures, pick the more convincing one. Ratings follow the Elo rule.
- **No accounts:** an explorer name plus a secret key, kept in the browser.

Inspired by [Three Body Orbits](https://www.threebodyorbits.com).

## The generator

[`public/mk1.js`](public/mk1.js) draws the world. It runs in the browser (in a Web Worker) and in Node, and uses only
operations that give bit-identical results in every JavaScript engine. MK1 is frozen: `npm test` fails if a single pixel changes.
A new look means a new generator (MK2), never a change to MK1.

## Run it locally

Needs Node 24 and Docker.

```sh
npm install
npm run db      # Postgres in Docker on port 5433
cp .env.example .env   # then set DATABASE_URL=postgres://postgres:dev@localhost:5433/mirrorkin
npm run dev     # http://localhost:3000 (or PORT from .env)
npm test
```

## Licences

Code: MIT. Bestiary data (`/api/export.json`): CC BY 4.0.
