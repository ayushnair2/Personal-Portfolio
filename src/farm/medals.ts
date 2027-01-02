/* The medal times on the trail, in seconds. The quickest way round takes about 20 (tests/logic.test.mjs measures it), so gold is a tidy run and bronze is a relaxed one. */
export const medals = [{ id: 'gold', name: 'Gold', under: 23 }, { id: 'silver', name: 'Silver', under: 27 }, { id: 'bronze', name: 'Bronze', under: 35 }] as const;
export type Medal = (typeof medals)[number];
export const medalFor = (seconds: number): Medal | undefined => medals.find((m) => seconds < m.under);
/** How much faster than a walk a run is. */
export const PACE = 1.5;
/** 31.46 becomes 31.5. The same rounding decides the medal, so the two never disagree. */
export const tidy = (seconds: number) => Math.round(seconds * 10) / 10;
export const shown = (seconds: number) => `${tidy(seconds).toFixed(1)} seconds`;
/** The best time so far, or null for none or a damaged one. */
export function readBest(text: string | null): number | null {
  try { const best = (JSON.parse(text ?? 'null') as { best?: unknown } | null)?.best; return typeof best === 'number' && best >= 10 && best < 3600 ? best : null; } catch { return null; }
}
