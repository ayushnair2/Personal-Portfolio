/* The map and the art positions, packed by tools/art/build.py into public/art. All sizes are in art pixels. */
import type { PlaceId, ProjectId } from '../content';
import type { Season } from './season';

/** A part of a place: a project's stand, a shelf in the library, a desk in the post office. */
export type Part = ProjectId | 'jobs' | 'now' | 'education' | 'skills' | 'resume' | 'interests' | 'race' | 'github' | 'linkedin' | 'credits';

export type Way = 'down' | 'right' | 'up' | 'left';
export type Point = readonly [number, number];
export type Box = [number, number, number, number];
export interface AnimalSheet { w: number; h: number; frames: number; ms: number; rows: Partial<Record<Way, number>> }

/** Ground to walk on: solid cells as run lengths, and where walking starts. */
export interface Land { cell: number; gw: number; gh: number; solid: number[]; spawn: [number, number]; cols?: number; water?: [number, number][] }
/** run: the frames of a run, each with its time in milliseconds and how far the body lifts, in quarters of an art pixel. */
export interface FarmerSheet { w: number; h: number; rows: Record<Way, number>; speed: number; run: Record<Way, [frame: number, ms: number, lift: number][]> }

/** What the village wears for a few days, in one season. Its picture is /art/holiday-<name>.png. hides: the numbers of the things that make way for it. */
export interface Holiday { season: Season; from: number; to: number; boxes: Record<string, Box>; things: [string, number, number][]; solid: Box[]; lights: [number, number, number][]; hides: number[] }
/** The ways out of the village that are not one of the five places. */
export type WayOut = 'trail' | 'mine';
/** What the running trail has of its own. The rest of a map it does without. */
export interface Trail extends Pick<Village, 'w' | 'h' | 'cols' | 'rows' | 'tileCols' | 'layers' | 'boxes' | 'things' | 'flats' | 'perches' | 'lights'>, Land {
  cols: number; water: [number, number][]; wet: [number, number][]; labels: Record<string, [number, number]>;
  /** where a run starts and ends, and the checkpoints in order */
  start: [number, number]; flags: [number, number][];
}
export interface Village extends Land {
  w: number; h: number; cols: number; rows: number;
  tileCols: number; layers: number[][];
  /** where each sprite sits in sprites-<season>.png */
  boxes: Record<string, Box>;
  things: [string, number, number][]; flats: [string, number, number][]; field?: [number, number];
  water: [number, number][]; wet: [number, number][];
  doors: Record<PlaceId | WayOut, [number, number]>;
  stalls: { key: ProjectId; x: number; y: number }[];
  /** the visitor's garden: where to stand, and the foot of each bed */
  garden: { at: [number, number]; beds: [number, number][] };
  labels: Record<PlaceId | WayOut | 'race' | 'garden', [number, number]>; hits: Record<PlaceId, Box>;
  animals: Record<string, AnimalSheet>;
  farmer: FarmerSheet;
  /** the race board, the three secrets, and where the bobber lands */
  spots: Record<'race' | 'cat' | 'letter' | 'fish' | 'bobber', [number, number]>;
  /** where smoke rises, and in which seasons; and open spots where birds land */
  chimneys: [number, number, Season[]][]; perches: [number, number][];
  /** what shines at night: x, y and how far */
  lights: [number, number, number][];
  scale: { desktop: number; phone: number };
  holidays: Record<string, Holiday>;
}

/** The places with an inside. The mine is one more room. */
export type RoomId = PlaceId | 'mine';
/** A room as packed by tools/art/rooms.py. Its picture is /art/room-<place>.png. */
/** Something that moves on the spot, such as a fire: where it is, what it belongs to, and where its frames are in the room's picture. */
export interface Move { x: number; y: number; base: number; w: number; h: number; ms: number; late: number; frames: [number, number][] }
export interface Plan extends Omit<Land, 'spawn'> {
  w: number; h: number; boxes: Record<string, Box>; things: [string, number, number][]; moves: Move[];
  start: [number, number]; exit: [number, number]; spots: ({ at: [number, number]; part: Part; look?: undefined } | { at: [number, number]; look: string; box: Box })[];
}

async function load<T>(name: string): Promise<T> { const reply = await fetch(`/art/${name}.json`); if (!reply.ok) throw new Error(`${name} did not load: ${reply.status}`); return reply.json(); }
export const loadVillage = () => load<Village>('village');
export const loadTrail = () => load<Trail>('trail');
export const loadPlans = () => load<Record<RoomId, Plan>>('rooms');

/** Unpacked once, here, so nothing is left to decode while someone is walking. */
export async function loadImage(path: string): Promise<ImageBitmap> { const image = new Image(); image.src = path; await image.decode(); return createImageBitmap(image); }
export const loadPicture = (name: string) => loadImage(`/art/${name}.png`);
