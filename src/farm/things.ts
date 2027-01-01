/* What there is to do in the village besides reading. Each one loads only when someone goes there. */
export const things = [
  { id: 'trail', name: 'Trail', text: 'Up the stairs: a walk round the lake, or a short timed run.' },
] as const;
export type Thing = (typeof things)[number]['id'];
