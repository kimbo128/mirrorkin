import { tilePath as linkToTile } from '../depth.js';
import { pinButton } from '../quest.js';
import { proofButton } from '../proof.js';
import { fieldNote } from '../lore.js';
import { h, api, address, date, fmt, toast, creatureCanvas, atlasLink, cropOf } from '../app.js';
import { tileInfo } from '../mk1.js';
import { tile } from '../painter.js';

export default function creatureView(view, [id]) {
  const wrap = h('div', { class: 'wrap hunt' }, h('p', { class: 'mu' }, 'Tracking creature…'));
  view.append(wrap);
  let alive = true;
  api('/creatures/' + id).then(c => {
    if (!alive) return;
    document.title = c.name + ' – Mirrorkin';
    const share = async () => {
      const url = location.origin + '/c/' + c.id;
      if (navigator.share) return navigator.share({ title: c.name, url }).catch(() => {});
      try { await navigator.clipboard.writeText(url); toast('Link copied'); }
      catch { toast(url); }
    };
    const info = tileInfo(c.x, c.y);
    const source = h('canvas', { width: 768, height: 768, 'aria-label': 'Location in the full tile' });
    const portrait = creatureCanvas(c, 768);
    const frame = h('div', { class: 'stage apparition' }, source, portrait);
    const [left, top, width] = cropOf(c);
    portrait.style.transformOrigin = width === 1 ? 'center' :
      (100 * left / (1 - width)) + '% ' + (100 * top / (1 - width)) + '%';
    frame.style.setProperty('--crop', width);
    const reveal = h('button', { class: 'btn ghost', 'aria-pressed': 'false', onclick: () => {
      const open = frame.classList.toggle('reveal');
      reveal.setAttribute('aria-pressed', String(open));
      reveal.textContent = open ? 'Show portrait' : 'Show spot';
    } }, 'Show spot');
    tile(c.x, c.y, 1536, c.zoom).then(img => {
      const g = source.getContext('2d');
      g.drawImage(img, 0, 0, 768, 768);
      g.beginPath();
      g.arc(768 * c.cx, 768 * c.cy, 768 * c.r, 0, 2 * Math.PI);
      g.strokeStyle = '#fff7e2'; g.lineWidth = 3; g.stroke();
      g.rect(0, 0, 768, 768);
      g.fillStyle = '#040006aa'; g.fill('evenodd');
    });
    const tilePath = linkToTile(c.x, c.y, c.zoom);
    wrap.replaceChildren(
      h('div', { class: 'crumbs' }, atlasLink(c.x, c.y),
        h('a', { href: tilePath, 'data-nav': true }, tileInfo(c.x, c.y).realmName),
        h('span', { class: 'addr' }, address(c.x, c.y, c.zoom))),
      h('div', { class: 'tilepage dossier' },
        h('div', {}, frame, h('div', { class: 'tile-tools' }, reveal, h('button', { class: 'btn ghost', onclick: share }, 'Share ↗'), proofButton(() => c))),
        h('div', { class: 'record' },
          h('p', { class: 'kicker' }, 'Mirrorkin  /  No. ' + String(c.id).padStart(4, '0')),
          h('h1', {}, c.name),
          h('p', { class: 'credit' }, 'Found by ', h('b', {}, c.explorer)),
          h('p', { class: 'mu' }, date(c.created_at), ' · ', tileInfo(c.x, c.y).realmName),
          h('p', { class: 'quote' }, '“' + fieldNote(info, c.id) + '” — Pip'),
          h('dl', { class: 'facts' },
            h('dt', {}, 'Rating'), h('dd', {}, fmt(Math.round(c.elo))),
            h('dt', {}, 'Battles won'), h('dd', {}, fmt(c.wins) + ' / ' + fmt(c.battles)),
            h('dt', {}, 'Rank'), h('dd', {}, c.battles >= 5 ? '#' + c.rank : '—')),
          c.battles < 5 && h('p', { class: 'mu small' }, `Ranked after five battles · ${5 - c.battles} to go`),
          h('div', { class: 'row' },
            h('a', { class: 'btn primary', href: tilePath, 'data-nav': true }, 'Explore this tile'),
            pinButton(c.id)))));
  }).catch(e => {
    if (alive) wrap.replaceChildren(h('h1', {}, e.status === 404 ? 'No such creature' : 'Something went wrong'), atlasLink(0, 0));
  });
  return () => { alive = false; };
}
