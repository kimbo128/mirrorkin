import { picture } from './mk2.js';

onmessage = (e) => {
  const { id, x, y, size, zoom, margin } = e.data;
  const data = picture(x, y, size, zoom, margin);
  postMessage({ id, data }, [data.buffer]);
};
