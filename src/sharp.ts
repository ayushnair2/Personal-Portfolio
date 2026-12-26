/* Keeps the pixel letters sharp. Centred text and shared columns can start between two screen pixels, which blurs every letter in them, so each block of text moves by that fraction. */
const inline = (el: Element) => getComputedStyle(el).display === 'inline', shifts = new WeakMap<Element, number>();
let blocks: HTMLElement[] = [];

/** The first piece of visible text in a block. */
function firstText(el: Element): Text | null {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => ((n as Text).data.trim() && !n.parentElement!.closest('.sr-only') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP));
  return walk.nextNode() as Text | null;
}
function snap(some: HTMLElement[]) {
  const d = devicePixelRatio || 1, range = document.createRange(), moves: [HTMLElement, number][] = [];
  for (const el of some) { // measure everything first, then move. Browsers already put the lines themselves on whole pixels, so only the sideways part is needed
    const text = firstText(el); if (!text) continue;
    range.selectNodeContents(text); const r = range.getClientRects()[0]; if (!r?.width) continue;
    let x = r.left; for (let up: Element | null = el; up; up = up.parentElement) x -= shifts.get(up) ?? 0;
    const off = Math.round(x * d) / d - x; moves.push([el, Math.abs(off) < 0.002 ? 0 : off]);
  }
  for (const [el, x] of moves) if (x !== (shifts.get(el) ?? 0)) { shifts.set(el, x); el.style.translate = x ? `${x}px` : ''; }
}
const watch = new ResizeObserver((list) => snap(list.map((e) => e.target as HTMLElement)));

/** Finds the blocks of text inside an element. Call it again for text that a script adds. */
export function sharpen(root: ParentNode = document.body) {
  const found = new Set<HTMLElement>(), walk = document.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT, (n) => ((n as Text).data.trim() && !n.parentElement!.closest('script,style,noscript,.sr-only,.code') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP));
  while (walk.nextNode()) { let el = walk.currentNode.parentElement!; while (inline(el) && el.parentElement) el = el.parentElement; found.add(el); }
  const inner = [...found].filter((el) => ![...found].some((other) => other !== el && el.contains(other))); // a block inside a block would move twice
  blocks = [...new Set([...blocks.filter((b) => b.isConnected), ...inner])]; for (const b of inner) watch.observe(b); snap(inner);
}
const all = () => snap(blocks);
sharpen(); void document.fonts.ready.then(all); addEventListener('load', all); addEventListener('resize', all); new ResizeObserver(all).observe(document.body);
