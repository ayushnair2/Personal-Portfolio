/* The fishing bar on screen, by keyboard, mouse or touch, and the page of fish caught so far. Both are kept in this browser only. */
import { loadPicture } from '../village/data';
import { calm } from '../village/motion';
import { show } from './panels';
import { allFish, Reel, type Fish } from './reel';

const KEY = 'village-fish', box = document.getElementById('reel') as HTMLDialogElement, page = document.getElementById('fish-page') as HTMLDialogElement, get = <T extends Element>(part: string) => box.querySelector<T>(part)!;
const canvas = get<HTMLCanvasElement>('canvas'), cx = canvas.getContext('2d')!, easy = get<HTMLInputElement>('#easy'), status = get<HTMLElement>('.status');
interface Kept { caught: Record<string, number>; easy: boolean }
export function readCatch(text: string | null): Kept {
  try { const k = JSON.parse(text ?? '{}') as Partial<Kept> | null; return { caught: Object.fromEntries(allFish.flatMap(({ id }) => { const n = k?.caught?.[id]; return Number.isInteger(n) && n! > 0 ? [[id, Math.min(n!, 999)]] : []; })), easy: k?.easy === true }; } catch { return { caught: {}, easy: false }; }
}
let kept: Kept = { caught: {}, easy: false }; try { const text = localStorage.getItem(KEY); kept = readCatch(text); if (!text) kept.easy = calm(); } catch { /* storage is blocked */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* it lasts for this visit */ } };

let art: Promise<ImageBitmap> | undefined, held = false;
/** Fetched when the line goes in, so it is there by the first bite. */
export const prepare = () => { art ??= loadPicture('fishing').catch((e: unknown) => { art = undefined; throw e; }); art.catch(() => {}); };

/** Where things sit in fishing.png and on the frame, in art pixels. The water is 142 tall. */
const TOP = 4, LEFT = 17, METER = { x: 32, bottom: 145, tall: 140 };
function paint(picture: ImageBitmap, reel: Reel, time: number) {
  const bar = Math.round(reel.bar / 4) + TOP, tall = Math.round(reel.height / 4), shake = reel.on || calm() ? 0 : Math.floor(time / 60) % 2, full = Math.round(Math.max(0, Math.min(1, reel.progress)) * METER.tall);
  cx.clearRect(0, 0, 38, 150); cx.drawImage(picture, 0, 0, 38, 150, 0, 0, 38, 150);
  cx.globalAlpha = reel.on ? 1 : 0.55; cx.drawImage(picture, 40, 22, 9, 2, LEFT, bar - 2, 9, 2); cx.drawImage(picture, 40, 25, 9, 1, LEFT, bar, 9, tall - 4); cx.drawImage(picture, 40, 29, 9, 2, LEFT, bar + tall - 4, 9, 2); cx.globalAlpha = 1;
  cx.drawImage(picture, 40, 0, 20, 20, LEFT - 6 + shake, Math.round(reel.fish / 4) + TOP - 7, 20, 20);
  cx.fillStyle = `rgb(${Math.round(Math.min(1, 2 - 2 * reel.progress) * 255)},${Math.round(Math.min(1, 2 * reel.progress) * 255)},0)`; cx.fillRect(METER.x, METER.bottom - full, 4, full);
}

export type Landed = 'caught' | 'perfect' | 'lost';
/** Plays one fish. Closing the box lets it go. */
export async function play(fish: Fish, from: HTMLElement): Promise<Landed> {
  prepare(); const picture = await art!; easy.checked = kept.easy; held = false; status.textContent = 'Keep the green bar on the fish until the meter is full.';
  let reel = new Reel(fish, easy.checked); easy.onchange = () => { kept.easy = easy.checked; save(); reel = new Reel(fish, easy.checked); };
  show(box, from, get<HTMLElement>('.hold'));
  return new Promise((done) => {
    let id = 0, last = 0, left = -0.6, over: Landed | null = null; // a short pause before the fish moves
    const frame = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; left += dt;
      while (left >= 1 / 60 && reel.state === 'playing') { reel.tick(held); left -= 1 / 60; }
      paint(picture, reel, now); if (reel.state === 'playing') { id = requestAnimationFrame(frame); return; }
      over = reel.state === 'lost' ? 'lost' : reel.perfect ? 'perfect' : 'caught'; if (over !== 'lost') { kept.caught[fish.id] = (kept.caught[fish.id] ?? 0) + 1; save(); } box.close();
    };
    id = requestAnimationFrame(frame);
    box.addEventListener('close', () => { cancelAnimationFrame(id); held = false; done(over ?? 'lost'); }, { once: true });
  });
}
const control = (e: Event) => (e.target as Element).closest('.close, label, input');
box.addEventListener('pointerdown', (e) => { if (!control(e)) { e.preventDefault(); held = true; } }); for (const up of ['pointerup', 'pointercancel', 'blur']) addEventListener(up, () => { held = false; });
box.addEventListener('contextmenu', (e) => e.preventDefault());
const lifts = (e: KeyboardEvent) => [' ', 'e', 'enter', 'arrowup', 'w'].includes(e.key.toLowerCase());
box.addEventListener('keydown', (e) => { if (lifts(e) && !control(e) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); held = true; } }); box.addEventListener('keyup', (e) => { if (lifts(e)) held = false; });

/** The fish found so far. The rest stay dark, with a word about when to look. */
export function openFish(from: HTMLElement) {
  let found = 0;
  for (const row of page.querySelectorAll<HTMLElement>('[data-fish]')) { const n = kept.caught[row.dataset.fish!] ?? 0; if (n) found++; row.classList.toggle('found', n > 0); row.querySelector('h3')!.textContent = n ? row.dataset.name! : 'Not caught yet'; row.querySelector('.count')!.textContent = n ? `Caught ${n}. ` : ''; }
  page.querySelector('.found-all')!.textContent = `${found} of ${allFish.length} caught.`; show(page, from, page.querySelector('h2')!); page.querySelector('.panel-body')!.scrollTop = 0;
}
