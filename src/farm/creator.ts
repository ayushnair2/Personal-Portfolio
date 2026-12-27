/* The character page. It opens on a first visit and from "Change character". */
import { choices, dress, hairColor, pantsColor, pantsName, parts, randomLook, skinTone, type Look, type Part } from '../village/dress';
import type { Way } from '../village/data';
import { calm } from '../village/motion';
import { sharpen } from '../sharp';
import { show } from './panels';
import { cleanName, type Visitor } from './visitor';

const WAYS: Way[] = ['down', 'right', 'up', 'left'];
const describe: Record<Part, (i: number) => string> = {
  skin: (i) => `${i + 1} of ${choices.skin}`, hair: (i) => `${i + 1} of ${choices.hair}`, hairColor: (i) => hairColor(i).name,
  shirt: (i) => `${i + 1} of ${choices.shirt}`, pants: pantsName, pantsColor: (i) => pantsColor(i).name,
};
const swatch: Partial<Record<Part, (i: number) => string>> = { skin: skinTone, hairColor: (i) => hairColor(i).hex, pantsColor: (i) => pantsColor(i).hex };

export class Creator {
  private page = document.getElementById('creator') as HTMLDialogElement;
  private name = this.page.querySelector<HTMLInputElement>('#visitor-name')!;
  private view = this.page.querySelector('canvas')!.getContext('2d')!;
  private look: Look = randomLook();
  private hat = false;
  private sheet!: HTMLCanvasElement;
  private way = 0;
  private done: ((visitor: Visitor | null) => void) | null = null;

  constructor(private wardrobe: CanvasImageSource, private mirror: CanvasImageSource) {
    const { page } = this, on = (part: string, run: () => void) => page.querySelector(part)!.addEventListener('click', run);
    this.view.imageSmoothingEnabled = false;
    for (const button of page.querySelectorAll<HTMLElement>('[data-part]')) button.addEventListener('click', () => {
      const part = button.dataset.part as Part, n = choices[part]; this.look = { ...this.look, [part]: (this.look[part] + Number(button.dataset.step) + n) % n }; this.refresh();
    });
    on('.random', () => { this.look = randomLook(); this.refresh(); });
    on('.turn', () => { this.way = (this.way + 1) % 4; this.turnedAt = performance.now(); this.paint(0); });
    on('.leave', () => page.close());
    page.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); this.finish({ name: cleanName(this.name.value), look: this.look }); });
    addEventListener('resize', () => { if (document.activeElement === this.name) this.name.scrollIntoView({ block: 'nearest' }); }); // a keyboard that shrinks the page
    page.addEventListener('close', () => this.finish(null)); // Skip, Cancel and Escape all end here
  }

  /** Resolves with the chosen character, or null when the visitor skips or cancels. `hat` is the straw hat from the journal, when they wear it. */
  open(now: Visitor | null, from: HTMLElement, hat = false): Promise<Visitor | null> {
    this.hat = hat;
    this.look = now?.look ?? randomLook(); this.name.value = now?.name ?? ''; this.way = 0; this.turnedAt = performance.now();
    this.page.querySelector('.start')!.textContent = now ? 'Done' : 'Start'; this.page.querySelector('.leave')!.textContent = now ? 'Cancel' : 'Skip';
    this.refresh(); show(this.page, from, this.page.querySelector('h2')!); sharpen(this.page);
    const tick = (t: number) => { if (!this.page.open) return; if (!calm()) this.paint(t); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    return new Promise((resolve) => { this.done = resolve; });
  }

  private finish(visitor: Visitor | null) { const { done } = this; this.done = null; if (this.page.open) this.page.close(); done?.(visitor); }

  private refresh() {
    for (const part of parts) {
      const value = this.page.querySelector<HTMLElement>(`#pick-${part}`)!, colour = swatch[part]?.(this.look[part]);
      value.querySelector('.value')!.textContent = describe[part](this.look[part]); if (colour) value.querySelector<HTMLElement>('.swatch')!.style.background = colour;
    }
    this.sheet = dress(this.look, this.wardrobe, this.hat); this.paint(performance.now());
  }

  private turnedAt = 0;
  /** Walks on the spot and turns every second and a half. Stands still with reduced motion. */
  private paint(t: number) {
    if (t - this.turnedAt > 1500 && !calm()) { this.way = (this.way + 1) % 4; this.turnedAt = t; }
    const step = calm() || !t ? 0 : 1 + (Math.floor(t / 150) % 4), row = { down: 0, right: 1, up: 2, left: 3 }[WAYS[this.way]!]!;
    this.view.clearRect(0, 0, 32, 48); this.view.drawImage(this.mirror, 0, 0); this.view.drawImage(this.sheet, step * 16, row * 32, 16, 32, 8, 10, 16, 32);
  }
}
