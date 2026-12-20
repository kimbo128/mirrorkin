import { h, go, realmCoords } from './app.js';
import { tile } from './painter.js';
import { tileInfo, REALMS } from './mk1.js';
import { realms } from './lore.js';
import { islands, route, strays } from './trails.js';

export const caught = i => localStorage.getItem('mk-stray-' + i) === 'yes';
export const sprite = i => h('img', { src: '/stray-' + i + '.svg', alt: '', draggable: 'false' });

export function chase(atlas, position, jump) {
  let realm, path, places, count, step, timer, phase;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let audio;
  const sound = h('button', { class: 'btn chime', hidden: !window.AudioContext, 'aria-pressed': 'false',
    'aria-label': 'Portal tones', title: 'Portal tones', onclick: () => {
      if (audio) {
        audio.close();
        audio = null;
      } else {
        audio = new AudioContext();
        tone(0);
      }
      sound.setAttribute('aria-pressed', String(!!audio));
      sound.textContent = audio ? '♫ On' : '♫ Off';
    }
  }, '♫ Off');
  function tone(i) {
    if (!audio) return;
    const osc = audio.createOscillator();
    const volume = audio.createGain();
    const t = audio.currentTime;
    osc.frequency.value = [392, 493.88, 587.33, 783.99][i];
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(.085, t + .015);
    volume.gain.exponentialRampToValueAtTime(.0001, t + .42);
    osc.connect(volume).connect(audio.destination);
    osc.start(t);
    osc.stop(t + .43);
  }
  const launch = h('button', { class: 'chase-start', onclick: start });
  const status = h('strong', { role: 'status' });
  const steps = h('div', { class: 'steps' });
  const exit = h('button', { class: 'btn', onclick: stop }, 'Exit');
  const replay = h('button', { class: 'btn', onclick: watch }, 'Replay');
  const board = h('div', { class: 'trail-board' });
  const runner = h('div', { class: 'runner' });
  const pads = Array.from({ length: 4 }, (_, i) => h('button', {
    class: 'pad', 'aria-label': 'Portal ' + (i + 1), onclick: () => choose(i)
  }, h('span', {}, i + 1)));
  board.append(...pads, runner);
  const finish = h('div', { class: 'trophy', hidden: true });
  const heading = h('span');
  const bar = h('div', { class: 'trail-bar' }, replay, steps, exit);
  const prompt = h('div', { class: 'trail-prompt' }, heading, status);
  const layer = h('dialog', { class: 'chase', 'aria-label': 'Memory chase' }, prompt, board, bar, finish, sound);
  atlas.append(layer);
  layer.addEventListener('cancel', e => { e.preventDefault(); stop(); });
  layer.addEventListener('keydown', e => {
    if (!e.repeat && /^[1-4]$/.test(e.key)) choose(Number(e.key) - 1);
  });
  function update(i) {
    if (layer.open && realm !== i) return;
    realm = i;
    launch.style.setProperty('--tint', realms[i].colour);
    launch.replaceChildren(sprite(i), h('span', {}, h('small', {}, caught(i) ? '✓ In your journal' : 'Memory chase'),
      h('b', {}, (caught(i) ? 'Race ' : 'Catch ') + strays[i][0])), '▶');
  }
  function stop() {
    clearTimeout(timer);
    phase = 'idle';
    layer.close();
    const {x, y} = position();
    update(tileInfo(x, y).realm);
  }
  function start() {
    const {x, y} = position();
    update(tileInfo(x, y).realm);
    places = islands(x, y);
    if (places.length < 4) places = islands(...realmCoords[realm]);
    layer.style.setProperty('--tint', realms[realm].colour);
    runner.replaceChildren(sprite(realm));
    path = route();
    count = 2;
    prompt.hidden = board.hidden = bar.hidden = false;
    finish.hidden = true;
    pads.forEach((pad, i) => {
      const {x, y} = places[i];
      const art = h('canvas', { width: 384, height: 384 });
      pad.replaceChildren(art, h('span', {}, i + 1));
      pad.title = 'MK1 · ' + x + ' · ' + y;
      tile(x, y, 384).then(src => art.getContext('2d').drawImage(src, 0, 0));
    });
    if (!layer.open) layer.showModal();
    watch();
  }
  function light(i) {
    if (i >= 0) tone(i);
    pads.forEach((p, j) => p.classList.toggle('lit', i === j));
    runner.className = 'runner' + (i < 0 ? '' : ' hop-' + i);
  }
  function progress() {
    steps.replaceChildren(...path.slice(0, count).map((_, i) =>
      h('i', { class: i < step ? 'done' : '' })));
  }
  function watch() {
    clearTimeout(timer);
    phase = 'watch';
    step = 0;
    progress();
    heading.textContent = REALMS[realm].name + '  ·  Round ' + (count - 1) + ' / 4';
    status.textContent = 'Watch ' + strays[realm][0] + ' jump!';
    exit.focus({ preventScroll: true });
    replay.disabled = true;
    light(-1);
    pads.forEach(p => { p.disabled = true; p.classList.remove('miss'); });
    let index = 0;
    function hop() {
      if (index < count) {
        light(path[index++]);
        timer = setTimeout(hop, reduced.matches ? 850 : 730);
      } else {
        light(-1);
        phase = 'guess';
        replay.disabled = false;
        pads.forEach(p => { p.disabled = false; });
        pads[0].focus({ preventScroll: true });
        status.textContent = 'Your turn! Tap the same route.';
      }
    }
    timer = setTimeout(hop, 720);
  }
  function choose(i) {
    if (phase !== 'guess') return;
    clearTimeout(timer);
    if (path[step] !== i) {
      phase = 'retry';
      light(-1);
      pads[i].classList.add('miss');
      status.textContent = 'Wrong turn! Watch that trail again.';
      timer = setTimeout(watch, 1100);
      return;
    }
    light(i);
    step++;
    progress();
    if (step < count) {
      timer = setTimeout(() => light(-1), 370);
      return;
    }
    phase = 'advance';
    replay.disabled = true;
    status.textContent = count === path.length ? 'Gotcha!' : 'Nice! One more jump…';
    timer = setTimeout(() => {
      if (count === path.length) return reward();
      count++;
      watch();
    }, 800);
  }
  function reward() {
    const [name, fact] = strays[realm];
    localStorage.setItem('mk-stray-' + realm, 'yes');
    update(realm);
    const next = strays.findIndex((_, i) => !caught(i));
    const last = places[path.at(-1)];
    prompt.hidden = board.hidden = bar.hidden = true;
    finish.hidden = false;
    finish.replaceChildren(sprite(realm), h('small', {}, 'Journal · ' + strays.filter((_, i) => caught(i)).length + ' / 4'),
      h('h2', {}, name + ' caught!'), h('p', {}, fact),
      h('button', { class: 'btn primary', onclick: () => {
        stop();
        if (next < 0) document.getElementById('journal').click();
        else { jump(...realmCoords[next]); start(); }
      } }, next < 0 ? 'See your collection' : 'Chase ' + strays[next][0] + ' →'),
      h('button', { class: 'btn', onclick: () => { stop(); go('/t/' + last.x + '/' + last.y); } }, 'Explore the last portal'),
      h('button', { class: 'btn', onclick: stop }, 'Back to atlas'));
    finish.querySelector('button').focus();
    if (!reduced.matches) {
      for (let i = 0; i < 20; i++) {
        const spark = h('span', { class: 'spark', 'aria-hidden': true }, i % 2 ? '✦' : '★');
        finish.append(spark);
        const angle = Math.PI * i / 10;
        const offset = 'translate(' + Math.cos(angle) * 32 + 'vmin,' + Math.sin(angle) * 32 + 'vmin)';
        spark.animate([{ transform: 'scale(.4)' }, { transform: offset + ' rotate(90deg)', opacity: 0 }],
          { duration: 800 + i * 23, easing: 'ease-out' }).onfinish = () => spark.remove();
      }
    }
  }
  return { launch, update, destroy() { stop(); audio?.close(); } };
}
