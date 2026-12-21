import { camera } from './zoom-camera.js';
import { deeper, focus, tilePath } from './depth.js';
import { tile } from './painter.js';

const size = 640;
const margin = 192;
// Render beyond the target cell. Its neighbours are visible during flight.
const detail = (x, y, path) => tile(x, y, size + 2*margin, path, margin);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function dive({ image, ink, back, forward, auto, depth, locked, onMotion, change, initial }) {
  const { x, y } = initial;
  let path = initial.path, film;
  let finishSoon = false;
  let moving = false, playing = false, stopped = false, frame, queued;
  function status() {
    depth.textContent = 'Depth ' + path.length;
    back.disabled = !path && !moving;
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
    if (dir < 0 && !path) return;
    const target = dir < 0 ? path.slice(0, -1) : deeper(path, u, v);
    const cell = focus((dir > 0 ? target : path).at(-1));
    moving = true;
    onMotion(true);
    finishSoon = false;
    status();
    const animate = !reduced.matches || playing;
    const duration = !animate ? 0 : playing ? 2200 : 760;
    let t = 0;
    // Start the camera on the existing samples while the worker refines
    // them. Ease towards the first third if rendering takes longer.
    if (animate && dir > 0) {
      const began = performance.now();
      image.style.transformOrigin = (cell.i*25) + '% ' + (cell.j*25) + '%';
      function approach(now) {
        const dt = Math.max(0, now - began) / duration;
        t = .34 * (1 - Math.exp(-dt/.34));
        image.style.transform = 'scale(' + 5 ** t + ')';
        frame = requestAnimationFrame(approach);
      }
      frame = requestAnimationFrame(approach);
    }
    const [src, reverse] = await Promise.all([
      dir > 0 && animate ? detail(x, y, target) : tile(x, y, size, target),
      dir < 0 && animate ? detail(x, y, path) : null
    ]);
    if (stopped) return;
    cancelAnimationFrame(frame);
    image.style.removeProperty('transform');
    image.style.removeProperty('transform-origin');
    if (dir > 0 && playing) {
      detail(x, y, deeper(target));
    }
    if (animate) {
      film ??= camera(ink, size, margin);
      if (dir > 0) film.set(image, src, cell);
      else film.set(src, reverse, cell);
    }
    const start = performance.now();
    let previous = start;
    function tick(now) {
      const elapsed = Math.max(0, now - previous);
      previous = now;
      t = duration ? Math.min(1, t + elapsed / (finishSoon ? 300 : duration)) : 1;
      if (t < 1) {
        film.draw(dir > 0 ? t : 1-t);
        frame = requestAnimationFrame(tick);
        return;
      }
      if (location.href !== origin) return;
      path = target;
      film?.hide();
      moving = false;
      onMotion(false);
      const next = queued?.[0] < 0 && !path ? null : queued || (playing && [1]);
      queued = null;
      status();
      history.replaceState(history.state, '', tilePath(x, y, path));
      change(target, src, !!next, dir > 0 && animate ? margin : 0);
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
    if (e.deltaY > 0 && !path && !moving) return;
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
  return { manual, pause, moving: () => moving, destroy() { stopped = true; cancelAnimationFrame(frame); film?.dispose(); } };
}
