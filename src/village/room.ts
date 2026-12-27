/* One room. Its plan, picture and people load the first time someone goes in. */
import { places, type PlaceId } from '../content';
import { loadPicture, loadPlans, type Plan, type Point } from './data';
import { Ground } from './ground';
import { sky } from './light';
import { Villager } from './people';
import { Scene, type Kit, type Standing, type Thing, type View } from './scene';
import type { Walker } from './walker';

const rooms = new Map<PlaceId, Promise<Room>>();
let plans: ReturnType<typeof loadPlans> | undefined;

export class Room extends Scene {
  readonly ground: Ground;
  private things: Thing[];
  readonly name: string;

  static enter(id: PlaceId, kit: Kit): Promise<Room> {
    let room = rooms.get(id);
    if (!room) { room = (async () => { const [all, picture, people] = await Promise.all([plans ??= loadPlans(), loadPicture(`room-${id}`), Villager.in(id)]); return new Room(id, all[id], picture, kit, people); })(); rooms.set(id, room); room.catch(() => { rooms.delete(id); plans = undefined; }); }
    return room;
  }

  private constructor(readonly id: PlaceId, readonly plan: Plan, private picture: ImageBitmap, kit: Kit, people: Villager[]) {
    super(plan.w, plan.h, kit, people); this.name = places[id].name;
    this.ground = new Ground({ ...plan, spawn: plan.start }); for (const p of people) p.join(this.ground);
    this.things = plan.things.map(([name, x, y]) => { const box = plan.boxes[name]!; return { box, x, y, base: y + box[3] }; }).sort((a, b) => a.base - b.base);
  }

  /** The windows are dark at night. The lamps are on, so the room is not. */
  draw(view: View, camera: Point, who: Walker, _lifted?: string, more: Standing[] = []) {
    this.clear(view, camera, '#000'); view.cx.drawImage(this.picture, ...this.plan.boxes[sky() === 'night' ? 'night' : 'day']!, 0, 0, this.w, this.h); this.stand(view, camera, who, this.picture, this.things, more);
  }
}
