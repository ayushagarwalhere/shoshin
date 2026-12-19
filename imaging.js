/* Image and file helpers with no page dependencies. Everything runs in the browser. */
window.ShoshinImaging = (() => {
  const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };

  // Evens out shadows: estimates the paper colour across the image and scales it to white.
  function flattenLight(canvas, cells = 12) {
    const { width: w, height: h } = canvas, ctx = canvas.getContext('2d', { willReadFrequently: true }), image = ctx.getImageData(0, 0, w, h), px = image.data;
    const cols = Math.min(cells, w), rows = Math.min(cells, h), raw = new Float32Array(cols * rows * 3), step = Math.max(1, Math.floor(Math.min(w / cols, h / rows) / 40));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const bins = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]; let count = 0;
      for (let y = Math.floor(r * h / rows); y < Math.floor((r + 1) * h / rows); y += step) for (let x = Math.floor(c * w / cols); x < Math.floor((c + 1) * w / cols); x += step) { const i = (y * w + x) * 4; for (let k = 0; k < 3; k++) bins[k][px[i + k]]++; count++ }
      for (let k = 0; k < 3; k++) { let left = count * .15, v = 255; while (v > 0 && (left -= bins[k][v]) > 0) v--; raw[(r * cols + c) * 3 + k] = v }
    }
    // A cell that is mostly ink borrows the paper colour from its neighbours.
    const paper = raw.map((_, i) => { const cell = Math.floor(i / 3), k = i % 3, r = Math.floor(cell / cols), c = cell % cols; let best = 40; for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++) best = Math.max(best, raw[(y * cols + x) * 3 + k]); return best });
    for (let y = 0; y < h; y++) {
      const gy = Math.max(0, Math.min(rows - 1, (y + .5) * rows / h - .5)), r0 = Math.floor(gy), r1 = Math.min(rows - 1, r0 + 1), fy = gy - r0;
      for (let x = 0; x < w; x++) {
        const gx = Math.max(0, Math.min(cols - 1, (x + .5) * cols / w - .5)), c0 = Math.floor(gx), c1 = Math.min(cols - 1, c0 + 1), fx = gx - c0, i = (y * w + x) * 4;
        for (let k = 0; k < 3; k++) { const top = paper[(r0 * cols + c0) * 3 + k] * (1 - fx) + paper[(r0 * cols + c1) * 3 + k] * fx, low = paper[(r1 * cols + c0) * 3 + k] * (1 - fx) + paper[(r1 * cols + c1) * 3 + k] * fx; px[i + k] = Math.min(255, px[i + k] * 255 / (top * (1 - fy) + low * fy)) }
      }
    }
    ctx.putImageData(image, 0, 0); return canvas;
  }

  // Keeps dark ink, makes the paper transparent and crops to the ink. Returns null when there is no ink.
  function inkOnly(source) {
    const sw = source.naturalWidth || source.width, sh = source.naturalHeight || source.height, k = Math.min(1, 2000 / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k)), canvas = newCanvas(w, h), ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(source, 0, 0, w, h); flattenLight(canvas);
    const image = ctx.getImageData(0, 0, w, h), px = image.data, inRow = new Uint32Array(h), inCol = new Uint32Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, light = .2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2]; px[i + 3] = Math.round(255 * Math.max(0, Math.min(1, (215 - light) / 60))); if (px[i + 3] > 128) { inRow[y]++; inCol[x]++ } }
    const x0 = inCol.findIndex(n => n > 1), y0 = inRow.findIndex(n => n > 1), x1 = inCol.findLastIndex(n => n > 1), y1 = inRow.findLastIndex(n => n > 1);
    if (x0 < 0 || y0 < 0) return null;
    ctx.putImageData(image, 0, 0);
    const pad = Math.max(2, Math.round(Math.min(w, h) * .015)), x = Math.max(0, x0 - pad), y = Math.max(0, y0 - pad), cw = Math.min(w, x1 + pad + 1) - x, ch = Math.min(h, y1 + pad + 1) - y, out = newCanvas(cw, ch);
    out.getContext('2d').drawImage(canvas, x, y, cw, ch, 0, 0, cw, ch); return out;
  }

  // Grows a JPEG to a minimum size with comment blocks, which image viewers ignore.
  async function padJpeg(blob, size) {
    const data = new Uint8Array(await blob.arrayBuffer()); if (data.length >= size) return blob;
    const at = data[2] === 0xFF && data[3] === 0xE0 ? 4 + data[4] * 256 + data[5] : 2, parts = [data.slice(0, at)];
    for (let need = size - data.length; need > 0;) { const body = Math.min(65533, Math.max(0, need - 4)), block = new Uint8Array(body + 4).fill(32); block.set([0xFF, 0xFE, (body + 2) >> 8, (body + 2) & 255]); parts.push(block); need -= body + 4 }
    return new Blob([...parts, data.slice(at)], { type: 'image/jpeg' });
  }

  return { newCanvas, flattenLight, inkOnly, padJpeg };
})();
