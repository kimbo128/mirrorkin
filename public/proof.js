import { tilePath } from './depth.js';
import { h, toast } from './app.js';
import { imageRecord } from './record.js';
import { tile } from './painter.js';

export function proofButton(current) {
  const button = h('button', { class: 'btn proof', title: 'Download coordinates and pixel checksum', onclick: async () => {
    const c = current();
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      const size = c.id ? 1536 : 1024;
      const src = await tile(c.x, c.y, size, c.zoom);
      const record = await imageRecord(c, src.getContext('2d').getImageData(0, 0, size, size).data);
      record.url = location.origin + (c.id ? '/c/' + c.id : tilePath(c.x, c.y, c.zoom));
      const href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }));
      h('a', { href, download: record.gen + '-' + (c.id ? 'find-' + c.id : c.x + '_' + c.y) + '.json' }).click();
      setTimeout(() => URL.revokeObjectURL(href), 30000);
    } catch { toast('Could not export this image. Please retry.'); }
    finally { button.disabled = false; button.textContent = 'JSON ↓'; }
  } }, 'JSON ↓');
  return button;
}
