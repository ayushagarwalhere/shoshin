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
    // A cell that is mostly ink borrows the paper colour from its neighbours. The floor keeps dark surroundings dark.
    const floor = Math.max(40, .4 * raw.reduce((a, b) => Math.max(a, b), 0));
    const paper = raw.map((_, i) => { const cell = Math.floor(i / 3), k = i % 3, r = Math.floor(cell / cols), c = cell % cols; let best = floor; for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++) best = Math.max(best, raw[(y * cols + x) * 3 + k]); return best });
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

  // Finds the corners of a light page on a darker surface, as [x, y] fractions from top-left, clockwise. Returns null when unsure.
  function findPage(source) {
    const k = 300 / Math.max(source.width, source.height), w = Math.round(source.width * k), h = Math.round(source.height * k), c = newCanvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.filter = 'blur(2px)'; ctx.drawImage(source, 0, 0, w, h);
    const px = ctx.getImageData(0, 0, w, h).data, light = new Uint8Array(w * h), hist = new Uint32Array(256);
    for (let n = 0; n < light.length; n++) { light[n] = .2126 * px[n * 4] + .7152 * px[n * 4 + 1] + .0722 * px[n * 4 + 2]; hist[light[n]]++ }
    let total = 0, below = 0, sumBelow = 0, best = 0, cut = 128; hist.forEach((n, v) => total += n * v);
    for (let v = 0; v < 256; v++) { below += hist[v]; sumBelow += v * hist[v]; const above = light.length - below; if (!below || !above) continue; const gap = sumBelow / below - (total - sumBelow) / above, score = below * above * gap * gap; if (score > best) { best = score; cut = v } }
    const seen = new Uint8Array(w * h); let page = [];
    for (let start = 0; start < light.length; start++) {
      if (seen[start] || light[start] <= cut) continue;
      const blob = [start]; seen[start] = 1;
      for (let at = 0; at < blob.length; at++) { const n = blob[at], x = n % w; for (const m of [x ? n - 1 : -1, x < w - 1 ? n + 1 : -1, n - w, n + w]) if (m >= 0 && m < light.length && !seen[m] && light[m] > cut) { seen[m] = 1; blob.push(m) } }
      if (blob.length > page.length) page = blob;
    }
    const corner = score => { let top = -Infinity, at = 0; for (const n of page) { const s = score(n % w, Math.floor(n / w)); if (s > top) { top = s; at = n } } return [(at % w + .5) / w, (Math.floor(at / w) + .5) / h] };
    const quad = [corner((x, y) => -x - y), corner((x, y) => x - y), corner((x, y) => x + y), corner((x, y) => y - x)];
    const area = Math.abs(quad.reduce((sum, [x, y], n) => { const [nx, ny] = quad[(n + 1) % 4]; return sum + x * ny - nx * y }, 0)) / 2;
    return area > .2 && page.length / light.length > area * .75 ? quad : null;
  }

  // Flattens the four-cornered area of `source` into a straight rectangle, at most `maxSide` pixels long.
  function straighten(source, quad, maxSide) {
    const [p0, p1, p2, p3] = quad.map(([x, y]) => [x * source.width, y * source.height]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let w = Math.max(dist(p0, p1), dist(p3, p2)), h = Math.max(dist(p0, p3), dist(p1, p2)); const k = Math.min(1, maxSide / Math.max(w, h)); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
    const sx = p0[0] - p1[0] + p2[0] - p3[0], sy = p0[1] - p1[1] + p2[1] - p3[1], dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(det) < 1) throw Error('Drag the corners apart so they outline the page.');
    const g = (sx * dy2 - dx2 * sy) / det, q = (dx1 * sy - sx * dy1) / det, a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + q * p3[0], d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + q * p3[1];
    const from = source.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, source.width, source.height).data, sw = source.width, out = newCanvas(w, h), ctx = out.getContext('2d'), image = ctx.createImageData(w, h), to = image.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + .5) / w, v = (y + .5) / h, z = g * u + q * v + 1, fx = Math.max(0, Math.min(sw - 1.001, (a * u + b * v + p0[0]) / z - .5)), fy = Math.max(0, Math.min(source.height - 1.001, (d * u + e * v + p0[1]) / z - .5)), x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, n = (y0 * sw + x0) * 4, t = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) to[t + c] = (from[n + c] * (1 - tx) + from[n + 4 + c] * tx) * (1 - ty) + (from[n + sw * 4 + c] * (1 - tx) + from[n + sw * 4 + 4 + c] * tx) * ty;
      to[t + 3] = 255;
    }
    ctx.putImageData(image, 0, 0); return out;
  }

  // Deepens text and lifts the paper to white. `mono` also removes colour.
  function boostText(canvas, mono) {
    flattenLight(canvas, 16); const ctx = canvas.getContext('2d'), image = ctx.getImageData(0, 0, canvas.width, canvas.height), px = image.data, curve = v => Math.max(0, Math.min(255, (v - 70) * 255 / 155));
    for (let n = 0; n < px.length; n += 4) { if (mono) px[n] = px[n + 1] = px[n + 2] = curve(.2126 * px[n] + .7152 * px[n + 1] + .0722 * px[n + 2]); else for (let c = 0; c < 3; c++) px[n + c] = curve(px[n + c]) }
    ctx.putImageData(image, 0, 0); return canvas;
  }

  // Builds an uncompressed ZIP. The files inside are JPGs and PDFs, which are already compressed.
  function makeZip(files) {
    const crc = data => { let c = -1; for (const byte of data) { c ^= byte; for (let n = 0; n < 8; n++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0) } return (c ^ -1) >>> 0 }, pack = (...fields) => { const out = []; for (const [size, value] of fields) for (let n = 0; n < size; n++) out.push(Math.floor(value / 2 ** (8 * n)) & 255); return new Uint8Array(out) };
    const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, day = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate(), body = [], index = []; let at = 0, indexSize = 0;
    for (const { name, data } of files) {
      const label = new TextEncoder().encode(name), common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, day], [4, crc(data)], [4, data.length], [4, data.length], [2, label.length], [2, 0]], head = pack([4, 0x04034b50], ...common), entry = pack([4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]);
      body.push(head, label, data); index.push(entry, label); at += head.length + label.length + data.length; indexSize += entry.length + label.length;
    }
    return new Blob([...body, ...index, pack([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, indexSize], [4, at], [2, 0])], { type: 'application/zip' });
  }

  return { newCanvas, flattenLight, inkOnly, padJpeg, findPage, straighten, boostText, makeZip };
})();
