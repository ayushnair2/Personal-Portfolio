/* Where feet can go: collision and route finding on a grid of small cells. */
import type { Box, Land, Point } from './data';

/** Half the width of the feet, and how far they reach above the ground line. */
const FEET = { x: 5, up: 6 };

/** A small heap: the cheapest entry always comes out first. */
class Heap {
  private items: [number, number][] = [];
  get size() { return this.items.length; }
  add(cost: number, value: number) {
    const h = this.items, entry: [number, number] = [cost, value]; let i = h.push(entry) - 1;
    while (i) { const p = (i - 1) >> 1; if (h[p]![0] <= cost) break; h[i] = h[p]!; i = p; }
    h[i] = entry;
  }
  take(): number {
    const h = this.items, top = h[0]![1], last = h.pop()!, n = h.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1; if (c >= n) break;
      if (c + 1 < n && h[c + 1]![0] < h[c]![0]) c++;
      if (h[c]![0] >= last[0]) break;
      h[i] = h[c]!; i = c;
    }
    h[i] = last; return top;
  }
}

export class Ground {
  readonly solid: Uint8Array;
  /** ground that joins up with the start */
  readonly reach: Uint8Array;
  private water: Set<number>;
  /** the ground without anyone on it, and who is standing where */
  private bare: { solid: Uint8Array; reach: Uint8Array };
  private held = new Map<object, Box>();

  constructor(private v: Land) {
    const size = v.gw * v.gh; this.solid = new Uint8Array(size); this.reach = new Uint8Array(size);
    let i = 0, on = false; for (const run of v.solid) { if (on) this.solid.fill(1, i, i + run); i += run; on = !on; }
    this.water = new Set((v.water ?? []).map(([x, y]) => y * v.cols! + x));

    const open = new Uint8Array(size); let start = 0, best = Infinity;
    for (let c = 0; c < size; c++) {
      const [x, y] = this.middle(c); if (this.hits(x, y)) continue;
      open[c] = 1; const d = Math.hypot(x - v.spawn[0], y - v.spawn[1]); if (d < best) { best = d; start = c; }
    }
    const todo = [start]; this.reach[start] = 1;
    while (todo.length) { const c = todo.pop()!; for (const n of [c - 1, c + 1, c - v.gw, c + v.gw]) if (open[n] && !this.reach[n]) { this.reach[n] = 1; todo.push(n); } }
    this.bare = { solid: this.solid.slice(), reach: this.reach.slice() };
  }

  /** Someone stands here from now on, or leaves with null. Nobody can walk through them, and routes go round. */
  hold(who: object, box: Box | null) {
    const was = this.held.get(who); if (box) this.held.set(who, box); else this.held.delete(who);
    if (was) this.around(was, 0, (c) => { this.solid[c] = this.bare.solid[c]!; });
    for (const b of this.held.values()) this.around(b, 0, (c) => { this.solid[c] = 1; });
    for (const b of [was, box]) if (b) this.around(b, 3, (c) => { this.reach[c] = this.bare.reach[c]! && !this.hits(...this.middle(c)) ? 1 : 0; });
  }
  private around([x, y, w, h]: Box, more: number, run: (cell: number) => void) { const { cell, gw, gh } = this.v; for (let b = Math.max(0, Math.floor(y / cell) - more); b < Math.min(gh, Math.ceil((y + h) / cell) + more); b++) for (let a = Math.max(0, Math.floor(x / cell) - more); a < Math.min(gw, Math.ceil((x + w) / cell) + more); a++) run(b * gw + a); }

  /** The middle of a cell. */
  middle(c: number): Point { const { gw, cell } = this.v; return [(c % gw) * cell + 2, Math.floor(c / gw) * cell + 2]; }
  isSolid(x: number, y: number) { const { gw, cell } = this.v; return this.solid[Math.floor(y / cell) * gw + Math.floor(x / cell)] === 1; }
  isWater(x: number, y: number) { return this.water.has(Math.floor(y / 16) * (this.v.cols ?? 0) + Math.floor(x / 16)); }

  /** Would feet at this spot touch something solid? */
  hits(x: number, y: number) {
    const { gw, gh, cell } = this.v, x0 = Math.floor((x - FEET.x) / cell), x1 = Math.floor((x + FEET.x - 0.01) / cell), y0 = Math.floor((y - FEET.up) / cell), y1 = Math.floor((y - 0.01) / cell);
    for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) if (a < 0 || b < 0 || a >= gw || b >= gh || this.solid[b * gw + a]) return true;
    return false;
  }

  /** How far feet can really go sideways, or up and down, when they want to go this far. They stop right against a wall, whatever the frame rate. */
  along(x: number, y: number, want: number) { return this.until(want, (d) => this.hits(x + d, y), want > 0 ? x + FEET.x : x - FEET.x); }
  up(x: number, y: number, want: number) { return this.until(want, (d) => this.hits(x, y + d), want > 0 ? y : y - FEET.up); }
  private until(want: number, blocked: (d: number) => boolean, edge: number) {
    if (!want || !blocked(want)) return want;
    const { cell } = this.v, way = Math.sign(want);
    for (let line = way > 0 ? Math.floor((edge + want) / cell) : Math.ceil((edge + want) / cell); (line * cell - edge) * way > 0; line -= way) { const d = line * cell - edge; if (!blocked(d)) return d; }
    return 0;
  }

  private nearest([x, y]: Point) {
    let found = 0, best = Infinity;
    for (let c = 0; c < this.reach.length; c++) if (this.reach[c]) { const [a, b] = this.middle(c), d = (a - x) ** 2 + (b - y) ** 2; if (d < best) { best = d; found = c; } }
    return found;
  }

  /** Exact: looks once between every pair of cell edges that the feet cross on the way. */
  private clear([ax, ay]: Point, [bx, by]: Point) {
    const { cell } = this.v, cuts = [0, 1];
    const edges = (from: number, move: number) => { if (move) for (let k = Math.ceil(Math.min(from, from + move) / cell); k * cell <= Math.max(from, from + move); k++) cuts.push((k * cell - from) / move); };
    for (const o of [-FEET.x, FEET.x - 0.01]) edges(ax + o, bx - ax);
    for (const o of [-FEET.up, -0.01]) edges(ay + o, by - ay);
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const t = (cuts[i]! + cuts[i - 1]!) / 2;
      if (cuts[i]! - cuts[i - 1]! > 1e-7 && this.hits(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  }

  /** The way to the closest reachable spot, as straight lines. */
  route(from: Point, to: Point): Point[] {
    const { gw, cell } = this.v, size = this.reach.length, s = this.nearest(from), t = this.nearest(to), goal = this.middle(t);
    const prev = new Int32Array(size).fill(-1), cost = new Float32Array(size).fill(1e9), done = new Uint8Array(size), todo = new Heap();
    cost[s] = 0; todo.add(0, s);
    while (todo.size) {
      const at = todo.take(); if (at === t) break; if (done[at]) continue; done[at] = 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
        const n = at + dx + dy * gw; if (!this.reach[n] || (dx && dy && (!this.reach[at + dx] || !this.reach[at + dy * gw]))) continue;
        const c = cost[at]! + (dx && dy ? 1.42 : 1); if (c >= cost[n]!) continue;
        cost[n] = c; prev[n] = at; const [x, y] = this.middle(n); todo.add(c + Math.hypot(x - goal[0], y - goal[1]) / cell, n);
      }
    }
    const cells: Point[] = []; for (let c = t; c !== -1; c = prev[c]!) { cells.unshift(this.middle(c)); if (c === s) break; }
    const out: Point[] = []; let here = from;
    for (let i = 0; i < cells.length;) { let j = cells.length - 1; while (j > i && !this.clear(here, cells[j]!)) j--; here = cells[j]!; out.push(here); i = j + 1; }
    return out;
  }
}
