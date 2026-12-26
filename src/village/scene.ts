/* What the village and the rooms share: the view, the camera, and painting whatever stands up from back to front. */
import type { Box, FarmerSheet, Point } from './data';
import type { Ground } from './ground';
import { calm } from './motion';
import { shadow, type Villager } from './people';
import type { Walker } from './walker';

export interface View { cx: CanvasRenderingContext2D; z: number; w: number; h: number }
/** Something that stands at a height on the map, painted in order of its feet. */
export interface Standing { y: number; draw: (cx: CanvasRenderingContext2D) => void }
export interface Thing { box: Box; x: number; y: number; base: number }
/** The packed sprites of the village. Bubbles are used in rooms too. */
export interface Kit { sprites: HTMLImageElement; boxes: Record<string, Box>; farmer: HTMLImageElement; sheet: FarmerSheet; scale: { desktop: number; phone: number } }

export abstract class Scene {
  protected time = 0;
  abstract readonly ground: Ground;
  protected abstract things: Thing[];
  constructor(readonly w: number, readonly h: number, readonly kit: Kit, readonly people: Villager[]) {}

  step(dt: number) { this.time += dt; }
  abstract draw(view: View, camera: Point, who: Walker, lifted?: string, more?: Standing[]): void;

  /** Whole device pixels per art pixel, so nothing is ever smoothed. */
  fit(canvas: HTMLCanvasElement, w: number, h: number): View {
    const { desktop, phone } = this.kit.scale, dpr = devicePixelRatio || 1, want = Math.min(w, h * 1.4) < 700 ? phone : w >= 1800 ? desktop + 1 : desktop, z = Math.max(1, Math.round(want * dpr)) / dpr;
    canvas.width = Math.ceil(w / z); canvas.height = Math.ceil(h / z); canvas.style.width = `${canvas.width * z}px`; canvas.style.height = `${canvas.height * z}px`;
    const cx = canvas.getContext('2d')!; cx.imageSmoothingEnabled = false; return { cx, z, w: canvas.width, h: canvas.height };
  }

  /** The top left corner of what the camera sees. It follows a point and stops at the edges of the map. */
  camera(view: View, x: number, y: number): Point {
    const along = (at: number, size: number, all: number) => (size >= all ? Math.round((all - size) / 2) : Math.max(0, Math.min(all - size, Math.round(at - size / 2))));
    return [along(x, view.w, this.w), along(y, view.h, this.h)];
  }

  protected clear({ cx, w, h }: View, [ox, oy]: Point, colour: string) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = colour; cx.fillRect(0, 0, w, h); cx.translate(-ox, -oy); }

  protected stand({ cx, w, h }: View, [ox, oy]: Point, who: Walker, picture: CanvasImageSource, more: Standing[]) {
    const all: Standing[] = [{ y: who.y + 1, draw: () => this.walker(cx, who) }, ...this.people.map((p) => ({ y: p.at[1], draw: () => { p.draw(cx, this.time); if (p.who.bubble && (calm() || this.time % 6 < 3)) this.bubble(cx, p.who.bubble, ...p.at); } })), ...more];
    // a tree or a building in front of the farmer turns see-through, as in the game
    const hides = (t: Thing) => t.base > who.y + 1 && t.box[3] > 90 && t.x + 6 < who.x - 5 && t.x + t.box[2] - 6 > who.x + 5 && t.y < who.y - 24 && t.base - 30 > who.y - 8;
    for (const t of this.things) if (t.x < ox + w && t.x + t.box[2] > ox && t.y < oy + h && t.base > oy) all.push({ y: t.base, draw: () => { cx.globalAlpha = hides(t) ? 0.45 : 1; cx.drawImage(picture, ...t.box, t.x, t.y, t.box[2], t.box[3]); cx.globalAlpha = 1; } });
    all.sort((a, b) => a.y - b.y); for (const one of all) one.draw(cx);
  }

  /** A speech bubble over someone's head. With reduced motion it holds still. */
  bubble(cx: CanvasRenderingContext2D, name: 'music' | 'heart' | 'alert', x: number, y: number, up = 47) { const [bx, by] = this.kit.boxes[name]!; cx.drawImage(this.kit.sprites, bx + (calm() ? 0 : Math.floor(this.time * 5) % 4) * 16, by, 16, 16, Math.round(x) - 8, Math.round(y) - up, 16, 16); }

  private walker(cx: CanvasRenderingContext2D, who: Walker) {
    const f = this.kit.sheet, step = who.moving ? 1 + (Math.floor(((who.walked / f.speed) * 1000) / f.ms) % f.frames) : 0, x = Math.round(who.x), y = Math.round(who.y);
    shadow(cx, x, y); cx.drawImage(who.sheet ?? this.kit.farmer, step * f.w, f.rows[who.facing] * f.h, f.w, f.h, x - 8, y - 31, f.w, f.h);
  }
}
