/* The map and the art positions, packed by tools/art/build.py into public/art. All sizes are in art pixels. */
import type { PlaceId, ProjectId } from '../content';

export type Way = 'down' | 'right' | 'up' | 'left';
export type Point = readonly [number, number];
type Box = [number, number, number, number];
type Door = Exclude<PlaceId, 'market'>;
/** "me" is the site's owner */
export type Person = 'me' | 'sam';
export interface AnimalSheet { w: number; h: number; frames: number; ms: number; rows: Partial<Record<Way, number>> }

export interface Village {
  w: number; h: number; cols: number; rows: number;
  tileCols: number; layers: number[][];
  /** where each sprite sits in sprites.png */
  boxes: Record<string, Box>;
  things: [string, number, number][]; flats: [string, number, number][]; field: [number, number];
  /** solid ground in small cells, as run lengths */
  cell: number; gw: number; gh: number; solid: number[];
  water: [number, number][]; wet: [number, number][];
  doors: Record<Door, [number, number]>;
  stalls: { key: ProjectId; x: number; y: number }[];
  labels: Record<PlaceId, [number, number]>; hits: Record<PlaceId, Box>;
  spawn: [number, number];
  animals: Record<string, AnimalSheet>;
  farmer: { w: number; h: number; rows: Record<Way, number>; frames: number; ms: number; speed: number };
  /** where the villagers stand, and Sam's guitar loop as frames of his strip */
  people: Record<Person, [number, number]>;
  sam: { w: number; h: number; ms: number; guitar: number[] };
  scale: { desktop: number; phone: number };
}

export async function loadVillage(): Promise<Village> {
  const reply = await fetch('/art/village.json');
  if (!reply.ok) throw new Error(`The map did not load: ${reply.status}`);
  return reply.json();
}

export async function loadPicture(name: string): Promise<HTMLImageElement> {
  const image = new Image(); image.src = `/art/${name}.png`; await image.decode(); return image;
}
