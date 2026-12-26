/* The five place panels. The browser keeps the page behind an open one out of reach. */
import type { PlaceId } from '../content';
import type { Part } from '../village/data';

const opener = new WeakMap<HTMLDialogElement, HTMLElement>();
const get = (id: string) => document.getElementById(id)!;
export const dialogOpen = () => document.querySelector('dialog[open]') !== null;

/** Shows a dialog, moves focus into it, and gives focus back when it closes. */
export function show(dialog: HTMLDialogElement, from: HTMLElement, focus: HTMLElement) { opener.set(dialog, from); dialog.showModal(); focus.focus({ preventScroll: true }); }

export function openPanel(id: PlaceId, from: HTMLElement, part?: Part) {
  const panel = get(`panel-${id}`) as HTMLDialogElement;
  show(panel, from, panel.querySelector('h2')!); panel.querySelector('.panel-body')!.scrollTop = 0;
  if (part) document.getElementById(`part-${part}`)?.scrollIntoView({ block: 'start' });
}

export function setUpDialogs(closed: () => void) {
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', (e) => { // moved by hand: Safari's Tab skips links and buttons
      if (e.key !== 'Tab') return;
      e.preventDefault(); const stops = [...dialog.querySelectorAll<HTMLElement>('a[href], button, input, .panel-body[tabindex]')].filter((s) => s.offsetParent), n = stops.length, i = stops.indexOf(document.activeElement as HTMLElement);
      stops[e.shiftKey ? (i <= 0 ? n - 1 : i - 1) : (i + 1) % n]?.focus();
    });
    dialog.addEventListener('close', () => { if (!dialogOpen()) opener.get(dialog)?.focus({ preventScroll: true }); closed(); });
    if (!dialog.classList.contains('panel')) continue;
    dialog.addEventListener('click', (e) => { const r = dialog.getBoundingClientRect(); if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close(); });
  }
}
