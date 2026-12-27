/* The season, by the real date in Toronto unless a visitor presses the button. */
export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export const seasons: Season[] = ['spring', 'summer', 'fall', 'winter'];

/** Whole months, as a calendar on the wall has them: winter is December, January and February. */
export const seasonAt = (when: Date): Season => seasons[Math.floor(((Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', month: 'numeric' }).format(when)) + 9) % 12) / 3)]!;

export const after = (now: Season) => seasons[(seasons.indexOf(now) + 1) % 4]!;
