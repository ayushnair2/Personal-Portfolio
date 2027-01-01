/* What there is to do in the village besides reading. Each one loads only when someone goes there. */
export const things = [
  { id: 'trail', name: 'Trail', text: 'Up the stairs: a walk round the lake, or a short timed run.' },
  { id: 'mine', name: 'Mine', text: 'In the cliff by the Workshop: one cave, and what MineWatch does.' },
  { id: 'garden', name: 'Garden', text: 'By the coop: plant, water and pick what suits the season. It takes about two minutes.' },
  { id: 'arcade', name: 'Arcade', text: 'In the Market: a one-minute trading game with made-up athletes.' },
] as const;
export type Thing = (typeof things)[number]['id'];
