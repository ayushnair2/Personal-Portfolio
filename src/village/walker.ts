/* Someone on foot: held keys, or a route to follow. */
import type { FarmerSheet, Point, Way } from './data';
import type { Ground } from './ground';

/** The longest step taken at once, in art pixels: one frame at 60 a second. Slower screens take several, so everyone meets the same walls and gaps. */
const STRIDE = 80 / 60;

export class Walker {
  facing: Way = 'down';
  moving = false;
  /** how far since the last stop, in art pixels */
  walked = 0;
  path: Point[] = [];
  /** how much faster than usual they follow a route */
  hurry = 1;
  /** how much faster than usual they go at all, as in a run */
  pace = 1;
  /** what they look like, laid out like farmer.png. Without one they look like the site's owner. */
  sheet?: CanvasImageSource;
  constructor(public x: number, public y: number, public ground: Ground, private speed: number) {}

  get at(): Point { return [this.x, this.y]; }
  halt() { this.path = []; this.moving = false; }

  /** The frame to show and how far it lifts. It follows the distance covered, so the feet never slide. */
  pose(run: FarmerSheet['run']): readonly [frame: number, lift: number] {
    if (!this.moving) return [0, 0];
    const steps = run[this.facing]; let all = 0; for (const s of steps) all += s[1];
    let t = ((this.walked / this.speed) * 1000 + steps[0]![1]) % all; // a run starts on the first step, not on the standing frame
    for (const [frame, ms, lift] of steps) { if (t < ms) return [frame, lift]; t -= ms; }
    return [0, 0];
  }

  private go(dx: number, dy: number) { if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return; this.x += dx; this.y += dy; this.walked += Math.hypot(dx, dy); this.moving = true; }

  /** Held keys win over a route. True when a route has just ended. */
  step(dt: number, keys: ReadonlySet<Way>): boolean {
    const dx = Number(keys.has('right')) - Number(keys.has('left')), dy = Number(keys.has('down')) - Number(keys.has('up'));
    let left = this.speed * this.pace * dt; if (!this.moving) this.walked = 0; this.moving = false;
    if (dx || dy) {
      this.path = []; this.facing = dx ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'; // the side view wins on a diagonal, as in the game
      for (const n = Math.max(1, Math.round(left / STRIDE)), piece = left / n; left > 1e-9; left -= piece) this.push(dx, dy, piece);
      return false;
    }
    if (!this.path.length) return false;
    left *= this.hurry;
    if (this.blocked(left)) this.path = this.ground.route(this.at, this.path.at(-1)!); // a villager has stopped on the way since it was planned, so go round
    while (left > 0 && this.path.length) {
      const [x, y] = this.path[0]!, ex = x - this.x, ey = y - this.y, d = Math.hypot(ex, ey), g = Math.min(left, d);
      if (d > 0.001) { this.go((ex / d) * g, (ey / d) * g); this.facing = Math.abs(ex) > Math.abs(ey) * 0.9 ? (ex < 0 ? 'left' : 'right') : ey < 0 ? 'up' : 'down'; }
      if (d <= left) { this.x = x; this.y = y; this.path.shift(); }
      left -= g;
    }
    this.moving = true; return !this.path.length;
  }

  /** Would the next step along the route walk into someone? */
  private blocked(far: number) {
    const [x, y] = this.path[0]!, ex = x - this.x, ey = y - this.y, part = Math.min(1, far / (Math.hypot(ex, ey) || 1));
    return this.ground.hits(this.x + ex * part, this.y + ey * part) && !this.ground.hits(this.x, this.y);
  }

  private push(dx: number, dy: number, far: number) {
    const { ground } = this, d = dx && dy ? far * Math.SQRT1_2 : far;
    const mx = ground.along(this.x, this.y, dx * d), my = ground.up(this.x + mx, this.y, dy * d);
    if (Math.abs(mx) > 1e-6 || Math.abs(my) > 1e-6) { this.go(mx, my); return; }
    for (const s of [6, -6, 2, -2]) { // slip round a corner, or into a narrow gap, instead of catching on it
      if (dx && !dy && !ground.hits(this.x + dx * 3, this.y + s)) { const slip = ground.up(this.x, this.y, Math.sign(s) * d); if (slip) { this.go(0, slip); return; } }
      if (dy && !dx && !ground.hits(this.x + s, this.y + dy * 3)) { const slip = ground.along(this.x, this.y, Math.sign(s) * d); if (slip) { this.go(slip, 0); return; } }
    }
  }
}
