// <dot-flower src="gladiolus.png"> — turns a flower photo (on a dark background) into an animated
// dot-matrix. Each bloom sways from its stem, each petal flutters on its own, the cursor pushes dots.
// Usage: <script src="dot-flower.js"></script>  <dot-flower src="gladiolus.png" style="width:100%;height:800px"></dot-flower>
class DotFlower extends HTMLElement {
  connectedCallback() {
    this.style.display = 'block'; this.style.position = 'relative';     this.c = document.createElement('canvas');
    this.c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    this.appendChild(this.c); this.ctx = this.c.getContext('2d');
    this.m = { x: -999, y: -999, a: 0 };
    this.addEventListener('pointermove', e => { const b = this.c.getBoundingClientRect(); this.m.x = e.clientX - b.left; this.m.y = e.clientY - b.top; });
    this.addEventListener('pointerleave', () => { this.m.x = this.m.y = -999; });
    this.img = new Image(); this.img.onload = () => this.build(); this.img.src = this.getAttribute('src');
    this.ro = new ResizeObserver(() => this.build()); this.ro.observe(this);
    this.t0 = performance.now(); this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
  }
  disconnectedCallback() { cancelAnimationFrame(this.raf); this.ro.disconnect(); }
  rnd(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  build() {
    const r = this.getBoundingClientRect(), img = this.img;
    if (!r.width || !img.complete || !img.naturalWidth) return;
    this.w = r.width; this.h = r.height; const dpr = Math.min(2, devicePixelRatio || 1);
    this.c.width = this.w * dpr; this.c.height = this.h * dpr; this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const W = this.w, H = this.h, sp = 3; // sp = dot spacing in px
    const crop = { x: 30, y: 20, w: 770, h: img.naturalHeight - 20 };
    const k = Math.min((W - 16) / crop.w, (H - 8) / crop.h), dw = crop.w * k, dh = crop.h * k, ox = (W - dw) / 2, oy = (H - dh) / 2;
    const cols = Math.ceil(W / sp), rows = Math.ceil(H / sp);
    const oc = document.createElement('canvas'); oc.width = cols; oc.height = rows;
    const o = oc.getContext('2d', { willReadFrequently: true });
    o.fillStyle = '#000'; o.fillRect(0, 0, cols, rows);
    o.drawImage(img, crop.x, crop.y, crop.w, crop.h, ox / sp, oy / sp, dw / sp, dh / sp);
    const px = o.getImageData(0, 0, cols, rows).data, dots = [];
    const mix = (a, b, t) => a.map((v, j) => Math.round(v + (b[j] - v) * t));
    const lum = q => (0.299 * px[q] + 0.587 * px[q + 1] + 0.114 * px[q + 2]) / 255;
    const Lg = (i, j) => (i < 0 || j < 0 || i >= cols || j >= rows) ? 0 : lum((j * cols + i) * 4);

    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const q = (j * cols + i) * 4, R = px[q], G = px[q + 1], B = px[q + 2];
      const stem = G > B + 20 && G > R * 0.85 && G > 40;
      const cut = stem ? 0.04 : 0.22;
      let l = (lum(q) - cut) / (1 - cut); if (l <= 0.02) continue; l = Math.min(1, l);
      if (stem) l = Math.max(l, 0.7);
      const edge = Math.min(1, Math.hypot(Lg(i + 1, j) - Lg(i - 1, j), Lg(i, j + 1) - Lg(i, j - 1)) * 4);
      const mx = Math.max(R, G, B) || 1;
      let col = stem ? [88 + (R - G) * 0.3 | 0, 132, 58] : [R, G, B].map(v => Math.round(v / mx * 255));
      if (!stem) {
        col = mix(mix(col, [242, 120, 60], 0.35), [196, 74, 28], Math.max(0, (l - 0.4) / 0.6) * 0.75);
        col = mix(col, [120, 38, 14], edge * 0.6);
      }
      const x = i * sp + sp / 2, y = j * sp + sp / 2, c = `rgb(${col.join(',')})`;
      dots.push({ stem, x: x + (this.rnd(q + 1) - 0.5) * sp * 0.35, y: y + (this.rnd(q + 2) - 0.5) * sp * 0.35, col: c,
        s: (0.3 + Math.pow(l, 0.6) * 0.85 + edge * 0.25) * (0.88 + this.rnd(q + 3) * 0.24), ph: this.rnd(q) * 6.28 });
      if (!stem && l < 0.3 && edge > 0.25 && this.rnd(q + 4) > 0.7)
        dots.push({ spore: true, x, y, col: c, s: 0.4 + this.rnd(q + 5) * 0.5, ph: this.rnd(q + 6) * 6.28, sp2: 0.04 + this.rnd(q + 7) * 0.08 });
    }

    // Blooms: [centerX, centerY, pivotX, pivotY] in source-image pixels (pivot = where it joins the stem)
    const toC = (x, y) => [ox + (x - crop.x) * k, oy + (y - crop.y) * k];
    const F = [[300, 370, 410, 500], [545, 640, 420, 760], [210, 920, 340, 1000], [590, 1080, 430, 1230], [530, 190, 460, 330], [360, 120, 390, 250]].map((a, i) => {
      const [cx, cy] = toC(a[0], a[1]), [px2, py] = toC(a[2], a[3]);
      return { cx, cy, px: px2, py, ph: i * 1.7, petals: [0, 1, 2, 3, 4, 5].map(j => ({ ph: this.rnd(i * 10 + j) * 6.28, f: 0.7 + this.rnd(i * 10 + j + 5) * 0.6 })) };
    });
    const lim = 260 * k;
    for (const d of dots) {
      if (d.stem || d.spore) continue;
      let b = -1, bd = 1e9;
      F.forEach((f, i) => { const dd = Math.hypot(d.x - f.cx, d.y - f.cy); if (dd < bd) { bd = dd; b = i; } });
      if (bd < lim) { const f = F[b]; d.f = b; d.r = Math.min(1, bd / (lim * 0.75)); d.pa = ((Math.atan2(d.y - f.cy, d.x - f.cx) + Math.PI + f.ph) / (Math.PI * 2) * 6) % 6; }
    }
    this.flowers = F;

    let sx = 0, sy = 0, n = 0; for (const d of dots) if (!d.spore) { sx += d.x; sy += d.y; n++; }
    const fcx = sx / n, fcy = sy / n;
    for (const d of dots) if (d.spore) { const a = Math.atan2(d.y - fcy, d.x - fcx); d.vx = Math.cos(a) + 0.8; d.vy = Math.sin(a) * 0.7 - 0.3; }
    this.dots = dots; this.sp = sp;
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.dots) return;
    const ctx = this.ctx, t = (now - this.t0) / 2200, { x: mx, y: my } = this.m, sp = this.sp; // raise 2200 = slower
    ctx.clearRect(0, 0, this.w, this.h);
    this.m.a += ((mx > -900 ? 1 : 0) - this.m.a) * 0.08;
    const sway = y => { const hf = Math.max(0, (this.h - y) / this.h); return Math.sin(t * 0.4 - hf * 0.6) * 7 * Math.pow(hf, 1.6); };
    const sm = (a, b, v) => { const q = Math.max(0, Math.min(1, (v - a) / (b - a))); return q * q * (3 - 2 * q); };

    for (const d of this.dots) {
      let x = d.x, y = d.y, s = d.s * (0.9 + 0.1 * Math.sin(t * 1.6 + d.ph));
      if (d.spore) {
        const p = (t * d.sp2 * 0.6 + d.ph / 6.28) % 1, gust = 1 + 0.5 * Math.sin(t * 0.45);
        x += d.vx * p * 70 * gust + Math.sin(t * 1.3 + d.ph) * 4; y += d.vy * p * 60 + Math.cos(t * 1.1 + d.ph) * 3; s *= 1 - p;
        if (s < 0.08) continue;
      }
      const sw = sway(d.y); x += sw;
      if (d.f !== undefined) {
        // petal flutter around bloom center, then bloom sway around its pivot
        const f = this.flowers[d.f], P = f.petals, j = Math.floor(d.pa), fr = d.pa - j;
        const A = i => { const p = P[(i + 6) % 6]; return Math.sin(t * 0.9 * p.f + p.ph) * 0.14; };
        const Rr = i => { const p = P[(i + 6) % 6]; return Math.sin(t * 0.7 * p.f + p.ph + 1.3); };
        const mixv = fn => fr >= 0.5 ? fn(j) + (fn(j + 1) - fn(j)) * sm(0.7, 1.3, fr) : fn(j - 1) + (fn(j) - fn(j - 1)) * sm(-0.3, 0.3, fr);
        const pa = mixv(A) * d.r, pr = mixv(Rr) * d.r * 5;
        let rx = d.x - f.cx, ry = d.y - f.cy; const rl = Math.hypot(rx, ry) || 1;
        const nx = f.cx + rx * Math.cos(pa) - ry * Math.sin(pa) + rx / rl * pr, ny = f.cy + rx * Math.sin(pa) + ry * Math.cos(pa) + ry / rl * pr;
        const fa = Math.sin(t * 0.55 + f.ph) * 0.05 + Math.sin(t * 0.31 + f.ph * 2) * 0.03;
        rx = nx - f.px; ry = ny - f.py;
        x = f.px + rx * Math.cos(fa) - ry * Math.sin(fa) + sw; y = f.py + rx * Math.sin(fa) + ry * Math.cos(fa) + (y - d.y);
      }
      if (this.m.a > 0.01) {
        const dx = x - mx, dy = y - my, dist = Math.hypot(dx, dy);
        if (dist < 45) { const f = (1 - dist / 45) * this.m.a; x += dx / (dist || 1) * f * 8; y += dy / (dist || 1) * f * 8; s = Math.min(1.6, s + f * 0.9); }
      }
      const arm = s * sp * 0.5, th = Math.max(0.8, s * 1.1);
      ctx.fillStyle = d.col;
      ctx.fillRect(x - arm, y - th / 2, arm * 2, th);
      ctx.fillRect(x - th / 2, y - arm, th, arm * 2);
    }
  }
}
if (!customElements.get('dot-flower')) customElements.define('dot-flower', DotFlower);
