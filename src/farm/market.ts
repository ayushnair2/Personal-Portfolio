/* The arcade machine's market, as numbers only: four made-up athletes, pretend money and sixty seconds. Nobody here is real, and none of it comes from Trade Superstars. */
export interface Athlete { id: string; name: string; sport: string; /** the usual size of a move in half a second */ wobble: number }
export const athletes: Athlete[] = [
  { id: 'juno', name: 'Juno Bramble', sport: 'Sprinter', wobble: 0.011 },
  { id: 'dax', name: 'Dax Fennel', sport: 'Goalkeeper', wobble: 0.006 },
  { id: 'wren', name: 'Wren Pebble', sport: 'Climber', wobble: 0.014 },
  { id: 'milo', name: 'Milo Thicket', sport: 'Rower', wobble: 0.008 },
];
export const SECONDS = 60, BEAT = 0.5, CASH = 1000, LUMP = 250;
const BEATS = SECONDS / BEAT;

export class Market {
  cash = CASH; beat = 0;
  /** how many of each the visitor holds */
  held: number[]; prices: number[][];
  /** the largest part of their money that was ever in one athlete, from 0 to 1, and whose it was */
  most = 0; mostIn = 0;
  /** who gets hurt, who has the game of their life, and when */
  readonly hurt: { who: number; at: number }; readonly star: { who: number; at: number };
  /** what the fall took from the visitor */
  lost = 0; news = '';
  constructor(private chance: () => number = Math.random) {
    const any = (low: number, high: number) => low + Math.floor(chance() * (high - low + 1)), who = any(0, athletes.length - 1);
    this.hurt = { who, at: any(64, 92) }; this.star = { who: (who + any(1, athletes.length - 1)) % athletes.length, at: any(24, 48) };
    this.held = athletes.map(() => 0); this.prices = athletes.map(() => [40 + Math.round(chance() * 60)]);
  }
  price(i: number) { return this.prices[i]!.at(-1)!; }
  value(i: number) { return this.held[i]! * this.price(i); }
  get worth() { return this.held.reduce((sum, _, i) => sum + this.value(i), this.cash); }
  get left() { return Math.ceil(SECONDS - this.beat * BEAT); }
  get over() { return this.beat >= BEATS; }

  buy(i: number) { const spend = Math.min(LUMP, this.cash); if (this.over || spend < 1) return; this.cash -= spend; if (this.cash < 0.005) this.cash = 0; this.held[i]! += spend / this.price(i); this.weigh(); }
  sell(i: number) { if (this.over) return; this.cash += this.value(i); this.held[i] = 0; }
  private weigh() { const { worth } = this; for (let i = 0; i < athletes.length; i++) { const part = this.value(i) / worth; if (part > this.most + 1e-9) { this.most = part; this.mostIn = i; } } }

  /** Half a second goes by. */
  tick() {
    if (this.over) return; this.beat++; this.news = '';
    const { hurt, star, beat } = this, before = this.value(hurt.who);
    athletes.forEach((a, i) => {
      let move = (this.chance() - 0.47) * 2 * a.wobble; // a slow drift upwards, as most sit a little above where they began
      if (i === hurt.who && beat >= hurt.at && beat < hurt.at + 4) move = -0.15; if (i === star.who && beat >= star.at && beat < star.at + 4) move = 0.06;
      this.prices[i]!.push(Math.max(1, this.price(i) * (1 + move)));
    });
    if (beat >= hurt.at && beat < hurt.at + 4) this.lost += before - this.value(hurt.who);
    if (beat === star.at) this.news = `${athletes[star.who]!.name} has the game of a lifetime. The price climbs.`;
    if (beat === hurt.at) this.news = `${athletes[hurt.who]!.name} is hurt and will miss games. The price drops.`;
    if (beat === BEATS - 20) this.news = 'Ten seconds left.';
    this.weigh();
  }
  /** What the same money would be worth, split evenly at the start and left alone. */
  get even() { return this.prices.reduce((sum, p) => sum + (CASH / athletes.length / p[0]!) * p.at(-1)!, 0); }
}

const dollars = (n: number) => `$${Math.round(n).toLocaleString('en-CA')}`;
/** The one idea the game is about, told with what just happened. */
export function lesson(m: Market): string[] {
  const hurt = athletes[m.hurt.who]!.name, part = Math.round(m.most * 100), even = `Split evenly from the start and left alone, ${dollars(CASH)} would now be ${dollars(m.even)}.`;
  if (!m.most) return [`You kept your cash, so nothing could fall and nothing could grow. ${even}`];
  const fell = m.lost >= 1 ? `${hurt} got hurt, and that cost you ${dollars(m.lost)}.` : `${hurt} got hurt, and you held none of them at the time.`;
  return [`At one point ${part}% of your money was in ${athletes[m.mostIn]!.name}. ${fell}`, part > 60 ? `With most of your money in one player, one bad day decides everything.${m.worth > m.even ? ' It went your way this time, but it can turn at any moment.' : ''} ${even}` : `Because you spread your money, one bad day could only hurt part of it. ${even}`];
}
export { dollars };
