/* Light rain or snow on some days. The date in Toronto decides, so everyone who visits that day sees the same. */
import { loadPicture, type Box } from './data';
import type { Season } from './season';

export type Weather = 'clear' | 'rain' | 'snow';
const KEY = 'village-weather';

/** Made once. A new one for every question leaves the browser thousands to clear away, and the village stops while it does. */
const toronto = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', dateStyle: 'short' });
/** About one day in three, and nearly half of the days in winter. */
export function wetDay(when: Date, season: Season): boolean {
  const day = toronto.format(when); let n = 2166136261;
  for (const letter of day) n = Math.imul(n ^ letter.charCodeAt(0), 16777619) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 2246822507) >>> 0; n = (n ^ (n >>> 13)) >>> 0; // spreads out days that follow each other
  return n / 4294967296 < (season === 'winter' ? 0.45 : 0.3);
}

interface Drop { x: number; y: number; frame: number; wait: number }
/** A drop moves or splashes every 70 milliseconds, and snow has 16 frames of 75, as in the game. */
const BEAT = 70, FLAKES = 75, TILE = 16, SHEET = 128;

export class Skies {
  /** what the visitor asked for, or null for whatever the day brings */
  private asked: boolean | null = null;
  private art?: ImageBitmap; private snow?: HTMLCanvasElement; private fetching = false;
  private drops: Drop[] = []; private time = 0;
  constructor(private season: () => Season) { try { if (localStorage.getItem(KEY) === 'off') this.asked = false; } catch { /* storage is blocked */ } this.fetch(); }

  /** what the day brings, worked out again each minute and each season, not for every frame */
  private brings = { minute: -1, season: '' as Season | '', wet: false };
  private get wet() {
    const minute = Math.floor(Date.now() / 60000), season = this.season();
    if (minute !== this.brings.minute || season !== this.brings.season) this.brings = { minute, season, wet: wetDay(new Date(), season) };
    return this.brings.wet;
  }
  get now(): Weather { return this.asked ?? this.wet ? (this.season() === 'winter' ? 'snow' : 'rain') : 'clear'; }
  /** Turning it off is remembered. */
  toggle() { this.asked = this.now === 'clear'; try { if (this.asked) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch { /* storage is blocked */ } this.fetch(); }

  /** The picture is only fetched on a day that needs it. */
  private fetch() {
    if (this.art || this.fetching || this.now === 'clear') return; this.fetching = true;
    void loadPicture('weather').then((art) => {
      this.art = art; const c = document.createElement('canvas'); c.width = SHEET * 16; c.height = SHEET; const cx = c.getContext('2d')!;
      for (let f = 0; f < 16; f++) for (let y = 0; y < SHEET; y += TILE) for (let x = 0; x < SHEET; x += TILE) cx.drawImage(art, f * TILE, 0, TILE, TILE, f * SHEET + x, y, TILE, TILE);
      this.snow = c;
    }).catch(() => {}).finally(() => { this.fetching = false; });
  }

  step(dt: number) {
    this.time += dt * 1000;
    if (this.now !== 'rain') return;
    for (const d of this.drops) {
      d.wait += dt * 1000; if (d.wait < BEAT) continue; d.wait = 0;
      if (d.frame) { if (++d.frame > 3) { d.frame = 0; d.x = Math.random() * 4000; d.y = Math.random() * 4000; } }
      else if (Math.random() < 0.1) d.frame = 1; else { d.x -= 4; d.y += 8; }
    }
  }

  draw(cx: CanvasRenderingContext2D, [ox, oy, w, h]: Box) {
    const now = this.now, { art, snow } = this; if (now === 'clear' || !art || !snow) { this.fetch(); return; }
    if (now === 'snow') {
      const f = (Math.floor(this.time / FLAKES) % 16) * SHEET;
      for (let y = Math.floor(oy / SHEET) * SHEET; y < oy + h; y += SHEET) for (let x = Math.floor(ox / SHEET) * SHEET; x < ox + w; x += SHEET) cx.drawImage(snow, f, 0, SHEET, SHEET, x, y, SHEET, SHEET);
      return;
    }
    cx.fillStyle = 'rgba(24,34,84,.2)'; cx.fillRect(Math.floor(ox), Math.floor(oy), Math.ceil(w) + 2, Math.ceil(h) + 2);
    const n = Math.min(260, Math.round((w * h) / 1300)), round = (at: number, size: number) => ((at % size) + size) % size, across = w + 32, down = h + 32;
    while (this.drops.length < n) this.drops.push({ x: Math.random() * 4000, y: Math.random() * 4000, frame: 0, wait: Math.random() * BEAT });
    for (let i = 0; i < n; i++) { const d = this.drops[i]!; cx.drawImage(art, d.frame * TILE, TILE, TILE, TILE, Math.round(round(d.x - ox, across) - 16 + ox), Math.round(round(d.y - oy, down) - 16 + oy), TILE, TILE); }
  }
}
