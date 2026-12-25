/* Paints the village the way the game does: ground, water, banks and paving, then everything that stands up from back to front. */
(function () {
  'use strict';
  const V = window.VILLAGE, T = 16;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const load = (src) => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
  const unpack = (runs, n) => { const a = new Uint8Array(n); let i = 0, on = 0; for (const r of runs) { if (on) a.fill(1, i, i + r); i += r; on ^= 1; } return a; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false; return [c, cx]; };
  const solid = unpack(V.solid, V.gw * V.gh), wet = new Set(V.water.map(([x, y]) => y * V.cols + x));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  /** A wandering animal. It keeps to its own patch. */
  class Animal {
    constructor(kind, x, y, patch, swims) { Object.assign(this, { kind, x, y, patch, swims, way: pick(['left', 'right']), t: Math.random() * 9, wait: 1 + Math.random() * 3, go: 0 }); }
    free(x, y) {
      const [a, b, c, d] = this.patch; if (x < a || x > c || y < b || y > d) return false;
      if (this.swims) return wet.has(Math.floor(y / T) * V.cols + Math.floor((x - 7) / T)) && wet.has(Math.floor(y / T) * V.cols + Math.floor((x + 7) / T));
      const r = this.kind === 'cow' ? 10 : 5; return ![-r, 0, r].some((dx) => solid[Math.floor((y - 2) / V.cell) * V.gw + Math.floor((x + dx) / V.cell)]);
    }
    step(dt) {
      this.t += dt;
      if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { this.way = pick(['left', 'right', 'up', 'down']); this.go = 0.8 + Math.random() * 1.8; } return; }
      this.go -= dt;
      const s = (this.kind === 'cow' ? 12 : 15) * dt, x = this.x + ({ left: -s, right: s }[this.way] || 0), y = this.y + ({ up: -s, down: s }[this.way] || 0);
      if (this.go <= 0 || !this.free(x, y)) { this.wait = 1.5 + Math.random() * 4; this.go = 0; } else { this.x = x; this.y = y; }
    }
    draw(cx, img) {
      const a = V.animals[this.kind], flip = !(this.way in a.rows), row = a.rows[flip ? 'right' : this.way], [bx, by] = V.boxes[this.kind], f = this.go > 0 ? Math.floor((this.t * 1000) / a.ms) % a.frames : 0;
      const x = Math.round(this.x - a.w / 2), y = Math.round(this.y - a.h);
      if (flip) { cx.save(); cx.translate(x + a.w, y); cx.scale(-1, 1); cx.drawImage(img, bx + f * a.w, by + row * a.h, a.w, a.h, 0, 0, a.w, a.h); cx.restore(); }
      else cx.drawImage(img, bx + f * a.w, by + row * a.h, a.w, a.h, x, y, a.w, a.h);
    }
  }

  class World {
    static async load() {
      const [tiles, sprites, water, farmer] = await Promise.all(['tiles', 'sprites', 'water', 'farmer'].map((n) => load(`art/${n}.png`)));
      return new World(tiles, sprites, water, farmer);
    }
    constructor(tiles, sprites, water, farmer) {
      Object.assign(this, { sprites, water, farmer, time: 0 });
      const paint = (layers) => {
        const [c, cx] = canvas(V.w, V.h);
        for (const l of layers) l.forEach((n, i) => { if (n) cx.drawImage(tiles, ((n - 1) % V.tileCols) * T, Math.floor((n - 1) / V.tileCols) * T, T, T, (i % V.cols) * T, Math.floor(i / V.cols) * T, T, T); });
        return [c, cx];
      };
      [this.under] = paint(V.layers.slice(0, 1));
      const [top, tx] = paint(V.layers.slice(1)); this.over = top;
      const f = V.boxes.field; tx.drawImage(sprites, ...f, V.field[0], V.field[1], f[2], f[3]);
      for (const [name, x, y] of V.flats) tx.drawImage(sprites, ...V.boxes[name], x, y, V.boxes[name][2], V.boxes[name][3]);
      this.things = V.things.map(([name, x, y]) => ({ box: V.boxes[name], x, y, base: y + V.boxes[name][3] }));
      const yard = [205, 580, 310, 628], pond = [430, 540, 600, 616];
      this.animals = [new Animal('chicken', 240, 600, yard), new Animal('hen', 265, 615, yard), new Animal('chicken', 295, 596, yard),
        new Animal('cow', 150, 670, [100, 664, 190, 676]), new Animal('cow', 270, 670, [240, 655, 320, 676]), new Animal('duck', 470, 580, pond, true), new Animal('duck', 545, 600, pond, true)];
    }
    step(dt) { this.time += dt; for (const a of this.animals) a.step(dt); }
    /** Whole device pixels per art pixel, so nothing is ever smoothed. */
    fit(cv, w, h) {
      const dpr = devicePixelRatio || 1, want = Math.min(w, h * 1.4) < 700 ? V.scale.phone : V.scale.desktop, z = Math.max(1, Math.round((w >= 1800 ? want + 1 : want) * dpr)) / dpr;
      cv.width = Math.ceil(w / z); cv.height = Math.ceil(h / z); cv.style.width = `${cv.width * z}px`; cv.style.height = `${cv.height * z}px`;
      const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false; return { cx, z, w: cv.width, h: cv.height };
    }
    /** The camera follows a point and stops at the edges of the map. */
    camera(view, x, y) {
      const lim = (v, size, all) => (size >= all ? Math.round((all - size) / 2) : Math.max(0, Math.min(all - size, Math.round(v - size / 2))));
      return [lim(x, view.w, V.w), lim(y, view.h, V.h)];
    }
    draw(view, [ox, oy], who, glow) {
      const { cx, w, h } = view, still = reduce.matches; cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#0f3a2c'; cx.fillRect(0, 0, w, h); cx.translate(-ox, -oy);
      cx.drawImage(this.under, 0, 0);
      const f = still ? 0 : Math.floor(this.time * 5) % 10; cx.globalAlpha = 0.3;
      for (const [x, y] of V.wet) if (x * T + T > ox && x * T < ox + w && y * T + T > oy && y * T < oy + h) cx.drawImage(this.water, f * T, ((x + y) % 2) * 32, T, T, x * T, y * T, T, T);
      cx.globalAlpha = 1; cx.drawImage(this.over, 0, 0);
      // a tree or a building in front of the farmer turns see-through, as in the game
      const hides = (t) => who && t.base > who.y + 1 && t.box[3] > 90 && t.x + 6 < who.x - 5 && t.x + t.box[2] - 6 > who.x + 5 && t.y < who.y - 24 && t.base - 30 > who.y - 8;
      const all = this.things.filter((t) => t.x < ox + w && t.x + t.box[2] > ox && t.y < oy + h && t.base > oy).map((t) => [t.base, () => {
        if (hides(t)) cx.globalAlpha = 0.45; cx.drawImage(this.sprites, ...t.box, t.x, t.y, t.box[2], t.box[3]); cx.globalAlpha = 1;
      }]);
      for (const a of this.animals) all.push([a.y, () => a.draw(cx, this.sprites)]);
      if (who) all.push([who.y + 1, () => this.person(cx, who)]);
      all.sort((a, b) => a[0] - b[0]); for (const [, go] of all) go();
      for (const id in V.labels) {
        const b = V.boxes['label-' + id], [lx, ly] = V.labels[id], up = glow && glow.has(id) ? 2 : 0;
        cx.drawImage(this.sprites, ...b, Math.round(lx - b[2] / 2), ly - 9 - up, b[2], b[3]);
      }
    }
    person(cx, who) {
      const F = V.farmer, col = who.moving ? 1 + (Math.floor((who.walked / F.speed) * 1000 / F.ms) % F.frames) : 0, x = Math.round(who.x), y = Math.round(who.y);
      cx.fillStyle = 'rgba(0,0,0,.28)'; cx.fillRect(x - 5, y - 2, 10, 3); cx.fillRect(x - 4, y - 3, 8, 5);
      cx.drawImage(this.farmer, col * F.w, F.rows[who.facing] * F.h, F.w, F.h, x - 8, y - 31, F.w, F.h);
    }
  }
  /** One timer. It stops while the tab is hidden. */
  class Loop {
    constructor(frame) { this.frame = frame; this.id = 0; }
    get running() { return this.id !== 0; }
    start() {
      if (this.id || document.hidden) return; let last = performance.now();
      const tick = (now) => { this.id = requestAnimationFrame(tick); const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; this.frame(dt); };
      this.id = requestAnimationFrame(tick);
    }
    stop() { cancelAnimationFrame(this.id); this.id = 0; }
  }
  window.Valley = { V, World, Loop, solid, calm: () => reduce.matches, onCalm: (fn) => reduce.addEventListener('change', fn) };
})();
