/* The game's fishing bar, as numbers only: hold to lift the bar, let go and it sinks, and keep it on the fish. Everything runs in sixtieths of a second on a track 568 tall, like the game. */
import list from './fish.json';
import type { Season } from '../village/season';
import type { Sky } from '../village/light';

export type Motion = 'mixed' | 'dart' | 'smooth' | 'sinker' | 'floater';
/** hours: when it bites, on the game's clock, where 26 is two in the morning. */
export interface Fish { id: string; name: string; difficulty: number; motion: Motion; hours: [number, number]; seasons: Season[]; weather: 'sunny' | 'rainy' | 'both' }
export const allFish = list as Fish[];

const SPAN: Record<Sky, [number, number]> = { day: [6, 17], evening: [17, 20], night: [20, 26] };
export const bitesAt = (f: Fish, when: Sky) => f.hours[0] < SPAN[when][1] && f.hours[1] > SPAN[when][0];
export const biting = (season: Season, when: Sky, raining: boolean) => allFish.filter((f) => f.seasons.includes(season) && bitesAt(f, when) && (f.weather === 'both' || (f.weather === 'rainy') === raining));

export const TRACK = 568;
export class Reel {
  bar: number; fish = 508; progress = 0.3; perfect = true;
  readonly height: number;
  private speed = 0; private swim = 0; private drift = 0; private target: number;
  private difficulty: number;
  /** With easy mode the bar is long, the fish is calm, and it never gets away. */
  constructor(private kind: Pick<Fish, 'difficulty' | 'motion'>, readonly easy: boolean, private chance: () => number = Math.random) {
    this.height = easy ? 240 : 120; this.difficulty = easy ? kind.difficulty * 0.4 : kind.difficulty; this.bar = TRACK - this.height; this.target = ((100 - this.difficulty) / 100) * 548;
  }
  get on() { return this.fish + 12 <= this.bar - 32 + this.height && this.fish - 16 >= this.bar - 32; }
  get state(): 'playing' | 'caught' | 'lost' { return this.progress >= 1 ? 'caught' : this.progress <= 0 ? 'lost' : 'playing'; }
  private between(low: number, high: number) { return low + this.chance() * (high - low); }

  tick(held: boolean) {
    const { difficulty, chance, kind: { motion } } = this, smooth = motion === 'smooth';
    if (chance() < (difficulty * (smooth ? 20 : 1)) / 4000 && (!smooth || this.target === -1)) { const below = 548 - this.fish, share = Math.min(99, difficulty + this.between(10, 45)) / 100; this.target = this.fish + this.between(Math.min(-this.fish, below), below) * share; }
    if (motion === 'floater') this.drift = Math.max(this.drift - 0.01, -1.5); if (motion === 'sinker') this.drift = Math.min(this.drift + 0.01, 1.5);
    if (Math.abs(this.fish - this.target) > 3 && this.target !== -1) this.swim += ((this.target - this.fish) / (this.between(10, 30) + (100 - Math.min(100, difficulty))) - this.swim) / 5;
    else if (!smooth && chance() < difficulty / 2000) this.target = this.fish + (chance() < 0.5 ? this.between(-100, -51) : this.between(50, 101)); else this.target = -1;
    if (motion === 'dart' && chance() < difficulty / 1000) this.target = this.fish + (chance() < 0.5 ? this.between(-100 - difficulty * 2, -51) : this.between(50, 101 + difficulty * 2));
    this.target = Math.max(-1, Math.min(548, this.target)); this.fish = Math.max(0, Math.min(532, this.fish + this.swim + this.drift));

    this.speed += (held ? -0.25 : 0.25) * (this.on ? 0.6 : 1); this.bar += this.speed; const low = TRACK - this.height;
    if (this.bar > low) { this.bar = low; this.speed *= -2 / 3; } else if (this.bar < 0) { this.bar = 0; this.speed *= -2 / 3; }
    if (this.on) this.progress += 0.002; else { this.perfect = false; this.progress += this.easy ? 0.0006 : -0.003; }
  }
}
