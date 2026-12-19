import { h, api, address, date, fmt, toast, creatureCanvas } from '../app.js';
import { tileInfo } from '../mk1.js';

export default function creatureView(view, [ids]) {
  const wrap = h('div', { class: 'wrap' }, h('p', { class: 'mu' }, 'Looking it up…'));
  view.append(wrap);
  let alive = true;

  api(`/creatures/${ids}`).then((c) => {
    if (!alive) return;
    document.title = `${c.name} – Mirrorkin`;
    const share = async () => {
      const url = location.origin + `/c/${c.id}`;
      if (navigator.share) return navigator.share({ title: c.name, text: `${c.name}, found in the Mirrorkin noise`, url }).catch(() => {});
      await navigator.clipboard?.writeText(url).then(() => toast('Link copied'), () => toast(url));
    };
    wrap.replaceChildren(
      h('div', { class: 'crumbs' },
        h('a', { href: `/t/${c.x}/${c.y}`, 'data-nav': true }, '← Its tile'),
        h('span', { class: 'mu' }, tileInfo(c.x, c.y).realmName)),
      h('div', { class: 'tilepage' },
        h('div', { class: 'stage' }, creatureCanvas(c, 640)),
        h('div', { class: 'record' },
          h('p', { class: 'kicker' }, `Specimen No. ${c.id}`),
          h('h1', {}, c.name),
          h('p', { class: 'mu' }, `Found by ${c.explorer} on ${date(c.created_at)}.`),
          h('dl', { class: 'facts' },
            h('dt', {}, 'Address'), h('dd', { class: 'addr' }, address(c.x, c.y)),
            h('dt', {}, 'Realm'), h('dd', {}, tileInfo(c.x, c.y).realmName),
            h('dt', {}, 'Rating'), h('dd', {}, c.battles >= 5 ? `${fmt(Math.round(c.elo))} · rank ${c.rank}` : `${fmt(Math.round(c.elo))} · ranked after 5 battles`),
            h('dt', {}, 'Battles'), h('dd', {}, `${fmt(c.wins)} won of ${fmt(c.battles)}`)),
          h('div', { class: 'row' },
            h('a', { class: 'btn primary', href: `/t/${c.x}/${c.y}`, 'data-nav': true }, 'Visit its tile'),
            h('button', { class: 'btn', onclick: share }, 'Share')))));
  }).catch((e) => {
    if (alive) wrap.replaceChildren(h('h1', {}, e.status === 404 ? 'No such creature' : 'Something went wrong'), h('p', {}, h('a', { href: '/atlas', 'data-nav': true }, 'Back to the atlas')));
  });

  return () => { alive = false; };
}
