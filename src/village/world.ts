/* Paints the village the way the game does: ground, water, banks and paving, then everything that stands up, from back to front. */
import type { PlaceId } from '../content';
import { Animal } from './animals';
import { loadPicture, loadVillage, type Point, type Village, type Way } from './data';
import { Ground } from './ground';
import { calm } from './motion';
import type { Walker } from './walker';

const T = 16;
export interface View { cx: CanvasRenderingContext2D; z: number; w: number; h: number }
interface Thing { box: [number, number, number, number]; x: number; y: number; base: number }

export class World {
  readonly ground: Ground;
  readonly animals: Animal[];
  private time = 0;
  private under: HTMLCanvasElement;
  private over: HTMLCanvasElement;
  private things: Thing[];

  static async load() {
    const [v, tiles, sprites, water, farmer] = await Promise.all([loadVillage(), loadPicture('tiles'), loadPicture('sprites'), loadPicture('water'), loadPicture('farmer')]);
    return new World(v, tiles, sprites, water, farmer);
  }

  private constructor(readonly v: Village, private tiles: HTMLImageElement, private sprites: HTMLImageElement, private water: HTMLImageElement, readonly farmer: CanvasImageSource) {
    this.ground = new Ground(v); this.animals = Animal.all(v, this.ground);
    [this.under] = this.paint(v.layers.slice(0, 1));
    const [over, cx] = this.paint(v.layers.slice(1)); this.over = over;
    const stamp = (name: string, x: number, y: number) => { const b = v.boxes[name]!; cx.drawImage(sprites, ...b, x, y, b[2], b[3]); };
    stamp('field', ...v.field); for (const flat of v.flats) stamp(...flat);
    this.things = v.things.map(([name, x, y]) => { const box = v.boxes[name]!; return { box, x, y, base: y + box[3] }; });
  }

  private paint(layers: number[][]): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const { v, tiles } = this, c = document.createElement('canvas'); c.width = v.w; c.height = v.h; const cx = c.getContext('2d')!;
    for (const layer of layers) layer.forEach((n, i) => { if (n) cx.drawImage(tiles, ((n - 1) % v.tileCols) * T, Math.floor((n - 1) / v.tileCols) * T, T, T, (i % v.cols) * T, Math.floor(i / v.cols) * T, T, T); });
    return [c, cx];
  }

  step(dt: number) { this.time += dt; for (const a of this.animals) a.step(dt); }

  /** Whole device pixels per art pixel, so nothing is ever smoothed. */
  fit(canvas: HTMLCanvasElement, w: number, h: number): View {
    const { desktop, phone } = this.v.scale, dpr = devicePixelRatio || 1, want = Math.min(w, h * 1.4) < 700 ? phone : w >= 1800 ? desktop + 1 : desktop, z = Math.max(1, Math.round(want * dpr)) / dpr;
    canvas.width = Math.ceil(w / z); canvas.height = Math.ceil(h / z); canvas.style.width = `${canvas.width * z}px`; canvas.style.height = `${canvas.height * z}px`;
    const cx = canvas.getContext('2d')!; cx.imageSmoothingEnabled = false; return { cx, z, w: canvas.width, h: canvas.height };
  }

  /** The top left corner of what the camera sees. It follows a point and stops at the edges of the map. */
  camera(view: View, x: number, y: number): Point {
    const along = (at: number, size: number, all: number) => (size >= all ? Math.round((all - size) / 2) : Math.max(0, Math.min(all - size, Math.round(at - size / 2))));
    return [along(x, view.w, this.v.w), along(y, view.h, this.v.h)];
  }

  /** `owner` is the way the site's owner faces. Give it to show the villagers. */
  draw(view: View, [ox, oy]: Point, who: Walker, lifted?: ReadonlySet<PlaceId>, owner?: Way) {
    const { cx, w, h } = view, { v } = this;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#0f3a2c'; cx.fillRect(0, 0, w, h); cx.translate(-ox, -oy);
    cx.drawImage(this.under, 0, 0);
    const wave = calm() ? 0 : Math.floor(this.time * 5) % 10; cx.globalAlpha = 0.3;
    for (const [x, y] of v.wet) if (x * T + T > ox && x * T < ox + w && y * T + T > oy && y * T < oy + h) cx.drawImage(this.water, wave * T, ((x + y) % 2) * 32, T, T, x * T, y * T, T, T);
    cx.globalAlpha = 1; cx.drawImage(this.over, 0, 0);

    const stand: [number, () => void][] = [[who.y + 1, () => this.walker(cx, who)]];
    if (owner) stand.push([v.people.me[1], () => this.person(cx, this.farmer, ...v.people.me, owner)], [v.people.sam[1], () => this.sam(cx)]);
    // a tree or a building in front of the farmer turns see-through, as in the game
    const hides = (t: Thing) => t.base > who.y + 1 && t.box[3] > 90 && t.x + 6 < who.x - 5 && t.x + t.box[2] - 6 > who.x + 5 && t.y < who.y - 24 && t.base - 30 > who.y - 8;
    for (const t of this.things) if (t.x < ox + w && t.x + t.box[2] > ox && t.y < oy + h && t.base > oy) stand.push([t.base, () => { cx.globalAlpha = hides(t) ? 0.45 : 1; cx.drawImage(this.sprites, ...t.box, t.x, t.y, t.box[2], t.box[3]); cx.globalAlpha = 1; }]);
    for (const a of this.animals) stand.push([a.y, () => a.draw(cx, this.sprites)]);
    stand.sort((a, b) => a[0] - b[0]); for (const [, draw] of stand) draw();

    for (const id of Object.keys(v.labels) as PlaceId[]) { const b = v.boxes[`label-${id}`]!, [x, y] = v.labels[id]; cx.drawImage(this.sprites, ...b, Math.round(x - b[2] / 2), y - 9 - (lifted?.has(id) ? 2 : 0), b[2], b[3]); }
  }

  private shadow(cx: CanvasRenderingContext2D, x: number, y: number) { cx.fillStyle = 'rgba(0,0,0,.28)'; cx.fillRect(x - 5, y - 2, 10, 3); cx.fillRect(x - 4, y - 3, 8, 5); }
  private walker(cx: CanvasRenderingContext2D, who: Walker) {
    const f = this.v.farmer, step = who.moving ? 1 + (Math.floor(((who.walked / f.speed) * 1000) / f.ms) % f.frames) : 0;
    this.person(cx, who.sheet ?? this.farmer, Math.round(who.x), Math.round(who.y), who.facing, step);
  }
  private person(cx: CanvasRenderingContext2D, sheet: CanvasImageSource, x: number, y: number, way: Way, step = 0) {
    const f = this.v.farmer; this.shadow(cx, x, y); cx.drawImage(sheet, step * f.w, f.rows[way] * f.h, f.w, f.h, x - 8, y - 31, f.w, f.h);
  }
  /** Sam plays his guitar, and a music bubble pops up now and then. With reduced motion both hold still. */
  private sam(cx: CanvasRenderingContext2D) {
    const { sam, boxes, people } = this.v, [x, y] = people.sam, [sx, sy] = boxes.sam!, [nx, ny] = boxes.note!, still = calm(), beat = Math.floor((this.time * 1000) / sam.ms), frame = sam.guitar[still ? 0 : beat % sam.guitar.length]!;
    this.shadow(cx, x, y); cx.drawImage(this.sprites, sx + frame * sam.w, sy, sam.w, sam.h, x - 8, y - 31, sam.w, sam.h);
    if (still || this.time % 6 < 3) cx.drawImage(this.sprites, nx + (still ? 0 : Math.floor(beat / 2) % 4) * 16, ny, 16, 16, x - 8, y - 47, 16, 16);
  }
}
