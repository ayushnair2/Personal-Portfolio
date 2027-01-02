/* Paints the village the way the game does: ground, water, banks and paving, then everything that stands up, from back to front. */
import { Animal } from './animals';
import { loadPicture, loadTrail, loadVillage, type Box, type Holiday, type Point, type Trail, type Village } from './data';
import { Ground } from './ground';
import { Life, swaying } from './life';
import { Dark, sky } from './light';
import { calm } from './motion';
import { Villager, stopsOf } from './people';
import { holidayAt, seasonAt, type Season } from './season';
import { Scene, type Standing, type Thing, type View } from './scene';
import type { Walker } from './walker';
import { Skies } from './weather';

const T = 16;

export class World extends Scene {
  readonly ground: Ground;
  private animals: Animal[];
  private pond: Box;
  private under!: HTMLCanvasElement;
  private over!: HTMLCanvasElement;
  /** ground, water and paving in one picture, so a frame paints them in one go */
  private floor!: CanvasRenderingContext2D;
  private wave = -1;
  private signs: { id: string; box: Box; x: number; y: number }[];
  private dark: Dark;
  private shine: [number, number, number][];
  readonly life: Life;
  readonly skies: Skies;
  /** the trail, once someone has been there. It wears the same season */
  private far?: Promise<World>; private twin?: World;
  private who?: Walker;
  private lit: Thing[];
  private unlit: Thing[];
  /** the village dressed for today, shown only in the holiday's own season */
  private feast?: { on: Holiday; lit: Thing[]; unlit: Thing[]; dark: Dark };

  static async load(peopled = false) {
    const wearing = seasonAt(new Date()), [v, [tiles, sprites], water, farmer, people] = await Promise.all([loadVillage(), World.cloth(wearing), loadPicture('water'), loadPicture('farmer'), peopled ? Villager.in('village') : []]);
    const world = new World(v, wearing, tiles, sprites, water, farmer, people), today = holidayAt(new Date(), v.holidays);
    if (today) void loadPicture(`holiday-${today}`).then((picture) => world.dress(v.holidays[today]!, picture), () => {}); // without it the village is simply as it always is
    return world;
  }
  /** The ground and everything on it for one season. Every season is laid out alike, so the map itself never changes. */
  private static cloth(name: Season) { return Promise.all([loadPicture(`tiles-${name}`), loadPicture(`sprites-${name}`)]); }

  private constructor(readonly v: Village, public season: Season, private tiles: ImageBitmap, private sprites: ImageBitmap, private water: ImageBitmap, farmer: ImageBitmap, people: Villager[], skies?: Skies) {
    super(v.w, v.h, { sprites, boxes: v.boxes, farmer, sheet: v.farmer, scale: v.scale }, people); this.skies = skies ?? new Skies(() => this.season);
    this.ground = new Ground(v); for (const p of people) p.join(this.ground); this.animals = v.animals.chicken ? Animal.all(v, this.ground) : [];
    this.shine = [...v.lights, ...people.map(({ who }): [number, number, number] => { const { at: [x, y] } = stopsOf(who, 'night')[0]!; return [x! * T, y! * T - 14, 34]; })]; this.dark = new Dark(v.w, v.h, this.shine);
    this.unlit = this.place(''); this.lit = this.place('-lit');
    this.signs = Object.entries(v.labels).map(([id, [x, y]]) => { const box = v.boxes[`label-${id}`]!; return { id, box, x: Math.round(x - box[2] / 2), y: y - 9 }; });
    this.join(this.animals.map((a) => ({ get y() { return a.y; }, draw: (cx, d) => { if (this.season !== 'winter' && !this.wet) a.draw(cx, this.sprites, d); } }))); // in winter and in the rain the farm animals stay in, as in the game
    const xs = v.wet.map((c) => c[0] * T), ys = v.wet.map((c) => c[1] * T), left = Math.min(...xs), top = Math.min(...ys); this.pond = [left, top, Math.max(...xs) + T - left, Math.max(...ys) + T - top];
    this.life = new Life(v, this.kit, () => this.season, () => this.wet, (x, y) => !this.ground.isSolid(x, y) && !this.ground.isWater(x, y)); this.life.watch([...this.unlit, ...this.lit]); this.join(this.life.birds);
    this.lay();
  }

  /** The running trail. Its map loads the first time someone goes there, and it is drawn with the village's own pictures. */
  async trail(): Promise<{ scene: World; plan: Trail }> {
    this.far ??= (async () => {
      const t = await loadTrail(); let season: Season, tiles: ImageBitmap; do { season = this.season; tiles = await loadPicture(`trail-${season}`); } while (season !== this.season); // the season may turn while it loads
      return (this.twin = new World({ ...t, animals: {}, chimneys: [], holidays: {}, doors: {}, stalls: [], hits: {}, spots: {}, farmer: this.v.farmer, scale: this.v.scale } as unknown as Village, season, tiles, this.sprites, this.water, this.kit.farmer, [], this.skies));
    })();
    try { const scene = await this.far; return { scene, plan: scene.v as unknown as Trail }; } catch (error) { this.far = undefined; throw error; }
  }

  private place(end: string, without: number[] = [], more: Thing[] = []): Thing[] {
    const { v } = this, own = v.things.map(([name, x, y]): Thing => { const box = v.boxes[name + end] ?? v.boxes[name]!; return { box, x, y, base: y + box[3], sways: swaying(name) }; }).filter((_, i) => !without.includes(i));
    return [...own, ...more].sort((a, b) => a.base - b.base);
  }

  /** Puts the holiday up. */
  private dress(on: Holiday, from: ImageBitmap) {
    const more = on.things.map(([name, x, y]): Thing => { const box = on.boxes[name]!; return { box, x, y, base: y + box[3], from }; });
    this.feast = { on, unlit: this.place('', on.hides, more), lit: this.place('-lit', on.hides, more), dark: new Dark(this.v.w, this.v.h, [...this.shine, ...on.lights]) };
    this.life.watch([...this.unlit, ...this.lit, ...this.feast.unlit, ...this.feast.lit]); this.clearWay(); this.dressed?.();
  }
  /** Called when something new stands in the way. */
  dressed?: () => void;
  private get festive() { return this.feast?.on.season === this.season ? this.feast : undefined; }
  private get worn(): { lit: Thing[]; unlit: Thing[]; dark: Dark } { return this.festive ?? { lit: this.lit, unlit: this.unlit, dark: this.dark }; }
  /** Decorations are solid only while they are up. */
  private clearWay() { for (const box of this.feast?.on.solid ?? []) this.ground.hold(box, this.festive ? box : null); }

  /** Changes the season. Only the pictures for this one are fetched. */
  async wear(name: Season, still = () => true) {
    const [tiles, sprites] = await World.cloth(name), far = this.twin && still() ? await loadPicture(`trail-${name}`) : undefined; if (!still()) { tiles.close(); sprites.close(); far?.close(); return; }
    // the last season's pictures go now. Left to the browser, they are cleared up a few seconds later, in the middle of a walk
    const { twin } = this, old = [this.tiles, this.sprites, ...(twin && far ? [twin.tiles] : [])];
    this.put(name, tiles, sprites); if (twin && far) twin.put(name, far, sprites); this.clearWay(); this.dressed?.();
    for (const picture of old) picture.close();
  }
  private put(name: Season, tiles: ImageBitmap, sprites: ImageBitmap) {
    const drawn = [this.under, this.over, this.floor.canvas]; this.season = name; this.tiles = tiles; this.sprites = this.kit.sprites = sprites; this.lay();
    for (const canvas of drawn) canvas.width = canvas.height = 0;
  }

  private lay() {
    const { v, sprites } = this; [this.under] = this.paint(v.layers.slice(0, 1));
    const [over, cx] = this.paint(v.layers.slice(1)); this.over = over;
    const stamp = (name: string, x: number, y: number) => { const b = v.boxes[name]!; cx.drawImage(sprites, ...b, x, y, b[2], b[3]); };
    if (v.field) stamp('field', ...v.field); for (const flat of v.flats) stamp(...flat);
    this.floor = this.paint([])[1]; this.floor.drawImage(this.under, 0, 0); this.floor.drawImage(over, 0, 0); this.wave = -1; this.ripple(0);
  }

  private paint(layers: number[][]): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const { v, tiles } = this, c = document.createElement('canvas'); c.width = v.w; c.height = v.h; const cx = c.getContext('2d')!;
    for (const layer of layers) layer.forEach((n, i) => { if (n) cx.drawImage(tiles, ((n - 1) % v.tileCols) * T, Math.floor((n - 1) / v.tileCols) * T, T, T, (i % v.cols) * T, Math.floor(i / v.cols) * T, T, T); });
    return [c, cx];
  }

  /** Raining, and shown. Nothing falls with reduced motion. */
  private get wet() { return !calm() && this.skies.now === 'rain'; }

  override step(dt: number, me?: Point) { super.step(dt, me); this.skies.step(dt); for (const a of this.animals) a.step(dt); this.life.step(dt, this.who?.at ?? [0, 0], !!this.who?.moving); }

  override warm() { const { dark } = this.worn; dark.at('evening'); dark.at('night'); }

  /** Repaints the wet tiles of the floor for one step of the waves: those in view, or all of them at first. */
  private ripple(wave: number, [ox, oy, w, h]: Box = [0, 0, this.w, this.h]) {
    if (wave === this.wave) return; this.wave = wave; const { floor, under, over } = this;
    for (const [a, b] of this.v.wet) {
      const x = a * T, y = b * T; if (x > ox + w + T || x < ox - T * 2 || y > oy + h + T || y < oy - T * 2) continue; floor.clearRect(x, y, T, T); floor.drawImage(under, x, y, T, T, x, y, T, T);
      floor.globalAlpha = 0.3; floor.drawImage(this.water, wave * T, ((a + b) % 2) * 32, T, T, x, y, T, T); floor.globalAlpha = 1; floor.drawImage(over, x, y, T, T, x, y, T, T);
    }
  }

  draw(view: View, camera: Point, who: Walker, lifted?: string, more: Standing[] = []) {
    this.who = who; const { cx, w, h } = view, [ox, oy] = camera, [px, py, pw, ph] = this.pond;
    if (px < ox + w && px + pw > ox && py < oy + h && py + ph > oy) this.ripple(calm() ? 0 : Math.floor(this.time * 5) % 10, [ox, oy, w, h]);
    this.clear(view, camera, '#0f3a2c'); cx.drawImage(this.floor.canvas, 0, 0);
    this.stand(view, camera, who, this.sprites, sky() === 'day' ? this.worn.unlit : this.worn.lit, more, calm() ? undefined : this.life.lean);
    if (!calm()) { this.life.over(cx, [ox, oy, w, h]); this.skies.draw(cx, [ox, oy, w, h]); }
    this.worn.dark.over(view, camera, who.x, who.y - 14); if (!calm()) this.life.shine(cx);
    // the signs come last, so they stay easy to read at night
    for (const { id, box: [a, b, c, e], x, y } of this.signs) if (x < ox + w && x + c > ox && y < oy + h && y + e > oy) cx.drawImage(this.sprites, a, b, c, e, x, y - (lifted === id ? 2 : 0), c, e);
  }
}
