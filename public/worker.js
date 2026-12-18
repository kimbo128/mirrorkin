import { render } from './mk1.js';

onmessage = (e) => {
  const { id, x, y, size } = e.data;
  const data = render(x, y, size);
  postMessage({ id, data }, [data.buffer]);
};
