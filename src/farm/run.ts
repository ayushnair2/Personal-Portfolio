/* A short timed run round the trail: three, two, one, six checkpoints in order, and back to the start. Loaded with the trail. The best time is kept in this browser only. */
import type { Box, Point, Trail } from '../village/data';
import { calm } from '../village/motion';
import type { Scene, Standing } from '../village/scene';
import { medalFor, readBest, tidy, type Medal } from './medals';

const KEY = 'village-run', NEAR = 30;
export interface Result { seconds: number | null; medal?: Medal; best: number | null; isBest: boolean }

export class Run {
  state: 'idle' | 'count' | 'on' = 'idle';
  next = 0;
  private clock = 0; private left = 0; private said = 0; private timed = true;
  best: number | null = null;
  private hud = document.getElementById('run')!;
  /** `tell` shows and announces a line. `over` is called at the finish. */
  constructor(private plan: Trail, private scene: Scene, private tell: (text: string) => void, private over: (result: Result) => void) { try { this.best = readBest(localStorage.getItem(KEY)); } catch { /* storage is blocked, so it lasts for this visit */ } }

  get active() { return this.state !== 'idle'; }
  /** Nobody moves before the start. */
  get holding() { return this.state === 'count'; }
  /** With reduced motion there is no countdown and no clock, only the checkpoints. */
  start() {
    this.next = 0; this.clock = 0; this.left = 3; this.said = 4; this.timed = !calm(); this.state = this.timed ? 'count' : 'on'; this.hud.hidden = false; this.show();
    if (!this.timed) this.tell('Reduced motion is on, so this is a walk without a clock. The bubble marks the next checkpoint.');
  }
  stop() { if (!this.active) return; this.state = 'idle'; this.hud.hidden = true; }

  step(dt: number, me: Point) {
    if (this.state === 'count') { this.left -= dt; const n = Math.ceil(this.left); if (n < this.said) { this.said = n; this.tell(n > 0 ? `${n}` : 'Go! Follow the bubble.'); this.show(); } if (this.left <= 0) this.state = 'on'; return; }
    if (this.state !== 'on') return; this.clock += dt; this.pass(me); this.show();
  }
  /** Has someone at this spot reached the next checkpoint, or the finish after the last? */
  pass([x, y]: Point) {
    if (this.state !== 'on') return; const [a, b] = this.goal; if (Math.hypot(a - x, b - y) > NEAR) return;
    this.next++; const all = this.plan.flags.length;
    if (this.next <= all) { this.tell(this.next === all ? 'Last checkpoint. Now back to the start.' : `Checkpoint ${this.next} of ${all}.`); this.show(); return; }
    const seconds = this.timed ? tidy(this.clock) : null, isBest = seconds !== null && (this.best === null || seconds < this.best); this.stop();
    if (isBest) { this.best = seconds; try { localStorage.setItem(KEY, JSON.stringify({ best: seconds })); } catch { /* storage is blocked */ } }
    this.over({ seconds, medal: seconds === null ? undefined : medalFor(seconds), best: this.best, isBest });
  }
  private get goal(): Point { return this.plan.flags[this.next] ?? this.plan.start; }

  private show() {
    const [clock, flags] = this.hud.querySelectorAll('span') as unknown as [HTMLElement, HTMLElement], set = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };
    set(clock, !this.timed ? 'No clock' : this.state === 'count' ? 'Get ready' : tidy(this.clock).toFixed(1)); set(flags, `${Math.min(this.next, this.plan.flags.length)}/${this.plan.flags.length}`);
  }

  /** The flags, and a bubble over the next one. When that is out of view the bubble waits at the edge of the screen, on the side to run to. */
  standing([ox, oy, w, h]: Box): Standing[] {
    const { kit } = this.scene, [bx, by] = kit.boxes.flag!, frame = calm() ? 0 : Math.floor(performance.now() / 140) % 5;
    const out: Standing[] = this.plan.flags.flatMap(([x, y], i) => (x < ox - 40 || x > ox + w + 40 || y < oy || y > oy + h + 40 ? [] : [-1, 1].map((side): Standing => ({ y: y + side * 20 + 8, draw: (cx) => { if (this.active && i < this.next) cx.globalAlpha = 0.45; cx.drawImage(kit.sprites, bx + frame * 16, by, 16, 16, x - 8, y + side * 20 - 8, 16, 16); cx.globalAlpha = 1; } }))));
    if (this.state !== 'on') return out;
    const [a, b] = this.goal, x = Math.max(ox + 12, Math.min(ox + w - 12, a)), y = Math.max(oy + 44, Math.min(oy + h - 24, b));
    out.push({ y: 9999, draw: (cx) => this.scene.bubble(cx, 'alert', x, y, 20) }); return out;
  }
}
