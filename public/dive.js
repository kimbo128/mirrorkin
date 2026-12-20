import { deeper } from './depth.js';
import { tile } from './painter.js';

const size = 640;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Project the same patch on both sides of a level boundary. A soft mask
// reveals the new detail from the inside out as its footprint grows.
function project(g, parent, child, { u, v }, t) {
  const scale = 5 ** t;
  const side = size * scale / 5;
  const x = size * (u - .1) * (5 - scale) / 4;
  const y = size * (v - .1) * (5 - scale) / 4;
  g.clearRect(0, 0, size, size);
  // Reflect the edges beyond the detail so the expanding mask never
  // exposes the square boundary, including when diving into a corner.
  const reveal = Math.max(0, (t - .6) / .4);
  g.save();
  g.translate(x, y);
  const reach = reveal > 0 ? 1 : 0;
  for (let i = -reach; i <= reach; i++) {
    for (let j = -reach; j <= reach; j++) {
      g.save();
      g.translate(i === 1 ? 2 * side : 0, j === 1 ? 2 * side : 0);
      g.scale(i ? -1 : 1, j ? -1 : 1);
      g.drawImage(child, 0, 0, side, side);
      g.restore();
    }
  }
  g.restore();
  const cx = x + side / 2, cy = y + side / 2;
  const mask = g.createRadialGradient(cx, cy, 0, cx, cy, side * (.5 + reveal * .44));
  mask.addColorStop(0, '#000');
  mask.addColorStop(.55 + .23 * reveal, '#000');
  mask.addColorStop(1, 'transparent');
  g.globalCompositeOperation = 'destination-in';
  g.globalAlpha = Math.min(1, t * 5);
  g.fillStyle = mask;
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'destination-over';
  g.globalAlpha = 1;
  g.drawImage(parent, x - (u - .1) * size * scale, y - (v - .1) * size * scale, size * scale, size * scale);
  g.globalCompositeOperation = 'source-over';
}

export function dive({ image, ink, back, forward, auto, depth, locked, onMotion, change, initial }) {
  const saved = history.state?.trail;
  const trail = saved?.at(-1)?.x === initial.x && saved.at(-1).y === initial.y ? saved : [initial];
  const film = document.createElement('canvas');
  film.width = film.height = size;
  film.className = 'film';
  film.hidden = true;
  ink.after(film);
  const g = film.getContext('2d');
  let finishSoon = false;
  let moving = false, playing = false, stopped = false, frame, queued;
  function status() {
    depth.textContent = 'Depth ' + (trail.length - 1);
    back.disabled = trail.length === 1 && !moving;
    auto.textContent = playing ? 'Ⅱ Pause' : '▶ Auto';
    auto.setAttribute('aria-pressed', String(playing));
  }
  function pause() {
    queued = null;
    if (playing) finishSoon = true;
    playing = false;
    status();
  }
  async function step(dir, u = .5, v = .5) {
    if (locked() || stopped) return;
    if (moving) { queued = [dir, u, v]; return; }
    const origin = location.href;
    const current = trail.at(-1);
    const target = dir < 0 ? trail.at(-2) : deeper(current.x, current.y, u, v);
    if (!target) return;
    moving = true;
    onMotion(true);
    finishSoon = false;
    status();
    const src = await tile(target.x, target.y, size);
    if (stopped) return;
    if (dir > 0 && playing) {
      const next = deeper(target.x, target.y);
      tile(next.x, next.y, size);
    }
    const start = performance.now();
    let previous = start, t = 0;
    const duration = reduced.matches && !playing ? 0 : playing ? 2200 : 760;
    function tick(now) {
      const elapsed = Math.max(0, now - previous);
      previous = now;
      t = duration ? Math.min(1, t + elapsed / (finishSoon ? 300 : duration)) : 1;
      if (t < 1) {
        film.hidden = false;
        if (dir > 0) project(g, image, src, target, t);
        else project(g, src, image, current, 1 - t);
        frame = requestAnimationFrame(tick);
        return;
      }
      if (location.href !== origin) return;
      if (dir > 0) trail.push(target);
      else trail.pop();
      film.hidden = true;
      moving = false;
      onMotion(false);
      const next = queued?.[0] < 0 && trail.length === 1 ? null : queued || (playing && [1]);
      queued = null;
      status();
      history.replaceState({ ...history.state, trail }, '', '/t/' + target.x + '/' + target.y);
      change(target, src, !!next);
      if (next) step(...next);
    }
    tick(start);
  }
  function manual(...args) { pause(); step(...args); }
  forward.onclick = () => manual(1);
  back.onclick = () => manual(-1);
  auto.onclick = () => {
    if (playing) return pause();
    if (locked()) return;
    playing = true;
    status();
    if (!moving) step(1);
  };
  let wheel = 0, last = 0;
  ink.addEventListener('wheel', e => {
    if (locked() || ink.closest('.questing') || !e.deltaY) return;
    if (e.deltaY > 0 && trail.length === 1 && !moving) return;
    e.preventDefault();
    if (e.timeStamp - last > 180) wheel = 0;
    last = e.timeStamp;
    wheel += e.deltaY * (e.deltaMode ? 32 : 1);
    if (Math.abs(wheel) < (e.ctrlKey ? 6 : 48)) return;
    manual(-Math.sign(wheel), e.offsetX / ink.clientWidth, e.offsetY / ink.clientHeight);
    wheel = 0;
  }, { passive: false });
  ink.addEventListener('keydown', e => {
    if (locked() || ink.closest('.questing')) return;
    if (['+', '=', '-'].includes(e.key)) manual(e.key === '-' ? -1 : 1);
    else if (e.key === ' ') auto.click();
    else return;
    e.preventDefault();
  });
  status();
  return { manual, pause, moving: () => moving, destroy() { stopped = true; cancelAnimationFrame(frame); } };
}
