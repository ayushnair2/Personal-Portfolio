/* The farmer's feet: collision, route finding and walking. */
(function () {
  'use strict';
  const { V, solid } = window.Valley, C = V.cell, GW = V.gw, GH = V.gh;
  const FEET = { x: 5, up: 6 }; // half width, and height above the ground line
  function hits(x, y) {
    const x0 = Math.floor((x - FEET.x) / C), x1 = Math.floor((x + FEET.x - 0.01) / C), y0 = Math.floor((y - FEET.up) / C), y1 = Math.floor((y - 0.01) / C);
    for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) if (a < 0 || b < 0 || a >= GW || b >= GH || solid[b * GW + a]) return true;
    return false;
  }
  const mid = (i) => [(i % GW) * C + 2, Math.floor(i / GW) * C + 2];
  const open = new Uint8Array(GW * GH), reach = new Uint8Array(GW * GH);
  for (let i = 0; i < open.length; i++) { const [x, y] = mid(i); open[i] = hits(x, y) ? 0 : 1; }
  { // only ground that joins up with the start counts as walkable
    let best = 0, bd = 1e9; for (let i = 0; i < open.length; i++) if (open[i]) { const [x, y] = mid(i), d = Math.hypot(x - V.spawn[0], y - V.spawn[1]); if (d < bd) { bd = d; best = i; } }
    const todo = [best]; reach[best] = 1;
    while (todo.length) { const i = todo.pop(); for (const n of [i - 1, i + 1, i - GW, i + GW]) if (open[n] && !reach[n]) { reach[n] = 1; todo.push(n); } }
  }
  const nearest = (x, y) => { let b = -1, bd = 1e9; for (let i = 0; i < reach.length; i++) if (reach[i]) { const [a, c] = mid(i), d = (a - x) ** 2 + (c - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  // exact: look once between every pair of cell edges that the feet cross on the way
  function clear([ax, ay], [bx, by]) {
    const cuts = [0, 1], edge = (from, by) => { if (!by) return; for (let k = Math.ceil(Math.min(from, from + by) / C); k * C <= Math.max(from, from + by); k++) cuts.push((k * C - from) / by); };
    for (const o of [-FEET.x, FEET.x - 0.01]) edge(ax + o, bx - ax); for (const o of [-FEET.up, -0.01]) edge(ay + o, by - ay);
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) { const t = (cuts[i] + cuts[i - 1]) / 2; if (cuts[i] - cuts[i - 1] > 1e-7 && hits(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; }
    return true;
  }
  // a small heap: the cheapest cell is always first
  function add(h, e) { let i = h.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= e[0]) break; h[i] = h[p]; i = p; } h[i] = e; }
  function take(h) {
    const top = h[0][1], e = h.pop(), n = h.length; if (!n) return top; let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && h[c + 1][0] < h[c][0]) c++; if (h[c][0] >= e[0]) break; h[i] = h[c]; i = c; }
    h[i] = e; return top;
  }
  function route(from, to) {
    const s = nearest(...from), t = nearest(...to), prev = new Int32Array(reach.length).fill(-1), cost = new Float32Array(reach.length).fill(1e9), goal = mid(t), todo = [[0, s]], done = new Uint8Array(reach.length); cost[s] = 0;
    while (todo.length) {
      const at = take(todo); if (at === t) break; if (done[at]) continue; done[at] = 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const n = at + dx + dy * GW; if (!reach[n] || (dx && dy && (!reach[at + dx] || !reach[at + dy * GW]))) continue;
        const c = cost[at] + (dx && dy ? 1.42 : 1); if (c < cost[n]) { cost[n] = c; prev[n] = at; const [x, y] = mid(n); add(todo, [c + Math.hypot(x - goal[0], y - goal[1]) / C, n]); }
      }
    }
    const cells = []; for (let i = t; i !== -1; i = prev[i]) { cells.unshift(mid(i)); if (i === s) break; }
    const out = []; let here = from;
    for (let i = 0; i < cells.length;) { let j = cells.length - 1; while (j > i && !clear(here, cells[j])) j--; out.push(cells[j]); here = cells[j]; i = j + 1; }
    return out;
  }
  class Farmer {
    constructor(x, y) { Object.assign(this, { x, y, facing: 'down', moving: false, walked: 0, path: [] }); }
    halt() { this.path = []; this.moving = false; }
    go(dx, dy) {
      if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
      this.x += dx; this.y += dy; this.walked += Math.hypot(dx, dy); this.moving = true;
      if (Math.abs(dx) > Math.abs(dy) * 0.9) this.facing = dx < 0 ? 'left' : 'right'; else this.facing = dy < 0 ? 'up' : 'down';
    }
    /** Held keys win over a route. True when a route has just ended. */
    step(dt, keys) {
      const dx = keys.has('right') - keys.has('left'), dy = keys.has('down') - keys.has('up'), far = V.farmer.speed * dt; this.moving = false;
      if (dx || dy) { this.path = []; this.push(dx, dy, far); if (!this.moving) this.facing = dx ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'; return false; }
      if (!this.path.length) return false;
      let left = far;
      while (left > 0 && this.path.length) { const [x, y] = this.path[0], ex = x - this.x, ey = y - this.y, d = Math.hypot(ex, ey), g = Math.min(left, d); if (d > 0.001) this.go((ex / d) * g, (ey / d) * g); if (d <= left) { this.x = x; this.y = y; this.path.shift(); } left -= g; }
      this.moving = true; return !this.path.length;
    }
    push(dx, dy, far) {
      const d = dx && dy ? far * Math.SQRT1_2 : far, mx = dx && !hits(this.x + dx * d, this.y) ? dx * d : 0, my = dy && !hits(this.x + mx, this.y + dy * d) ? dy * d : 0;
      if (mx || my) { this.go(mx, my); return; }
      for (const s of [1, -1]) { // slip round a corner instead of catching on it
        if (dx && !dy && !hits(this.x + dx * 3, this.y + s * 6) && !hits(this.x, this.y + s * d)) { this.go(0, s * d); return; }
        if (dy && !dx && !hits(this.x + s * 6, this.y + dy * 3) && !hits(this.x + s * d, this.y)) { this.go(s * d, 0); return; }
      }
    }
  }
  Object.assign(window.Valley, { hits, route, Farmer, reach, wet: new Set(V.water.map(([x, y]) => y * V.cols + x)) });
})();
