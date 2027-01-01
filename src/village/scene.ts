/* What the village and the rooms share: the view, the camera, and painting whatever stands up from back to front. */
import type { Box, FarmerSheet, Point } from './data';
import type { Ground } from './ground';
import { calm } from './motion';
import { shadow, type Villager } from './people';
import type { Walker } from './walker';

/** d: whole screen pixels per art pixel. z: the same in CSS pixels. w and h: how much of the map fits, in art pixels. */
export interface View { cx: CanvasRenderingContext2D; d: number; z: number; w: number; h: number }
/** Something that stands at a height on the map, painted in order of its feet. */
export interface Standing { readonly y: number; draw: (cx: CanvasRenderingContext2D, d: number) => void }
export interface Thing { box: Box; x: number; y: number; base: number; /** moves in the wind */ sways?: 'tree' | 'grass' | undefined; /** cut from a picture of its own */ from?: ImageBitmap }
/** The packed sprites of the village. Bubbles are used in rooms too. */
export interface Kit { sprites: ImageBitmap; boxes: Record<string, Box>; farmer: ImageBitmap; sheet: FarmerSheet; scale: { desktop: number; phone: number } }

export abstract class Scene {
  protected time = 0;
  protected me: Point = [0, 0];
  abstract readonly ground: Ground;
  private crowd: Standing[];
  private now: Standing[] = [];
  constructor(readonly w: number, readonly h: number, readonly kit: Kit, readonly people: Villager[]) {
    this.crowd = people.map((p) => ({ get y() { return p.at[1]; }, draw: (cx, d) => { p.draw(cx, this.me, d); if (p.who.bubble && (calm() || this.time % 6 < 3)) this.bubble(cx, p.who.bubble, ...p.at); } }));
  }
  /** Others who are always here, such as animals. */
  protected join(more: Standing[]) { this.crowd.push(...more); }

  /** `me` is where the visitor stands. */
  step(dt: number, me: Point = this.me) { this.time += dt; this.me = me; for (const p of this.people) p.step(dt, me); }
  /** For reduced motion, where nothing steps. */
  settle(me: Point) { this.me = me; for (const p of this.people) p.settle(me); }
  abstract draw(view: View, camera: Point, who: Walker, lifted?: string, more?: Standing[]): void;
  /** Paints what is only needed later, so it does not hold up a walk. */
  warm() {}

  /** The picture has one pixel for each screen pixel, and every art pixel covers a whole number of them. */
  fit(canvas: HTMLCanvasElement, w: number, h: number): View {
    const { desktop, phone } = this.kit.scale, dpr = devicePixelRatio || 1, want = Math.min(w, h * 1.4) < 700 ? phone : w >= 1800 ? desktop + 1 : desktop, d = Math.max(1, Math.round(want * dpr));
    const width = Math.ceil(w * dpr), height = Math.ceil(h * dpr); if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    canvas.style.width = `${width / dpr}px`; canvas.style.height = `${height / dpr}px`;
    const cx = canvas.getContext('2d', { alpha: false })!; cx.imageSmoothingEnabled = false; return { cx, d, z: d / dpr, w: width / d, h: height / d };
  }

  /** The top left corner of what the camera sees, on a whole screen pixel. It follows a point and stops at the edges of the map. */
  camera({ d, w, h }: View, x: number, y: number): Point {
    // the point is rounded first, exactly like the farmer, so the two never drift apart by a pixel
    const along = (at: number, size: number, all: number) => { const spare = Math.round((all - size) * d); return (spare <= 0 ? Math.round(spare / 2) : Math.max(0, Math.min(spare, Math.round(at * d) - Math.round((size * d) / 2)))) / d; };
    return [along(x, w, this.w), along(y, h, this.h)];
  }

  protected clear({ cx, d }: View, [ox, oy]: Point, colour: string) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = colour; cx.fillRect(0, 0, cx.canvas.width, cx.canvas.height); cx.setTransform(d, 0, 0, d, -Math.round(ox * d), -Math.round(oy * d)); }

  /** `things` come sorted by their base, so only the few that move need sorting. */
  protected stand({ cx, d, w, h }: View, [ox, oy]: Point, who: Walker, picture: CanvasImageSource, things: Thing[], more: Standing[], lean?: (t: Thing) => number) {
    const { now } = this; now.length = 0; now.push({ y: who.y + 1, draw: () => this.walker(cx, d, who) }, ...this.crowd, ...more); now.sort((a, b) => a.y - b.y);
    let i = 0;
    for (const t of things) {
      const from = t.from ?? picture;
      while (i < now.length && now[i]!.y <= t.base) now[i++]!.draw(cx, d);
      if (t.x >= ox + w || t.x + t.box[2] <= ox || t.y >= oy + h || t.base <= oy) continue;
      // a tree or a building in front of the farmer turns see-through, as in the game
      const hides = t.base > who.y + 1 && t.box[3] > 90 && t.x + 6 < who.x - 5 && t.x + t.box[2] - 6 > who.x + 5 && t.y < who.y - 24 && t.base - 30 > who.y - 8;
      const far = lean && t.sways ? lean(t) : 0;
      if (hides) cx.globalAlpha = 0.45; if (far) this.bend(cx, from, t, far); else cx.drawImage(from, t.box[0], t.box[1], t.box[2], t.box[3], t.x, t.y, t.box[2], t.box[3]); if (hides) cx.globalAlpha = 1;
    }
    while (i < now.length) now[i++]!.draw(cx, d);
  }

  /** Leans to one side in bands of whole art pixels, so the picture stays sharp. The foot does not move. */
  private bend(cx: CanvasRenderingContext2D, picture: CanvasImageSource, { box: [a, b, w, h], x, y }: Thing, far: number) {
    const n = Math.abs(far) + 1, way = Math.sign(far); let top = 0;
    for (let i = 0; i < n; i++) { const low = i === n - 1 ? h : Math.round((h * 0.75 * (i + 1)) / (n - 1 || 1)); cx.drawImage(picture, a, b + top, w, low - top, x + way * (n - 1 - i), y + top, w, low - top); top = low; }
  }

  /** A speech bubble over someone's head. With reduced motion it holds still. */
  bubble(cx: CanvasRenderingContext2D, name: 'music' | 'heart' | 'alert', x: number, y: number, up = 47) { const [bx, by] = this.kit.boxes[name]!; cx.drawImage(this.kit.sprites, bx + (calm() ? 0 : Math.floor(this.time * 5) % 4) * 16, by, 16, 16, Math.round(x) - 8, Math.round(y) - up, 16, 16); }

  private walker(cx: CanvasRenderingContext2D, d: number, who: Walker) {
    const f = this.kit.sheet, [frame, lift] = who.pose(f.run), x = Math.round(who.x * d) / d, y = Math.round(who.y * d) / d;
    shadow(cx, x, y); cx.drawImage(who.sheet ?? this.kit.farmer, frame * f.w, f.rows[who.facing] * f.h, f.w, f.h, x - 8, y - 31 - Math.round((lift * d) / 4) / d, f.w, f.h);
  }
}
