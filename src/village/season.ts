/* The season, by the real date in Toronto unless a visitor presses the button. */
export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export const seasons: Season[] = ['spring', 'summer', 'fall', 'winter'];

/** Whole months, as a calendar on the wall has them: winter is December, January and February. */
export const seasonAt = (when: Date): Season => seasons[Math.floor(((Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', month: 'numeric' }).format(when)) + 9) % 12) / 3)]!;

/** Today in Toronto, as month * 100 + day. */
const dayOf = (when: Date) => { const part = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', month: 'numeric', day: 'numeric' }).formatToParts(when).map((p) => [p.type, Number(p.value)])); return part.month! * 100 + part.day!; };
/** The holiday on a day, if there is one. */
export const holidayAt = <T extends { from: number; to: number }>(when: Date, all: Record<string, T>): string | undefined => Object.keys(all).find((id) => { const day = dayOf(when); return day >= all[id]!.from && day <= all[id]!.to; });

export const after = (now: Season) => seasons[(seasons.indexOf(now) + 1) % 4]!;
