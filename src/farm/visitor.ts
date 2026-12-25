/* The visitor's character, remembered in this browser only. Every part works when storage is blocked. */
import { choices, parts, type Look } from '../village/dress';

export interface Visitor { name: string; look: Look }
export const NAME_LENGTH = 12;
const KEY = 'village-visitor', GREETED = 'village-greeted';

/** Any text becomes a short, single-line name. It is only ever shown as plain text. */
export const cleanName = (text: string) => [...text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim()].slice(0, NAME_LENGTH).join('').trim();

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); return localStorage.getItem(key) === value; } catch { return false; } };

/** The saved character, or null when there is none or it is damaged. */
export function savedVisitor(): Visitor | null {
  try {
    const saved: unknown = JSON.parse(read(KEY) ?? 'null'); if (!saved || typeof saved !== 'object') return null;
    const { name, look } = saved as Partial<Visitor>; if (typeof name !== 'string' || !look) return null;
    if (!parts.every((p) => Number.isInteger(look[p]) && look[p] >= 0 && look[p] < choices[p])) return null;
    return { name: cleanName(name), look };
  } catch { return null; }
}
export const saveVisitor = (visitor: Visitor) => write(KEY, JSON.stringify(visitor));

/** With storage blocked, the tab's own name keeps the greeting from coming back when the page is loaded again. */
export const wasGreeted = () => read(GREETED) === 'yes' || window.name === GREETED;
export const setGreeted = () => { if (!write(GREETED, 'yes')) window.name = GREETED; };
