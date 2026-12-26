/* Someone on foot: held keys, or a route to follow. */
import type { Point, Way } from './data';
import type { Ground } from './ground';

export class Walker {
  facing: Way = 'down';
  moving = false;
  walked = 0;
  path: Point[] = [];
  /** what they look like, laid out like farmer.png. Without one they look like the site's owner. */
  sheet?: CanvasImageSource;
  constructor(public x: number, public y: number, public ground: Ground, private speed: number) {}

  get at(): Point { return [this.x, this.y]; }
  halt() { this.path = []; this.moving = false; }

  private go(dx: number, dy: number) {
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
    this.x += dx; this.y += dy; this.walked += Math.hypot(dx, dy); this.moving = true;
    if (Math.abs(dx) > Math.abs(dy) * 0.9) this.facing = dx < 0 ? 'left' : 'right'; else this.facing = dy < 0 ? 'up' : 'down';
  }

  /** Held keys win over a route. True when a route has just ended. */
  step(dt: number, keys: ReadonlySet<Way>): boolean {
    const dx = Number(keys.has('right')) - Number(keys.has('left')), dy = Number(keys.has('down')) - Number(keys.has('up'));
    let left = this.speed * dt; this.moving = false;
    if (dx || dy) {
      this.path = []; this.push(dx, dy, left);
      if (!this.moving) this.facing = dx ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      return false;
    }
    if (!this.path.length) return false;
    while (left > 0 && this.path.length) {
      const [x, y] = this.path[0]!, ex = x - this.x, ey = y - this.y, d = Math.hypot(ex, ey), g = Math.min(left, d);
      if (d > 0.001) this.go((ex / d) * g, (ey / d) * g);
      if (d <= left) { this.x = x; this.y = y; this.path.shift(); }
      left -= g;
    }
    this.moving = true; return !this.path.length;
  }

  private push(dx: number, dy: number, far: number) {
    const hits = (x: number, y: number) => this.ground.hits(x, y), d = dx && dy ? far * Math.SQRT1_2 : far;
    const mx = dx && !hits(this.x + dx * d, this.y) ? dx * d : 0, my = dy && !hits(this.x + mx, this.y + dy * d) ? dy * d : 0;
    if (mx || my) { this.go(mx, my); return; }
    for (const s of [6, -6, 2, -2]) { // slip round a corner, or into a narrow gap, instead of catching on it
      const way = Math.sign(s);
      if (dx && !dy && !hits(this.x + dx * 3, this.y + s) && !hits(this.x, this.y + way * d)) { this.go(0, way * d); return; }
      if (dy && !dx && !hits(this.x + s, this.y + dy * 3) && !hits(this.x + way * d, this.y)) { this.go(way * d, 0); return; }
    }
  }
}
