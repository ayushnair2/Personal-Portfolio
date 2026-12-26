/* The villagers. Who they are, where they stand and what they say is all in src/people.json. */
import type { PlaceId } from '../content';
import config from '../people.json';
import { loadImage, type Box, type Point, type Way } from './data';
import { calm } from './motion';

export interface Person {
  id: string; name: string; place: 'village' | PlaceId; at: number[]; talkFrom?: number[];
  sprite: string; portrait?: string; bubble?: 'music'; loop?: { ms: number; frames: number[] };
  lines: string[]; withPick?: string[]; answers: { label: string; go?: string }[];
}
export const people = config.people as Person[];

const W = 16, H = 32, TILE = 16, WAYS: Way[] = ['down', 'right', 'up', 'left'];
const inPixels = ([x, y]: number[]): Point => [Math.round(x! * TILE), Math.round(y! * TILE)];

export class Villager {
  readonly at: Point;
  /** where a visitor stands to talk */
  readonly from: Point;
  facing: Way = 'down';
  constructor(readonly who: Person, readonly sheet: HTMLImageElement) { this.at = inPixels(who.at); this.from = who.talkFrom ? inPixels(who.talkFrom) : [this.at[0] + 18, this.at[1] + 4]; }

  static in(place: Person['place']) { return Promise.all(people.filter((p) => p.place === place).map(async (p) => new Villager(p, await loadImage(p.sprite)))); }
  /** Their feet, which nobody can walk through. */
  get block(): Box { return [this.at[0] - 6, this.at[1] - 7, 12, 8]; }

  draw(cx: CanvasRenderingContext2D, time: number) {
    const [x, y] = this.at, { loop } = this.who, frame = loop ? loop.frames[calm() ? 0 : Math.floor((time * 1000) / loop.ms) % loop.frames.length]! : WAYS.indexOf(this.facing);
    shadow(cx, x, y); cx.drawImage(this.sheet, Math.min(frame, this.sheet.width / W - 1) * W, 0, W, H, x - 8, y - 31, W, H);
  }
}

export function shadow(cx: CanvasRenderingContext2D, x: number, y: number) { cx.fillStyle = 'rgba(0,0,0,.28)'; cx.fillRect(x - 5, y - 2, 10, 3); cx.fillRect(x - 4, y - 3, 8, 5); }
