/* Three small secrets: a fishing spot, a hidden note and a cat. Nothing here matters to anyone who misses it. */
import type { Point } from '../village/data';
import type { Standing } from '../village/scene';
import type { World } from '../village/world';

const FISH = [['carp', 'a carp'], ['sunfish', 'a sunfish'], ['bream', 'a bream'], ['weed', 'some pond weed']] as const;
export const NOTE = 'You found the note. Two more things here are easy to miss. One lives in the pond. The other likes a quiet corner, and company.';

type Line = 'idle' | 'waiting' | 'bite' | 'caught';

export class Secrets {
  line: Line = 'idle';
  private caught: (typeof FISH)[number] = FISH[0];
  private timer = 0;
  private purring = 0;
  /** `tell` shows and announces a line. `changed` paints again and refreshes the prompt. */
  constructor(private world: World, private tell: (text: string) => void, private changed: () => void, private found: (what: 'cat' | 'fish') => void) {}

  private after(seconds: number, run: () => void) { clearTimeout(this.timer); this.timer = window.setTimeout(() => { run(); this.changed(); }, seconds * 1000); }

  /** Cast, then reel in once something bites. There is plenty of time, and a missed bite is followed by another. */
  fish() {
    if (this.line === 'bite') {
      this.caught = FISH[Math.floor(Math.random() * FISH.length)]!; this.line = 'caught'; this.found('fish'); this.tell(`You caught ${this.caught[1]}. Back in the water it goes.`); this.after(4, () => { this.line = 'idle'; });
    } else if (this.line !== 'waiting') { this.line = 'waiting'; this.tell('The line is in the water. Wait for a bite.'); this.wait(); }
    this.changed();
  }
  private wait() { this.after(1.5 + Math.random() * 2, () => { this.line = 'bite'; this.tell('A bite! Reel it in.'); this.after(8, () => { this.line = 'waiting'; this.tell('It got away. The line is still in the water.'); this.wait(); }); }); }
  /** Walking off, or opening something, puts the rod away. */
  stop() { if (this.line === 'idle') return; clearTimeout(this.timer); this.line = 'idle'; this.changed(); }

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
    if (this.line === 'caught') out.push({ y: y + 2, draw: (cx) => stamp(cx, this.caught[0], x - 8, y - 48) });
    return out;
  }
}
