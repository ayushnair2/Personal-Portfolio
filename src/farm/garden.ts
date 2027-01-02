/* The visitor's garden: six beds that are planted, watered twice and picked. What grows suits the season, and it is kept in this browser only. */
import { loadPicture, type Point } from '../village/data';
import { calm } from '../village/motion';
import type { Season } from '../village/season';
import type { Standing } from '../village/scene';
import type { World } from '../village/world';
import grown from './crops.json';

/** One watering carries a crop half of the way. */
export const HALF = 45_000;
export const KEY = 'village-garden';
/** crop: which of the season's three. water: when it was watered, at most twice. */
export interface Bed { crop: number; water: number[] }
export interface Patch { next: number; beds: (Bed | null)[] }
export interface Saved { picked: number; patches: Partial<Record<Season, Patch>> }

/** From 0 to 1, by the clock, so it goes on growing while nobody looks. */
export const growth = (bed: Bed, now: number) => bed.water.reduce((sum, at) => sum + Math.min(HALF, Math.max(0, now - at)), 0) / (HALF * 2);
export const ripe = (bed: Bed, now: number) => growth(bed, now) >= 1;
/** Dry soil: never watered, or the first watering is used up. */
export const thirsty = (bed: Bed, now: number) => bed.water.length < 2 && growth(bed, now) >= bed.water.length / 2;
export const stage = (bed: Bed, now: number) => Math.min(4, Math.floor(growth(bed, now) * 4));
export const pour = (bed: Bed, now: number) => { if (!thirsty(bed, now)) return false; bed.water.push(now); return true; };

/** Whatever was saved, made safe to use. A clock that was set back must not stop a bed for good. */
export function read(text: string | null, beds: number, now: number): Saved {
  const out: Saved = { picked: 0, patches: {} };
  try {
    const was = JSON.parse(text ?? '{}') as Partial<Saved> | null; if (Number.isInteger(was?.picked) && was!.picked! > 0) out.picked = was!.picked!;
    for (const season of Object.keys(grown) as Season[]) {
      const p = was?.patches?.[season]; if (!p || !Array.isArray(p.beds)) continue; const known = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < grown[season].length;
      out.patches[season] = { next: known(p.next) ? p.next : 0, beds: Array.from({ length: beds }, (_, i) => { const b = p.beds[i]; return b && known(b.crop) && Array.isArray(b.water) ? { crop: b.crop, water: b.water.filter((t) => Number.isFinite(t)).slice(0, 2).map((t) => Math.min(t, now)) } : null; }) };
    }
  } catch { /* an unreadable note is an empty garden */ }
  return out;
}

const named = (word: string) => word[0]!.toUpperCase() + word.slice(1), a = (word: string) => `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;

export class Garden {
  private saved: Saved; private seen = ''; private pop: { at: Point; row: number; until: number } | null = null;
  static async open(world: World, tell: (text: string) => void, changed: () => void) { return new Garden(world, await loadPicture('garden'), tell, changed); }
  /** `changed` paints again and refreshes the prompt. */
  private constructor(private world: World, private art: ImageBitmap, private tell: (text: string) => void, private changed: () => void) {
    let text: string | null = null; try { text = localStorage.getItem(KEY); } catch { /* private mode: the garden lasts as long as the page */ }
    this.saved = read(text, world.v.garden.beds.length, Date.now()); setInterval(() => { if (!document.hidden) this.look(); }, 1000); this.look();
  }
  private get crops() { return grown[this.world.season] as [string, number][]; }
  private get patch() { return (this.saved.patches[this.world.season] ??= { next: 0, beds: this.world.v.garden.beds.map(() => null) }); }
  private keep() { try { localStorage.setItem(KEY, JSON.stringify(this.saved)); } catch { /* kept for this visit only */ } }
  private name(crop: number) { return this.crops[crop]![0]; }
  /** Once a second: rain waters the beds, and the page hears when something looks different. */
  private look() {
    const now = Date.now(), { beds } = this.patch; if (this.world.skies.now === 'rain' && beds.filter((b) => b && pour(b, now)).length) this.keep();
    const seen = this.world.season + beds.map((b) => (b ? `${b.crop}${stage(b, now)}${thirsty(b, now)}` : '-')).join(); if (seen !== this.seen) { this.seen = seen; this.changed(); }
  }

  get seeds() { return this.crops.map(([name]) => named(name)); }
  get next() { return this.patch.next; }
  choose(crop: number) { this.patch.next = crop; this.keep(); this.tell(`${named(this.name(crop))} it is. Pick an empty bed to plant.`); this.changed(); }

  /** Finishes "Press E to". */
  does(i: number) {
    const bed = this.patch.beds[i], now = Date.now(); if (!bed) return `plant ${this.name(this.patch.next)} seeds`;
    return `${ripe(bed, now) ? 'pick' : thirsty(bed, now) ? 'water' : 'look at'} the ${this.name(bed.crop)}`;
  }
  /** One press does the next thing this bed needs. */
  tend(i: number) {
    const { beds, next } = this.patch, bed = beds[i], now = Date.now(), wet = this.world.skies.now === 'rain';
    if (!bed) { beds[i] = { crop: next, water: wet ? [now] : [] }; this.tell(`${named(this.name(next))} seeds are in. ${wet ? 'The rain waters them.' : 'Now water them.'}`); }
    else if (ripe(bed, now)) {
      beds[i] = null; this.saved.picked++; this.pop = { at: this.world.v.garden.beds[i]!, row: this.crops[bed.crop]![1], until: performance.now() + 1400 }; const { picked } = this.saved;
      this.tell(`You picked ${a(this.name(bed.crop))}. ${picked === 1 ? 'The first from this garden.' : `That makes ${picked} from this garden.`}`);
    } else if (pour(bed, now)) this.tell(bed.water.length === 1 ? 'Watered. It needs water once more when the soil is dry.' : 'Watered. It will be ripe in under a minute.');
    else this.tell(`Growing. ${bed.water.length === 1 ? 'The soil is still wet.' : 'It has all the water it needs.'}`);
    this.keep(); this.look(); this.changed();
  }

  /** Wet soil lies on the ground. Crops stand on it. */
  standing(): Standing[] {
    const { beds } = this.patch, now = Date.now(), out: Standing[] = [], snow = this.world.season === 'winter' ? 32 : 0, { art } = this;
    this.world.v.garden.beds.forEach(([x, y], i) => {
      const bed = beds[i]; if (!bed) return; const row = this.crops[bed.crop]![1] * 32, step = stage(bed, now) * 16;
      if (!thirsty(bed, now) && !ripe(bed, now)) out.push({ y: -1, draw: (cx) => cx.drawImage(art, 96, snow, 16, 16, x - 8, y - 16, 16, 16) });
      out.push({ y: step ? y - 3 : -0.5, draw: (cx) => cx.drawImage(art, step, row, 16, 32, x - 8, y - 35, 16, 32) });
    });
    const { pop } = this, left = pop ? pop.until - performance.now() : 0; if (pop && left > 0) out.push({ y: 9999, draw: (cx) => cx.drawImage(art, 80, pop.row * 32, 16, 16, pop.at[0] - 8, pop.at[1] - 32 - (calm() ? 0 : Math.round(Math.min(1, (1400 - left) / 300) * 12)), 16, 16) });
    return out;
  }
}
