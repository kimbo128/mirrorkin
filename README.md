# Mirrorkin – Field Atlas

A shared atlas of human observations in reproducible mirrored noise.
Live at [mirrorkin.org](https://mirrorkin.org).

- **Atlas:** a map of tiles that never ends. Every tile is computed from its address alone, so `MK1 · 40 · −7` shows the same picture on every device.
- **Tiles:** only the left half is computed; the right half is its mirror image. Your brain does the rest (pareidolia).
- **Bestiary:** tap a creature, size the circle, give it a name. The first explorer keeps it.
- The distribution layer maps opened fields and observations. The catalogue plots distance from the mirror axis. Counts depend on observer selection.
- Registrations on a tile are serialized. A matching position and radius at a comparable scale, including its reflection, refers to the first MK number. Existing records are retained.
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

## Verify a picture

Choose **JSON ↓** on a tile or creature page. From this repository with Node 24, run:

    node verify.mjs path/to/file.json

The verifier redraws MK1 at the exported integer coordinates and, for MK2 records, recursively refines the selected window. The zoom path uses A through Y for the 25 cells in row-major order. Each step magnifies by five. For example, /t/10/-5?d=MM magnifies the centre 25 times. It checks SHA-256 over the full square of RGBA bytes, left to right and top to bottom, at 1024 pixels per side for a tile or 1536 for a portrait source. For a creature it also recomputes the square crop from the normalised circle. Browser scaling, overlays and names are outside the pixel checksum. The file does not authenticate a finder or prove the date of a discovery.
