// Both levels cover the same world coordinates in the selected window.
// Filter the detail pyramid at the current screen footprint. Outside this
// window only the coarser samples are available.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D coarse;
uniform sampler2D fine;
uniform vec2 cell;
uniform float t;
uniform float halo;
out vec4 color;
void main() {
  vec2 anchor = cell * .25;
  vec2 world = anchor + (uv - anchor) / pow(5.0, t);
  vec2 local = (world * 5.0 - cell + halo) / (1.0 + 2.0 * halo);
  vec2 border = min(local, 1.0 - local);
  float edge = smoothstep(0.0, max(.15, .5 * (1.0 - t)), min(border.x, border.y));
  vec3 base = texture(coarse, world).rgb;
  vec3 detail = texture(fine, local).rgb;
  color = vec4(base + (detail - base) * edge * smoothstep(.04, .84, t), 1.0);
}`;

function gpu(gl, halo) {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.uniform1f(gl.getUniformLocation(program, 'halo'), halo);
  const cell = gl.getUniformLocation(program, 'cell');
  const time = gl.getUniformLocation(program, 't');
  const textures = ['coarse', 'fine'].map((name, index) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, name), index);
    return texture;
  });
  return {
    set(parent, child, {i, j}) {
      gl.uniform2f(cell, i, j);
      for (const [index, source] of [parent, child].entries()) {
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    },
    draw(t) {
      gl.uniform1f(time, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      textures.forEach(texture => gl.deleteTexture(texture));
      gl.deleteProgram(program);
    }
  };
}

function software(canvas, halo) {
  const g = canvas.getContext('2d'), size = canvas.width;
  let parent, child, cell;
  return {
    set(a, b, c) { parent = a; child = b; cell = c; },
    draw(t) {
      const scale = 5 ** t, side = size * scale / 5;
      const x = cell.i * (size - side) / 4, y = cell.j * (size - side) / 4;
      g.clearRect(0, 0, size, size);
      const left = x - halo*side, top = y - halo*side, span = side*(1+2*halo);
      g.drawImage(child, left, top, span, span);
      g.globalCompositeOperation = 'destination-in';
      const width = Math.max(.15, .5 * (1-t));
      for (const axis of [0, 1]) {
        const grad = g.createLinearGradient(left, top, left + axis*span, top + (1-axis)*span);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(width, '#000');
        grad.addColorStop(1-width, '#000');
        grad.addColorStop(1, 'transparent');
        const f = Math.max(0, Math.min(1, (t-.04)/.8));
        g.globalAlpha = axis ? 1 : f*f*(3-2*f);
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
      }
      g.globalCompositeOperation = 'destination-over';
      g.drawImage(parent, x - cell.i*side, y - cell.j*side, size*scale, size*scale);
      g.globalCompositeOperation = 'source-over';
    },
    dispose() {}
  };
}

export function camera(ink, size, margin) {
  let canvas = document.createElement('canvas');
  canvas.className = 'film';
  canvas.width = canvas.height = size;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false });
  let renderer = gl && gpu(gl, margin/size);
  let sources;
  function fallback() {
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    renderer = software(canvas, margin/size);
    if (sources) renderer.set(...sources);
  }
  if (!renderer) fallback();
  else canvas.addEventListener('webglcontextlost', fallback, {once: true});
  canvas.hidden = true;
  ink.after(canvas);
  return {
    set(...args) { sources = args; renderer.set(...args); },
    draw(t) { canvas.hidden = false; renderer.draw(t); },
    hide() { canvas.hidden = true; sources = null; },
    dispose() { renderer.dispose(); }
  };
}
