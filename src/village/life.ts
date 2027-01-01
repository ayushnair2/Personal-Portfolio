/* Small life outdoors: wind in the trees and grass, chimney smoke, petals, leaves or snow in the air, birds and butterflies, and fireflies on summer nights. The frames and their timing are the game's. */
import type { Box, Point, Village } from './data';
import { sky } from './light';
import type { Season } from './season';
import type { Kit, Standing, Thing } from './scene';

const any = (low: number, high: number) => low + Math.random() * (high - low);
const TREES = new Set(['oak', 'maple', 'pine', 'cherry', 'elm']);
/** What the wind moves. */
export const swaying = (name: string): Thing['sways'] => (TREES.has(name) ? 'tree' : name.startsWith('tuft') ? 'grass' : undefined);

type Pose = readonly [frame: number, ms: number];
const LOOK: Pose[] = [[0, 900], [2, 480], [0, 700]], PECK: Pose[] = [[2, 480], [3, 170], [4, 170], [3, 170], [4, 170], [3, 170], [0, 600]], FLY: Pose[] = [[6, 70], [7, 60], [8, 70], [7, 60]];
/** A bird that hops and pecks, and flies off when someone comes close. */
class Bird implements Standing {
  private poses = LOOK; private at = 0; private left = any(0, 900); private hop = 0; private lift = 0; private flip = Math.random() < 0.5;
  away = 0; flying = false;
  constructor(public x: number, public ground: number, private life: Life) {}
  get y() { return this.flying ? 9999 : this.ground; }

  step(dt: number, [x, y]: Point) {
    if (this.away > 0) { this.away -= dt; if (this.away <= 0) this.land(); return; }
    if (!this.flying && Math.hypot(this.x - x, this.ground - y) < 44) { this.flying = true; this.flip = this.x > x; this.poses = FLY; this.at = 0; this.left = FLY[0]![1]; }
    this.left -= dt * 1000;
    if (this.left <= 0) {
      if (++this.at >= this.poses.length) { this.at = 0; if (!this.flying) { this.poses = Math.random() < 0.55 ? PECK : LOOK; if (Math.random() < 0.4) { this.hop = 0.25; this.flip = Math.random() < 0.5; } } }
      this.left += this.poses[this.at]![1];
    }
    const way = this.flip ? 1 : -1;
    if (this.flying) { this.x += way * 90 * dt; this.lift += 34 * dt; if (!this.life.seen(this.x, this.ground - this.lift, 40)) { this.flying = false; this.away = any(12, 30); } }
    else if (this.hop > 0) { this.hop -= dt; const to = this.x + way * 18 * dt; if (this.life.open(to, this.ground)) this.x = to; }
  }
  /** Comes back somewhere out of sight. */
  private land() { const to = this.life.perch(); if (!to) { this.away = 5; return; } [this.x, this.ground] = to; this.lift = 0; this.poses = LOOK; this.at = 0; }

  draw = (cx: CanvasRenderingContext2D, d: number) => {
    if (this.away > 0 || !this.life.awake) return;
    const [bx, by] = this.life.box('bird'), frame = this.hop > 0 ? 1 : this.poses[this.at]![0], x = Math.round(this.x * d) / d, y = Math.round((this.ground - this.lift) * d) / d - (this.hop > 0 ? Math.round(Math.sin((this.hop / 0.25) * Math.PI) * 3) : 0);
    cx.fillStyle = 'rgba(0,0,0,.25)'; if (!this.flying) cx.fillRect(Math.round(this.x) - 4, Math.round(this.ground) - 1, 8, 2);
    cx.save(); cx.translate(x, y); if (this.flip) cx.scale(-1, 1); cx.drawImage(this.life.kit.sprites, bx + frame * 32, by, 32, 32, -16, -31, 32, 32); cx.restore();
  };
}

const FLAP = [0, 1, 2, 3, 2, 1];
interface Butterfly { home: Point; x: number; y: number; dx: number; dy: number; kind: number; phase: number }
interface Firefly { home: Point; x: number; y: number; dx: number; dy: number; far: number }
interface Speck { x: number; y: number; dx: number; dy: number; phase: number; pace: number }
interface Puff { x: number; y: number; age: number }
/** The light round a firefly: the game's small lamp light with the purple taken out, which leaves green. */
const GLOW = 25;
function glow() {
  const c = document.createElement('canvas'), cx = c.getContext('2d')!; c.width = c.height = GLOW * 2;
  const cone = cx.createRadialGradient(GLOW, GLOW, 0, GLOW, GLOW, GLOW); cone.addColorStop(0, 'rgba(110,180,60,.34)'); cone.addColorStop(1, 'rgba(110,180,60,0)');
  cx.fillStyle = cone; cx.fillRect(0, 0, GLOW * 2, GLOW * 2); return c;
}
/** How long a puff of smoke lasts, in seconds. */
const PUFF = 6.2;

export class Life {
  readonly birds: Bird[];
  private butterflies: Butterfly[];
  private fireflies: Firefly[];
  private glow?: HTMLCanvasElement;
  private specks: Speck[] = [];
  private puffs: Puff[] = [];
  private next = 0;
  private time = 0;
  private view: Box = [0, 0, 480, 300];
  private grass: { t: Thing; push: number; way: number }[] = [];
  private brushed = new Map<Thing, { push: number; way: number }>();

  /** `open` says whether a bird can stand somewhere. */
  constructor(private v: Village, readonly kit: Kit, private season: () => Season, private wet: () => boolean, readonly open: (x: number, y: number) => boolean) {
    const spots = [...v.perches].sort(() => Math.random() - 0.5);
    this.birds = spots.slice(0, 7).map(([x, y]) => new Bird(x, y, this));
    this.butterflies = spots.slice(7, 13).map(([x, y], i) => ({ home: [x, y - 14], x, y: y - 14, dx: 0, dy: 0, kind: i % 3, phase: Math.random() }));
    this.fireflies = spots.slice(0, 30).map(([x, y]) => ({ home: [x, y - 16], x, y: y - 16, dx: any(-15, 15), dy: any(-15, 15), far: any(20, GLOW) }));
    for (let i = 0; i < 40; i++) this.specks.push({ x: any(0, 900), y: any(0, 600), dx: -any(6, 22), dy: any(8, 18), phase: any(0, 11), pace: any(6, 10) });
  }
  box(name: string) { return this.v.boxes[name]!; }
  /** Birds and butterflies are out by day only, and not in the rain. */
  get awake() { return sky() !== 'night' && !this.wet(); }
  seen(x: number, y: number, more = 0) { const [a, b, w, h] = this.view; return x > a - more && x < a + w + more && y > b - more && y < b + h + more; }
  perch(): Point | undefined { const free = this.v.perches.filter(([x, y]) => !this.seen(x, y, 24) && !this.birds.some((b) => b.x === x)); return free[Math.floor(Math.random() * free.length)]; }

  /** The grass someone walks through is pushed aside and swings back. */
  watch(things: Thing[]) { this.grass = things.filter((t) => t.sways === 'grass').map((t) => ({ t, push: 0, way: 1 })); this.brushed.clear(); for (const g of this.grass) this.brushed.set(g.t, g); }

  step(dt: number, at: Point, walking: boolean) {
    this.time += dt; const awake = this.awake;
    for (const bird of this.birds) bird.step(dt, awake ? at : [-999, -999]);
    for (const g of this.grass) {
      if (g.push > 0) g.push = Math.max(0, g.push - dt * 1.4);
      if (walking && Math.abs(g.t.x + 7 - at[0]) < 10 && Math.abs(g.t.base - at[1]) < 9 && g.push < 0.8) { g.push = 1; g.way = g.t.x + 7 < at[0] ? -1 : 1; }
    }
    if (this.fluttering) for (const b of this.butterflies) {
      if (Math.random() < dt * 2.5) { b.dx = any(-26, 26) + (b.home[0] - b.x) * 0.5; b.dy = any(-20, 20) + (b.home[1] - b.y) * 0.6; }
      b.x += b.dx * dt; b.y += b.dy * dt; b.phase += dt;
    }
    if (this.glowing) for (const f of this.fireflies) { // the game nudges each one a little, 60 times a second, and never lets it pass 15 pixels a second
      const nudge = 6 * Math.sqrt(dt * 60); for (const [way, at, from] of [['dx', f.x, f.home[0]], ['dy', f.y, f.home[1]]] as const) f[way] = Math.max(-15, Math.min(15, f[way] + any(-nudge, nudge) * 0.2 - (Math.abs(at - from) > 50 ? Math.sign(at - from) * 30 * dt : 0)));
      f.x += f.dx * dt; f.y += f.dy * dt;
    }
    for (const s of this.specks) { s.x += s.dx * dt; s.y += s.dy * dt; s.phase += s.pace * dt; }
    this.next -= dt; if (this.next <= 0) { this.next = 0.5; const now = this.season(); for (const [x, y, lit] of this.v.chimneys) if (lit.includes(now)) this.puffs.push({ x, y, age: 0 }); }
    for (const p of this.puffs) p.age += dt; while (this.puffs[0] && this.puffs[0].age > PUFF) this.puffs.shift();
  }
  private get fluttering() { const now = this.season(); return this.awake && (now === 'spring' || now === 'summer'); }

  private get glowing() { return this.season() === 'summer' && sky() === 'night' && !this.wet(); }

  /** How far the top of a tree or a tuft leans, in whole art pixels. Gusts cross the village from east to west. */
  lean = (t: Thing) => {
    const along = this.time + t.x / 110, gust = 0.45 + 0.55 * Math.sin(this.time * 0.31 + t.x / 420), wind = Math.sin(along * 1.7 + t.base) * gust;
    if (t.sways === 'tree') return Math.round(wind * 1.7);
    const g = this.brushed.get(t); return g && g.push > 0 ? Math.round(g.way * 4 * g.push * Math.cos((1 - g.push) * 9)) : Math.round(wind * 2.2);
  };

  /** What is in the air, over everything that stands. */
  over(cx: CanvasRenderingContext2D, view: Box) {
    this.view = view; const [ox, oy, w, h] = view, { sprites } = this.kit, smoke = this.box('smoke'), drift = this.box('drift'), fly = this.box('butterfly');
    for (const { x, y, age } of this.puffs) {
      const size = Math.round(10 * (0.5 + age * 0.3)), px = x + age * age * 0.9, py = y - age * 7.5; if (!this.seen(px, py, 30)) continue;
      cx.globalAlpha = 0.7 * (1 - age / PUFF); cx.drawImage(sprites, ...smoke, Math.round(px - size / 2), Math.round(py - size / 2), size, size);
    }
    cx.globalAlpha = 1;
    if (this.fluttering) for (const b of this.butterflies) if (this.seen(b.x, b.y, 16)) cx.drawImage(sprites, fly[0] + (b.kind * 4 + FLAP[Math.floor(b.phase / 0.075) % 6]!) * 16, fly[1], 16, 16, Math.round(b.x) - 8, Math.round(b.y) - 8, 16, 16);
    // a few specks for the size of the screen; each comes round again on the far side
    const n = Math.min(this.specks.length, Math.round((w * h) / 11000)), round = (at: number, size: number) => ((at % size) + size) % size, turning = this.season() !== 'winter';
    for (let i = 0; i < n; i++) { const s = this.specks[i]!; cx.drawImage(sprites, drift[0] + (turning ? Math.floor(s.phase) % 11 : i % 5) * 16, drift[1], 16, 16, Math.round(round(s.x - ox, w + 32) - 16 + ox), Math.round(round(s.y - oy, h + 32) - 16 + oy), 16, 16); }
  }

  /** Fireflies give their own light, so they come after the dark. Each is one white pixel, as in the game. */
  shine(cx: CanvasRenderingContext2D) {
    if (!this.glowing) return; const light = (this.glow ??= glow()); cx.fillStyle = '#fff';
    for (const { x, y, far } of this.fireflies) if (this.seen(x, y, far)) {
      const a = Math.round(x), b = Math.round(y), size = Math.round(far) * 2; cx.globalCompositeOperation = 'lighter'; cx.drawImage(light, a - size / 2, b - size / 2, size, size);
      cx.globalCompositeOperation = 'source-over'; cx.fillRect(a, b, 1, 1);
    }
  }
}
