/* The game's dialogue box: one person, one line that types itself out, and a few answers. */
import { calm } from '../village/motion';
import { sharpen } from '../sharp';
import { show } from './panels';

export interface Answer { label: string; run?: () => void }
export interface Line {
  who: string; text: string; answers: Answer[];
  /** the answers are there from the start, for a visitor in a hurry */
  atOnce?: boolean;
  /** a 64 by 64 portrait, or the face from a character sheet. None for a note */
  face?: { portrait: string } | { sheet: CanvasImageSource };
}

const box = document.getElementById('talk') as HTMLDialogElement, find = <T extends Element>(part: string) => box.querySelector<T>(part)!;
const portrait = find<HTMLImageElement>('.portrait img'), face = find<HTMLCanvasElement>('.portrait canvas'), line = find<HTMLElement>('.line'), answers = find<HTMLElement>('.answers');

/** The game's pace: one letter every 30 milliseconds. */
const LETTER = 30;
let typing = 0, whole = '';
/** The whole line is in the page from the start, so nothing moves and screen readers get all of it. Letters still to come are see-through. */
function type(text: string, atOnce = false) {
  finish(); whole = text; answers.classList.toggle('wait', !atOnce); if (calm()) { finish(); return; }
  const letters = [...text], rest = document.createElement('span'), shown = document.createTextNode(''); rest.className = 'rest'; rest.textContent = text; line.replaceChildren(shown, rest);
  let start = 0, n = 0; const tick = (now: number) => {
    start ||= now; const next = Math.min(letters.length, Math.floor((now - start) / LETTER)); if (next >= letters.length) { finish(); return; }
    if (next !== n) { n = next; shown.data = letters.slice(0, n).join(''); rest.textContent = letters.slice(n).join(''); }
    typing = requestAnimationFrame(tick);
  };
  typing = requestAnimationFrame(tick);
}
/** Shows the full line and its answers. True when there was something left to type. */
function finish(): boolean { const was = typing !== 0; cancelAnimationFrame(typing); typing = 0; line.textContent = whole; answers.classList.remove('wait'); return was; }

const faces = new Map<string, HTMLImageElement>();
/** Loads and unpacks a portrait before it is needed. */
export function ready(path: string) { if (faces.has(path)) return; const image = new Image(); image.src = path; faces.set(path, image); image.decode().catch(() => faces.delete(path)); }

export function say(words: Line, from: HTMLElement) {
  find('h2').textContent = words.who;
  const picture = words.face, drawn = !!picture && 'sheet' in picture; box.classList.toggle('no-face', !picture); box.classList.toggle('long', words.text.length > 240); portrait.hidden = drawn || !picture; face.hidden = !drawn;
  if (picture && 'sheet' in picture) { const cx = face.getContext('2d')!; cx.imageSmoothingEnabled = false; cx.clearRect(0, 0, 32, 32); cx.drawImage(picture.sheet, 0, 0, 16, 32, 8, 0, 16, 32); } else if (picture) portrait.src = picture.portrait;
  answers.replaceChildren(...words.answers.map(({ label, run }) => {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
    button.addEventListener('click', () => { box.close(); run?.(); }); return button;
  }));
  type(words.text, words.atOnce); // always as text, never as HTML
  if (!box.open) show(box, from, find('h2')); else find<HTMLElement>('h2').focus();
  sharpen(box);
}
// a click or a key shows the rest of the line at once; after that, a click on the village behind the box closes it
box.addEventListener('click', (e) => { if (!finish() && e.target === box) box.close(); });
box.addEventListener('keydown', (e) => { if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== 'Escape' && e.key !== 'Shift' && finish() && e.key !== 'Tab' && !(e.target as Element).closest('.answers')) e.preventDefault(); });
box.addEventListener('close', () => { finish(); });
