/* The game's dialogue box: one person, one line, and a few answers. */
import { show } from './panels';

export interface Answer { label: string; run?: () => void }
export interface Line {
  who: string; text: string; answers: Answer[];
  /** a 64 by 64 portrait, or the face from a character sheet. None for a note */
  face?: { portrait: string } | { sheet: CanvasImageSource };
}

const box = document.getElementById('talk') as HTMLDialogElement, find = <T extends Element>(part: string) => box.querySelector<T>(part)!;
const portrait = find<HTMLImageElement>('.portrait img'), face = find<HTMLCanvasElement>('.portrait canvas');

export function say(line: Line, from: HTMLElement) {
  find('h2').textContent = line.who; find('.line').textContent = line.text; // always as text, never as HTML
  const picture = line.face, drawn = !!picture && 'sheet' in picture; find<HTMLElement>('.portrait').hidden = !picture; portrait.hidden = drawn; face.hidden = !drawn;
  if (picture && 'sheet' in picture) { const cx = face.getContext('2d')!; cx.imageSmoothingEnabled = false; cx.clearRect(0, 0, 16, 16); cx.drawImage(picture.sheet, 0, 1, 16, 16, 0, 0, 16, 16); } else if (picture) portrait.src = picture.portrait;
  find('.answers').replaceChildren(...line.answers.map(({ label, run }) => {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
    button.addEventListener('click', () => { box.close(); run?.(); }); return button;
  }));
  if (!box.open) show(box, from, find('h2')); else find<HTMLElement>('h2').focus();
}
// a click on the village behind the box closes it
box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
