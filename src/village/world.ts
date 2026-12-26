/* Paints the village the way the game does: ground, water, banks and paving, then everything that stands up, from back to front. */
import { Animal } from './animals';
import { loadPicture, loadVillage, type Box, type Point, type Village } from './data';
import { Ground } from './ground';
import { Dark, sky } from './light';
import { calm } from './motion';
import { Villager } from './people';
import { Scene, type Standing, type Thing, type View } from './scene';
import type { Walker } from './walker';

const T = 16;

export class World extends Scene {
  readonly ground: Ground;
  private animals: Animal[];
  private pond: Box;
  private under: HTMLCanvasElement;
  private over: HTMLCanvasElement;
  /** ground, water and paving in one picture, so a frame paints them in one go */
  private floor: CanvasRenderingContext2D;
  private wave = -1;
  private signs: { id: string; box: Box; x: number; y: number }[];
  private dark: Dark;
  private lit: Thing[];
  private unlit: Thing[];

  static async load(peopled = false) {
    const [v, tiles, sprites, water, farmer, people] = await Promise.all([loadVillage(), loadPicture('tiles'), loadPicture('sprites'), loadPicture('water'), loadPicture('farmer'), peopled ? Villager.in('village') : []]);
    return new World(v, tiles, sprites, water, farmer, people);
  }

  private constructor(readonly v: Village, private tiles: ImageBitmap, private sprites: ImageBitmap, private water: ImageBitmap, farmer: ImageBitmap, people: Villager[]) {
    super(v.w, v.h, { sprites, boxes: v.boxes, farmer, sheet: v.farmer, scale: v.scale }, people);
    this.ground = new Ground(v, people.map((p) => p.block)); this.animals = Animal.all(v, this.ground);
    [this.under] = this.paint(v.layers.slice(0, 1));
    const [over, cx] = this.paint(v.layers.slice(1)); this.over = over;
    const stamp = (name: string, x: number, y: number) => { const b = v.boxes[name]!; cx.drawImage(sprites, ...b, x, y, b[2], b[3]); };
    stamp('field', ...v.field); for (const flat of v.flats) stamp(...flat);
    const place = (end: string) => v.things.map(([name, x, y]) => { const box = v.boxes[name + end] ?? v.boxes[name]!; return { box, x, y, base: y + box[3] }; }).sort((a, b) => a.base - b.base);
    this.dark = new Dark(v.w, v.h, [...v.lights, ...people.map((p) => [p.at[0], p.at[1] - 14, 34] as const)]);
    this.unlit = place(''); this.lit = place('-lit');
    this.signs = Object.entries(v.labels).map(([id, [x, y]]) => { const box = v.boxes[`label-${id}`]!; return { id, box, x: Math.round(x - box[2] / 2), y: y - 9 }; });
    this.join(this.animals.map((a) => ({ get y() { return a.y; }, draw: (cx, d) => a.draw(cx, sprites, d) })));
    const xs = v.wet.map((c) => c[0] * T), ys = v.wet.map((c) => c[1] * T), left = Math.min(...xs), top = Math.min(...ys); this.pond = [left, top, Math.max(...xs) + T - left, Math.max(...ys) + T - top];
    this.floor = this.paint([])[1]; this.floor.drawImage(this.under, 0, 0); this.floor.drawImage(over, 0, 0); this.ripple(0);
  }

  private paint(layers: number[][]): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const { v, tiles } = this, c = document.createElement('canvas'); c.width = v.w; c.height = v.h; const cx = c.getContext('2d')!;
    for (const layer of layers) layer.forEach((n, i) => { if (n) cx.drawImage(tiles, ((n - 1) % v.tileCols) * T, Math.floor((n - 1) / v.tileCols) * T, T, T, (i % v.cols) * T, Math.floor(i / v.cols) * T, T, T); });
    return [c, cx];
  }

  override step(dt: number) { super.step(dt); for (const a of this.animals) a.step(dt); }

  override warm() { this.dark.at('evening'); this.dark.at('night'); }

  /** Repaints the wet tiles of the floor for one step of the waves. */
  private ripple(wave: number) {
    if (wave === this.wave) return; this.wave = wave; const { floor, under, over } = this;
    for (const [a, b] of this.v.wet) {
      const x = a * T, y = b * T; floor.clearRect(x, y, T, T); floor.drawImage(under, x, y, T, T, x, y, T, T);
      floor.globalAlpha = 0.3; floor.drawImage(this.water, wave * T, ((a + b) % 2) * 32, T, T, x, y, T, T); floor.globalAlpha = 1; floor.drawImage(over, x, y, T, T, x, y, T, T);
    }
  }

  draw(view: View, camera: Point, who: Walker, lifted?: string, more: Standing[] = []) {
    const { cx, w, h } = view, [ox, oy] = camera, [px, py, pw, ph] = this.pond;
    if (px < ox + w && px + pw > ox && py < oy + h && py + ph > oy) this.ripple(calm() ? 0 : Math.floor(this.time * 5) % 10);
    this.clear(view, camera, '#0f3a2c'); cx.drawImage(this.floor.canvas, 0, 0);
    this.stand(view, camera, who, this.sprites, sky() === 'day' ? this.unlit : this.lit, more);
    this.dark.over(view, camera, who.x, who.y - 14);
    // the signs come last, so they stay easy to read at night
    for (const { id, box: [a, b, c, e], x, y } of this.signs) if (x < ox + w && x + c > ox && y < oy + h && y + e > oy) cx.drawImage(this.sprites, a, b, c, e, x, y - (lifted === id ? 2 : 0), c, e);
  }
}
