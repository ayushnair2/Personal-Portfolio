/* Reduced motion, and the one timer each page runs. */
const query = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => query.matches;
export const onCalmChange = (run: () => void) => query.addEventListener('change', run);

/** Calls `frame` with the seconds since the last one. Stops while the tab is hidden. */
export class Loop {
  private id = 0;
  constructor(private frame: (dt: number) => void) {}
  get running() { return this.id !== 0; }
  start() {
    if (this.id || document.hidden) return;
    let last = performance.now(), pace = 0;
    const tick = (now: number) => {
      this.id = requestAnimationFrame(tick);
      let dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      // browsers report frames up to a millisecond early or late; the usual gap between them gives even steps on any screen
      if (Math.abs(dt - pace) < pace * 0.2) { pace += (dt - pace) * 0.05; dt = pace; } else pace = dt;
      this.frame(dt);
    };
    this.id = requestAnimationFrame(tick);
  }
  stop() { cancelAnimationFrame(this.id); this.id = 0; }
}
