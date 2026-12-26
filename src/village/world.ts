/* Paints the village the way the game does: ground, water, banks and paving, then everything that stands up, from back to front. */
import { Animal } from './animals';
import { loadPicture, loadVillage, type Point, type Village } from './data';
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
  private under: HTMLCanvasElement;
  private over: HTMLCanvasElement;
  private dark: Dark;
  private lit: Thing[];
  private unlit: Thing[];
  protected things: Thing[] = [];

  static async load(peopled = false) {
    const [v, tiles, sprites, water, farmer, people] = await Promise.all([loadVillage(), loadPicture('tiles'), loadPicture('sprites'), loadPicture('water'), loadPicture('farmer'), peopled ? Villager.in('village') : []]);
    return new World(v, tiles, sprites, water, farmer, people);
  }

  private constructor(readonly v: Village, private tiles: HTMLImageElement, private sprites: HTMLImageElement, private water: HTMLImageElement, farmer: HTMLImageElement, people: Villager[]) {
    super(v.w, v.h, { sprites, boxes: v.boxes, farmer, sheet: v.farmer, scale: v.scale }, people);
    this.ground = new Ground(v, people.map((p) => p.block)); this.animals = Animal.all(v, this.ground);
    [this.under] = this.paint(v.layers.slice(0, 1));
    const [over, cx] = this.paint(v.layers.slice(1)); this.over = over;
    const stamp = (name: string, x: number, y: number) => { const b = v.boxes[name]!; cx.drawImage(sprites, ...b, x, y, b[2], b[3]); };
    stamp('field', ...v.field); for (const flat of v.flats) stamp(...flat);
    const place = (end: string) => v.things.map(([name, x, y]) => { const box = v.boxes[name + end] ?? v.boxes[name]!; return { box, x, y, base: y + box[3] }; });
    this.dark = new Dark(v.w, v.h, [...v.lights, ...people.map((p) => [p.at[0], p.at[1] - 14, 34] as const)]);
    this.unlit = place(''); this.lit = place('-lit');
  }

  private paint(layers: number[][]): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const { v, tiles } = this, c = document.createElement('canvas'); c.width = v.w; c.height = v.h; const cx = c.getContext('2d')!;
    for (const layer of layers) layer.forEach((n, i) => { if (n) cx.drawImage(tiles, ((n - 1) % v.tileCols) * T, Math.floor((n - 1) / v.tileCols) * T, T, T, (i % v.cols) * T, Math.floor(i / v.cols) * T, T, T); });
    return [c, cx];
  }

  override step(dt: number) { super.step(dt); for (const a of this.animals) a.step(dt); }

  draw(view: View, camera: Point, who: Walker, lifted?: string, more: Standing[] = []) {
    const { cx, w, h } = view, { v } = this, [ox, oy] = camera, now = sky(); this.things = now === 'day' ? this.unlit : this.lit;
    this.clear(view, camera, '#0f3a2c'); cx.drawImage(this.under, 0, 0);
    const wave = calm() ? 0 : Math.floor(this.time * 5) % 10; cx.globalAlpha = 0.3;
    for (const [x, y] of v.wet) if (x * T + T > ox && x * T < ox + w && y * T + T > oy && y * T < oy + h) cx.drawImage(this.water, wave * T, ((x + y) % 2) * 32, T, T, x * T, y * T, T, T);
    cx.globalAlpha = 1; cx.drawImage(this.over, 0, 0);
    this.stand(view, camera, who, this.sprites, [...this.animals.map((a) => ({ y: a.y, draw: () => a.draw(cx, this.sprites) })), ...more]);
    this.dark.over(cx, camera, who.x, who.y - 14);
    // the signs come last, so they stay easy to read at night
    for (const [id, [x, y]] of Object.entries(v.labels)) { const b = v.boxes[`label-${id}`]!; cx.drawImage(this.sprites, ...b, Math.round(x - b[2] / 2), y - 9 - (lifted === id ? 2 : 0), b[2], b[3]); }
  }
}
