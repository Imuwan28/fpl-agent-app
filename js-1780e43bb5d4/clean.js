// Gets a screenshot ready for reading: keeps the light name labels and the text on dark panels, turns
// both into dark text on white, and blanks shirts, pitch and pictures. Works on plain pixel arrays.
export function lightLabels(data, width, height) {
  const step = Math.max(1, Math.round(Math.min(width, height) / 400)), cols = Math.floor(width / step), rows = Math.floor(height / step);
  const light = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const k = (r * step * width + c * step) * 4, a = data[k], b = data[k + 1], d = data[k + 2];
    light[r * cols + c] = Math.min(a, b, d) > 212 && Math.max(a, b, d) - Math.min(a, b, d) < 26 ? 1 : 0;
  }
  const boxes = [], stack = [];
  for (let start = 0; start < light.length; start++) {
    if (light[start] !== 1) continue;
    let left = cols, right = 0, top = rows, bottom = 0, size = 0;
    stack.push(start); light[start] = 2;
    while (stack.length) {
      const at = stack.pop(), r = Math.floor(at / cols), c = at % cols;
      size++; left = Math.min(left, c); right = Math.max(right, c); top = Math.min(top, r); bottom = Math.max(bottom, r);
      if (c > 0 && light[at - 1] === 1) { light[at - 1] = 2; stack.push(at - 1); }
      if (c < cols - 1 && light[at + 1] === 1) { light[at + 1] = 2; stack.push(at + 1); }
      if (r > 0 && light[at - cols] === 1) { light[at - cols] = 2; stack.push(at - cols); }
      if (r < rows - 1 && light[at + cols] === 1) { light[at + cols] = 2; stack.push(at + cols); }
    }
    // A white shirt can touch its label. The label is the part that is light at both edges.
    const edge = (r) => light[r * cols + left + 1] && light[r * cols + right - 1];
    let run = 0, longest = 0, end = bottom;
    for (let r = top; r <= bottom; r++) { run = edge(r) ? run + 1 : 0; if (run > longest) { longest = run; end = r; } }
    const w = right - left + 1, h = longest;
    top = end - longest + 1;
    if (w * step > width * 0.05 && h * step >= 14 && w > h * 1.4 && size > w * h * 0.5) {
      boxes.push({ x: left * step, y: top * step, w: w * step, h: h * step });
    }
  }
  return boxes;
}

export function cleaned(data, width, height) {
  const out = new Uint8ClampedArray(width * height * 4).fill(255), boxes = lightLabels(data, width, height);
  const lum = (k) => (data[k] * 299 + data[k + 1] * 587 + data[k + 2] * 114) / 1000;
  const put = (k, v) => { out[k] = out[k + 1] = out[k + 2] = v; };
  const cell = Math.max(8, Math.round(Math.min(width, height) / 64));
  const across = Math.ceil(width / cell), down = Math.ceil(height / cell), share = new Float32Array(across * down);
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    let dark = 0, seen = 0;
    for (let r = j * cell; r < Math.min(height, (j + 1) * cell); r += 2) for (let c = i * cell; c < Math.min(width, (i + 1) * cell); c += 2) {
      seen++; dark += lum((r * width + c) * 4) < 60;
    }
    share[j * across + i] = dark / seen;
  }
  // Bold letters can fill most of a square, so its neighbours decide with it.
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    let total = 0, seen = 0;
    for (let y = Math.max(0, j - 1); y <= Math.min(down - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(across - 1, i + 1); x++) { total += share[y * across + x]; seen++; }
    if (total / seen < 0.55) continue;
    for (let r = j * cell; r < Math.min(height, (j + 1) * cell); r++) for (let c = i * cell; c < Math.min(width, (i + 1) * cell); c++) {
      const k = (r * width + c) * 4;
      put(k, 255 - Math.max(0, lum(k) - 40) * 1.18);
    }
  }
  for (const b of boxes) {
    for (let r = Math.max(0, b.y - 4); r < Math.min(height, b.y + b.h + 4); r++) for (let c = Math.max(0, b.x - 4); c < Math.min(width, b.x + b.w + 4); c++) {
      const inside = r > b.y && r < b.y + b.h - 1 && c > b.x + 1 && c < b.x + b.w - 2, k = (r * width + c) * 4;
      put(k, inside ? lum(k) : 255);
    }
  }
  return { pixels: out, labels: boxes.length };
}
