/* Day, evening and night, by the visitor's own clock unless they press the button. */
import type { Point } from './data';
import type { View } from './scene';

export type Sky = 'day' | 'evening' | 'night';
export const skies: Sky[] = ['day', 'evening', 'night'];

let chosen: Sky | null = null;
/** Day from 6 to 17, evening until 20, then night. */
export const skyAt = (hour: number): Sky => (hour >= 6 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'evening' : 'night');
export const sky = () => chosen ?? skyAt(new Date().getHours());
export const nextSky = () => { chosen = skies[(skies.indexOf(sky()) + 1) % 3]!; return chosen; };

const TINT = { evening: 'rgba(96,34,40,.3)', night: 'rgba(8,14,58,.62)' };
/** Three flat rings, so the light has pixel edges like everything else. */
const RINGS = [[1, 0.35], [0.7, 0.45], [0.4, 0.6]] as const;
type Light = readonly [x: number, y: number, far: number];
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d')!; };

function hole(cx: CanvasRenderingContext2D, [x, y, far]: Light) {
  for (const [size, strength] of RINGS) { // one row of whole pixels at a time
    const r = Math.round(far * size); cx.fillStyle = `rgba(0,0,0,${strength})`; cx.beginPath();
    for (let dy = -r; dy < r; dy += 2) { const half = Math.round(Math.sqrt(r * r - (dy + 1) ** 2) / 2) * 2; cx.rect(Math.round(x) - half, Math.round(y) + dy, half * 2, 2); }
    cx.fill();
  }
}

/** The dark over a map, with a soft hole for every light. The fixed lights are painted once, so a frame only adds the visitor's own, in a small box around them. */
export class Dark {
  private still: Partial<Record<Sky, HTMLCanvasElement>> = {};
  private box = canvas(1, 1);
  private own: HTMLCanvasElement;
  constructor(private w: number, private h: number, private lights: readonly Light[], private far = 44) { const cx = canvas(far * 2, far * 2); hole(cx, [far, far, far]); this.own = cx.canvas; }

  over({ cx, d }: View, [ox, oy]: Point, x: number, y: number) {
    const now = sky(); if (now === 'day') return;
    const { box, far } = this, dark = this.at(now), size = far * 2 * d, left = Math.round(x * d) - far * d, top = Math.round(y * d) - far * d, cam = [Math.round(ox * d), Math.round(oy * d)] as const, { width, height } = cx.canvas;
    if (box.canvas.width !== size) { box.canvas.width = box.canvas.height = size; box.imageSmoothingEnabled = false; }
    box.setTransform(d, 0, 0, d, -left, -top); box.globalCompositeOperation = 'copy'; box.drawImage(dark, 0, 0);
    box.setTransform(1, 0, 0, 1, 0, 0); box.globalCompositeOperation = 'destination-out'; box.drawImage(this.own, 0, 0, size, size);
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(box.canvas, left - cam[0], top - cam[1]);
    cx.beginPath(); cx.rect(0, 0, width, height); cx.rect(left - cam[0], top - cam[1], size, size); cx.clip('evenodd');
    cx.setTransform(d, 0, 0, d, -cam[0], -cam[1]); cx.drawImage(dark, 0, 0); cx.restore();
  }

  at(now: Exclude<Sky, 'day'>) { return (this.still[now] ??= this.paint(TINT[now])); }
  private paint(tint: string) { const cx = canvas(this.w, this.h); cx.fillStyle = tint; cx.fillRect(0, 0, this.w, this.h); cx.globalCompositeOperation = 'destination-out'; for (const light of this.lights) hole(cx, light); return cx.canvas; }
}
