import { h, api, fmt, toast, ensureExplorer, setExplorer, forgetExplorer, go } from '../app.js';

export default function youView(view) {
  const wrap = h('div', { class: 'wrap prose identity-page' });
  view.append(wrap);
  let alive = true;

  function render() {
    const key = localStorage.getItem('mk-key');
    if (key) return known(key);
    const keyInput = h('input', { type: 'password', id: 'useKey', autocomplete: 'off', spellcheck: 'false' });
    const err = h('p', { class: 'err', role: 'alert' });
    wrap.replaceChildren(
      h('p', { class: 'kicker' }, 'Explorer identity'), h('h1', {}, 'Choose your name'),
      h('p', {}, 'Give your discoveries a signature. Your browser keeps a secret key so you can return without an account.'),
      h('button', { class: 'btn primary', onclick: async () => { if (await ensureExplorer()) render(); } }, 'Choose an explorer name'),
      h('h2', {}, 'Already an explorer?'),
      h('form', { class: 'card', onsubmit: async (e) => {
        e.preventDefault();
        err.textContent = '';
        const k = keyInput.value.trim();
        localStorage.setItem('mk-key', k);
        try {
          const me = await api('/me');
          setExplorer(me.name, k);
          toast(`Welcome back, ${me.name}.`);
          render();
        } catch (ex) {
          localStorage.removeItem('mk-key');
          err.textContent = ex.status === 401 ? 'This key is unknown.' : ex.message;
        }
      } },
        h('label', { for: 'useKey' }, 'Paste the key from your other device'),
        keyInput, err,
        h('button', { class: 'btn' }, 'Use this key')));
  }

  function known(key) {
    const stats = h('p', { class: 'mu' }, ' ');
    const keyEl = h('code', { class: 'mono' }, '••••••••••••••••');
    wrap.replaceChildren(
      h('p', { class: 'kicker' }, 'Explorer identity'), h('h1', {}, localStorage.getItem('mk-name') || 'You'),
      stats,
      h('h2', {}, 'Your key'),
      h('p', {}, 'Save this key somewhere private. It is the only way to use your name on another device. Anyone with the key can act as you.'),
      h('div', { class: 'card' },
        h('p', {}, keyEl),
        h('div', { class: 'row' },
          h('button', { class: 'btn', onclick: (e) => { const visible = e.target.textContent === 'Hide';
            keyEl.textContent = visible ? '••••••••••••••••' : key;
            e.target.textContent = visible ? 'Show' : 'Hide'; } }, 'Show'),
          h('button', { class: 'btn', onclick: () => navigator.clipboard.writeText(key).then(() => toast('Key copied'), () => toast('Copying failed')) }, 'Copy'))),
      h('h2', {}, 'Leave this device'),
      h('p', { class: 'mu' }, 'Removes your name and key from this browser. Without the key you cannot get the name back, so copy it first.'),
      h('button', { class: 'btn ghost', onclick: () => {
        if (!confirm('Remove your explorer name from this browser? Make sure you copied your key.')) return;
        forgetExplorer();
        go('/you');
      } }, 'Remove from this browser'));
    api('/me').then((me) => {
      const n = (k, one, many) => `${fmt(k)} ${k === 1 ? one : many}`;
      if (alive) stats.textContent = `${n(me.creatures, 'creature', 'creatures')} found · ${n(me.tiles, 'tile', 'tiles')} first explored`;
    }).catch((e) => { if (alive && e.status === 401) stats.textContent = 'This browser holds a key the server does not know.'; });
  }

  render();
  return () => { alive = false; };
}
