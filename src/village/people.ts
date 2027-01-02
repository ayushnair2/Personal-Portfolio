/* The villagers. Who they are, where they go and what they say is all in src/people.json. */
import config from '../people.json';
import { loadImage, type Box, type Point, type RoomId, type Way } from './data';
import type { Ground } from './ground';
import { sky, type Sky } from './light';
import { calm } from './motion';

export interface Pose { ms: number; cells: number[]; wide?: boolean }
export interface Stop { at: number[]; way?: Way; pose?: string }
export interface Person extends Partial<Record<Sky, Stop[]>> {
  id: string; name: string; place: 'village' | RoomId; at: number[]; talkFrom?: number[]; /** where the counter they stand behind starts and ends */ counter?: number[];
  sprite: string; portrait?: string; bubble?: 'music'; poses?: Record<string, Pose>;
  lines: string[]; withPick?: string[]; answers: { label: string; go?: string }[];
}
export const people = config.people as Person[];

const W = 16, H = 32, TILE = 16, WAYS: Way[] = ['down', 'right', 'up', 'left'];
const inPixels = ([x, y]: readonly number[]): Point => [Math.round(x! * TILE), Math.round(y! * TILE)];
export const towards = ([x, y]: Point, [a, b]: Point): Way => { const dx = x - a, dy = y - b; return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'; };
const apart = ([x, y]: Point, [a, b]: Point) => Math.hypot(x - a, y - b);
/** A villager's walk: art pixels a second and milliseconds a step, about half the visitor's pace. They stop and turn when someone is this close. */
const PACE = 32, STEP = 170, CLOSE = 30;
/** Someone walking their way from this near is noticed, and they wait this many seconds after the last step towards them. */
const NOTICE = 160, PATIENCE = 1.5;
/** How near something has to be before a key answers it. */
export const REACH = 20;

/** Where someone goes at a time of day. Without a list for it they keep to the day's. */
export const stopsOf = (who: Person, when: Sky): Stop[] => who[when] ?? who.day ?? [{ at: who.at }];

export class Villager {
  at: Point;
  facing: Way = 'down';
  /** a visitor is on the way over, so they wait */
  waiting = false;
  private when: Sky = sky();
  private stop: Stop; private index = 0;
  private walking = false;
  private rest = 8 + Math.random() * 14;
  private time = 0;
  private ground?: Ground;
  private last?: Point; private heed = 0;
  constructor(readonly who: Person, readonly sheet: ImageBitmap) { this.stop = stopsOf(who, this.when)[0]!; this.at = inPixels(this.stop.at); this.facing = this.stop.way ?? 'down'; }

  static in(place: Person['place']) { return Promise.all(people.filter((p) => p.place === place).map(async (p) => new Villager(p, await loadImage(p.sprite)))); }
  /** Their feet, which nobody can walk through while they stand. */
  static box([x, y]: Point): Box { return [x - 6, y - 7, 12, 8]; }
  join(ground: Ground) { this.ground = ground; ground.hold(this, Villager.box(this.at)); }

  /** Where a visitor stands to talk: across the counter, or the nearest free side. */
  get from(): Point {
    const [x, y] = this.at, over = this.who.talkFrom; if (over) return [x, inPixels(over)[1]];
    return ([[18, 4], [-18, 4], [0, 18], [0, -16]] as const).map(([a, b]): Point => [x + a, y + b]).find(([a, b]) => !this.ground?.hits(a, b)) ?? [x + 18, y + 4];
  }

  /** The place along the front of their counter that is nearest to someone. */
  across([x]: Point): Point | undefined { const { counter, talkFrom } = this.who; return counter && talkFrom && [Math.max(counter[0]! * TILE, Math.min(counter[1]! * TILE, x)), inPixels(talkFrom)[1]]; }
  /** Is this visitor beside them, or anywhere at their counter? Then they stop, turn, and can be talked to. */
  meets(me: Point) { const over = this.across(me); return apart(me, this.at) < CLOSE || (!!over && apart(me, over) < REACH); }

  /** Is someone walking towards them? Nobody should have to chase a villager. A way round a table still counts for a moment. */
  private noticed(me: Point, dt: number) {
    const last = this.last ?? me, mx = me[0] - last[0], my = me[1] - last[1], tx = this.at[0] - me[0], ty = this.at[1] - me[1], gone = Math.hypot(mx, my), far = Math.hypot(tx, ty); this.last = me; this.heed -= dt;
    if (gone > 0.05 && gone < 24 && far < NOTICE && mx * tx + my * ty > gone * far * 0.7) this.heed = PATIENCE;
    return this.heed > 0;
  }

  private stand(way?: Way) { this.walking = false; if (way) this.facing = way; this.ground?.hold(this, Villager.box(this.at)); }

  step(dt: number, me: Point) {
    this.time += dt; const now = sky(), stops = stopsOf(this.who, now), to = inPixels(this.stop.at), there = this.at[0] === to[0] && this.at[1] === to[1];
    if (now !== this.when) { this.when = now; if (!stops.includes(this.stop)) { this.stop = stops[0]!; this.index = 0; return; } }
    if (this.meets(me) || this.waiting) { if (this.walking) { this.stand(); if (this.ground?.hits(...me)) { this.ground.hold(this, null); this.walking = true; return; } } // never solid under someone's feet
      this.facing = towards(me, this.at); this.rest = Math.max(this.rest, 2.5); return; }
    if (this.noticed(me, dt)) { if (this.walking) this.stand(towards(me, this.at)); return; } // where they are is where they will be found
    if (there) {
      if (this.walking) { this.stand(this.stop.way ?? 'down'); this.rest = 14 + Math.random() * 16; this.time = 0; }
      this.facing = this.stop.way ?? 'down'; this.rest -= dt; if (this.rest > 0 || stops.length < 2) return;
      this.index = (this.index + 1) % stops.length; this.stop = stops[this.index]!; return;
    }
    if (!this.walking) { this.walking = true; this.time = 0; this.ground?.hold(this, null); }
    if (apart(me, to) < 16 && apart(to, this.at) < 24) { this.time = 0; return; } // someone is on their spot
    const dx = to[0] - this.at[0], dy = to[1] - this.at[1], far = Math.hypot(dx, dy), go = Math.min(far, PACE * dt);
    this.facing = towards(to, this.at); this.at = far - go < 0.01 ? to : [this.at[0] + (dx / far) * go, this.at[1] + (dy / far) * go];
  }

  /** With reduced motion nobody strolls. They are simply where they should be at this time of day. */
  settle(me: Point) { const stop = stopsOf(this.who, sky())[0]!, at = inPixels(stop.at); if (apart(me, at) < 16) return; this.stop = stop; this.index = 0; this.when = sky(); if (at[0] !== this.at[0] || at[1] !== this.at[1]) { this.at = at; this.facing = stop.way ?? 'down'; } this.stand(); }

  /** True while they do what they stopped here for. */
  private posing(me: Point) { return !this.walking && !this.waiting && !this.meets(me); }
  draw(cx: CanvasRenderingContext2D, me: Point, d: number) {
    const x = Math.round(this.at[0] * d) / d, y = Math.round(this.at[1] * d) / d, full = this.sheet.width >= W * 16, way = WAYS.indexOf(this.facing), pose = this.stop.pose && this.posing(me) ? this.who.poses?.[this.stop.pose] : undefined;
    const cell = pose ? pose.cells[calm() ? 0 : Math.floor((this.time * 1000) / pose.ms) % pose.cells.length]! : full ? way * 4 + (this.walking ? Math.floor((this.time * 1000) / STEP) % 4 : 0) : way, wide = pose?.wide ? W * 2 : W;
    shadow(cx, x, y); cx.drawImage(this.sheet, cell * W, 0, wide, H, x - 8, y - 31, wide, H);
  }
}

export function shadow(cx: CanvasRenderingContext2D, x: number, y: number) { cx.fillStyle = 'rgba(0,0,0,.28)'; cx.fillRect(x - 5, y - 2, 10, 3); cx.fillRect(x - 4, y - 3, 8, 5); }
