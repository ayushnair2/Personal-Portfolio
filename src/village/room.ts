/* One room. Its plan, picture and people load the first time someone goes in. */
import { places } from '../content';
import { loadPicture, loadPlans, type Plan, type Point, type RoomId } from './data';
import { Ground } from './ground';
import { sky } from './light';
import { calm } from './motion';
import { Villager } from './people';
import { Scene, type Kit, type Standing, type Thing, type View } from './scene';
import type { Walker } from './walker';

const rooms = new Map<RoomId, Promise<Room>>();
let plans: ReturnType<typeof loadPlans> | undefined;

export class Room extends Scene {
  readonly ground: Ground;
  private things: Thing[]; private shaken: { it: Thing; x: number; left: number } | null = null;
  readonly name: string;

  static enter(id: RoomId, kit: Kit): Promise<Room> {
    let room = rooms.get(id);
    if (!room) { room = (async () => { const [all, picture, people] = await Promise.all([plans ??= loadPlans(), loadPicture(`room-${id}`), Villager.in(id)]); return new Room(id, all[id], picture, kit, people); })(); rooms.set(id, room); room.catch(() => { rooms.delete(id); plans = undefined; }); }
    return room;
  }

  private constructor(readonly id: RoomId, readonly plan: Plan, private picture: ImageBitmap, kit: Kit, people: Villager[]) {
    super(plan.w, plan.h, kit, people); this.name = id === 'mine' ? 'Mine' : places[id].name;
    this.ground = new Ground({ ...plan, spawn: plan.start }); for (const p of people) p.join(this.ground);
    this.things = plan.things.map(([name, x, y]) => { const box = plan.boxes[name]!; return { box, x, y, base: y + box[3] }; }).sort((a, b) => a.base - b.base);
    this.join(plan.moves.map((m) => ({ y: m.base + 0.1, draw: (cx) => { const [x, y] = m.frames[calm() ? 0 : Math.floor(Math.max(0, this.time * 1000 - m.late) / m.ms) % m.frames.length]!; cx.drawImage(this.picture, x, y, m.w, m.h, m.x, m.y, m.w, m.h); } })));
  }

  /** Something that is looked at gives a short shake, as things do in the game. */
  shake(name: string) { this.still(); const box = this.plan.boxes[name], it = box && this.things.find((t) => t.box === box); if (it && !calm()) this.shaken = { it, x: it.x, left: 0.4 }; }
  private still() { if (this.shaken) this.shaken.it.x = this.shaken.x; this.shaken = null; }
  override step(dt: number, me?: Point) { super.step(dt, me); const s = this.shaken; if (s && (s.left -= dt) > 0) s.it.x = s.x + [1, 0, -1, 0][Math.floor(s.left / 0.05) % 4]!; else this.still(); }

  /** The windows are dark at night. The lamps are on, so the room is not. */
  draw(view: View, camera: Point, who: Walker, _lifted?: string, more: Standing[] = []) {
    this.clear(view, camera, '#000'); view.cx.drawImage(this.picture, ...this.plan.boxes[sky() === 'night' ? 'night' : 'day']!, 0, 0, this.w, this.h); this.stand(view, camera, who, this.picture, this.things, more);
  }
}
