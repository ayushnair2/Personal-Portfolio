/* Three small secrets: a fishing spot, a hidden note and a cat. Nothing here matters to anyone who misses it. */
import { loadPicture, type Point } from '../village/data';
import { sky } from '../village/light';
import type { Standing } from '../village/scene';
import type { World } from '../village/world';
import type { Landed } from './fishing';
import { allFish, biting, type Fish } from './reel';

export const NOTE = 'You found the note. Two more things here are easy to miss. One lives in the pond. The other likes a quiet corner, and company.';

type Line = 'idle' | 'waiting' | 'bite' | 'reeling' | 'caught';

export class Secrets {
  line: Line = 'idle';
  private caught = allFish[0]!; private icons?: ImageBitmap;
  private timer = 0;
  private purring = 0;
  /** `tell` shows and announces a line. `changed` paints again and refreshes the prompt. */
  constructor(private world: World, private tell: (text: string) => void, private changed: () => void, private found: (what: 'cat' | 'fish') => void, private rod: { prepare: () => void; play: (fish: Fish) => Promise<Landed> }) {}

  private after(seconds: number, run: () => void) { clearTimeout(this.timer); this.timer = window.setTimeout(() => { run(); this.changed(); }, seconds * 1000); }

  /** Cast, then reel in once something bites. There is plenty of time, and a missed bite is followed by another. */
  fish() {
    if (this.line === 'bite') {
      clearTimeout(this.timer); const here = biting(this.world.season, sky(), this.world.skies.now === 'rain'); this.caught = here[Math.floor(Math.random() * here.length)] ?? allFish[0]!; this.line = 'reeling';
      this.rod.play(this.caught).then((how) => {
        if (how === 'lost') { this.line = 'idle'; this.tell('It got away.'); } else { const { name } = this.caught; this.line = 'caught'; this.found('fish'); this.tell(`${how === 'perfect' ? 'Perfect! ' : ''}You caught ${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}. Back in the water it goes.`); this.after(4, () => { this.line = 'idle'; }); }
        this.changed();
      }).catch(() => { this.line = 'idle'; this.tell('The fishing rod did not load. Try again.'); this.changed(); });
    } else if (this.line === 'idle' || this.line === 'caught') { this.line = 'waiting'; this.rod.prepare(); if (!this.icons) void loadPicture('fish').then((art) => { this.icons = art; }).catch(() => {}); this.tell('The line is in the water. Wait for a bite.'); this.wait(); }
    this.changed();
  }
  private wait() { this.after(1.5 + Math.random() * 2, () => { this.line = 'bite'; this.tell('A bite! Reel it in.'); this.after(8, () => { this.line = 'waiting'; this.tell('It got away. The line is still in the water.'); this.wait(); }); }); }
  /** Walking off, or opening something, puts the rod away. */
  stop() { if (this.line === 'idle' || this.line === 'reeling') return; clearTimeout(this.timer); this.line = 'idle'; this.changed(); }

  pet() { clearTimeout(this.purring); this.purring = window.setTimeout(() => { this.purring = 0; this.changed(); }, 3000); this.found('cat'); this.tell('The cat purrs.'); this.changed(); }

  get prompt() { return this.line === 'bite' ? 'reel it in' : 'fish'; }

  /** What to paint, for a visitor at this spot. */
  standing([x, y]: Point, still: boolean): Standing[] {
    const { world } = this, { boxes, sprites } = world.kit, { cat, letter, bobber } = world.v.spots, now = still ? 0 : performance.now();
    const stamp = (cx: CanvasRenderingContext2D, name: string, a: number, b: number) => { const box = boxes[name]!; cx.drawImage(sprites, ...box, Math.round(a), Math.round(b), box[2], box[3]); };
    const frame = this.purring ? 2 + (Math.floor(now / 200) % 4) : Math.floor(now / 900) % 2, [sx, sy] = boxes.cat!;
    const out: Standing[] = [
      { y: cat[1], draw: (cx) => { cx.drawImage(sprites, sx + frame * 32, sy, 32, 32, cat[0] - 16, cat[1] - 30, 32, 32); if (this.purring) world.bubble(cx, 'heart', cat[0], cat[1], 38); } },
      { y: letter[1] - 6, draw: (cx) => stamp(cx, 'letter', letter[0] - 8, letter[1] - 16) },
    ];
    if (this.line === 'waiting' || this.line === 'bite') {
      const dip = this.line === 'bite' ? 2 + (Math.floor(now / 150) % 2) : Math.floor(now / 600) % 2, bx = bobber[0], by = bobber[1] + dip;
      out.push({ y: y + 2, draw: (cx) => { cx.fillStyle = '#e8f4ff'; const n = Math.max(1, Math.round(Math.hypot(bx - x, by - y + 22) / 2)); for (let i = 0; i <= n; i++) { const t = i / n; cx.fillRect(Math.round(x + (bx - x) * t), Math.round(y - 22 + (by - y + 22) * t + Math.sin(t * Math.PI) * 5), 1, 1); } stamp(cx, 'bobber', bx - 3, by - 4); if (this.line === 'bite') world.bubble(cx, 'alert', x, y); } });
    }
    if (this.line === 'caught') out.push({ y: y + 2, draw: (cx) => { if (this.icons) cx.drawImage(this.icons, allFish.indexOf(this.caught) * 16, 0, 16, 16, Math.round(x) - 8, Math.round(y) - 48, 16, 16); } });
    return out;
  }
}
