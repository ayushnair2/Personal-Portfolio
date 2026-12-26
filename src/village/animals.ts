/* Chickens, ducks and cows. Each keeps to its own patch. */
import type { Village, Way } from './data';
import type { Ground } from './ground';

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
type Patch = [number, number, number, number];
const YARD: Patch = [205, 580, 310, 628], POND: Patch = [430, 540, 600, 616];

export class Animal {
  private way: Way = pick(['left', 'right'] as const);
  private time = Math.random() * 9;
  private wait = 1 + Math.random() * 3;
  private going = 0;
  constructor(private kind: string, public x: number, public y: number, private patch: Patch, private v: Village, private ground: Ground) {}

  static all(v: Village, ground: Ground) {
    const make = (kind: string, x: number, y: number, patch: Patch) => new Animal(kind, x, y, patch, v, ground);
    return [make('chicken', 240, 600, YARD), make('hen', 265, 615, YARD), make('chicken', 295, 596, YARD), make('cow', 150, 670, [100, 664, 190, 676]), make('cow', 270, 670, [240, 655, 320, 676]), make('duck', 470, 580, POND), make('duck', 545, 600, POND)];
  }

  private free(x: number, y: number) {
    const [a, b, c, d] = this.patch; if (x < a || x > c || y < b || y > d) return false;
    if (this.kind === 'duck') return this.ground.isWater(x - 7, y) && this.ground.isWater(x + 7, y);
    const r = this.kind === 'cow' ? 10 : 5; return ![-r, 0, r].some((dx) => this.ground.isSolid(x + dx, y - 2));
  }

  step(dt: number) {
    this.time += dt;
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { this.way = pick(['left', 'right', 'up', 'down'] as const); this.going = 0.8 + Math.random() * 1.8; } return; }
    this.going -= dt;
    const s = (this.kind === 'cow' ? 12 : 15) * dt, x = this.x + (this.way === 'left' ? -s : this.way === 'right' ? s : 0), y = this.y + (this.way === 'up' ? -s : this.way === 'down' ? s : 0);
    if (this.going <= 0 || !this.free(x, y)) { this.wait = 1.5 + Math.random() * 4; this.going = 0; } else { this.x = x; this.y = y; }
  }

  draw(cx: CanvasRenderingContext2D, sprites: CanvasImageSource, d: number) {
    const a = this.v.animals[this.kind]!, flip = a.rows[this.way] === undefined, row = a.rows[flip ? 'right' : this.way]!, [bx, by] = this.v.boxes[this.kind]!;
    const frame = this.going > 0 ? Math.floor((this.time * 1000) / a.ms) % a.frames : 0, x = Math.round((this.x - a.w / 2) * d) / d, y = Math.round((this.y - a.h) * d) / d;
    cx.save();
    if (flip) { cx.translate(2 * x + a.w, 0); cx.scale(-1, 1); }
    cx.drawImage(sprites, bx + frame * a.w, by + row * a.h, a.w, a.h, x, y, a.w, a.h); cx.restore();
  }
}
