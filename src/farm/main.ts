/* The farm page: keys, clicks and taps, doors, stalls and people. */
import { content, lines, placeIds, places, type PlaceId, type ProjectId } from '../content';
import { Player } from '../music/player';
import { music } from '../music/song';
import { loadPicture, type Person, type Point, type Way } from '../village/data';
import { dress, randomLook } from '../village/dress';
import { Loop, calm, onCalmChange } from '../village/motion';
import { Walker } from '../village/walker';
import { World, type View } from '../village/world';
import { Creator } from './creator';
import { dialogOpen, openPanel, setUpDialogs } from './panels';
import { say } from './talk';
import { saveVisitor, savedVisitor, setGreeted, wasGreeted, type Visitor } from './visitor';

/** Somewhere to walk to and open, or someone to talk to. The market has one stall per project. */
type Spot = { id: PlaceId; stall?: ProjectId } | { person: Person };
const same = (a: Spot | null, b: Spot | null) => JSON.stringify(a) === JSON.stringify(b);
const names: Record<Person, string> = { me: content.name.split(' ')[0]!, sam: 'Sam' };
const get = (id: string) => document.getElementById(id)!;
const stage = get('stage'), canvas = stage.querySelector('canvas')!, hint = get('hint'), prompt = get('prompt');
const projectName = Object.fromEntries(content.projects.map((p) => [p.id, p.name]));
const hideHint = () => { hint.hidden = true; };

let wake = () => {}, open = (spot: Spot, from: HTMLElement) => { if (!dialogOpen() && 'id' in spot) openPanel(spot.id, from, spot.stall); };
setUpDialogs(() => wake());
for (const button of document.querySelectorAll<HTMLElement>('[data-place]')) button.addEventListener('click', () => open({ id: button.dataset.place as PlaceId }, button));
get('hint-close').addEventListener('click', () => { hideHint(); stage.focus({ preventScroll: true }); });

const [world, wardrobe, mirror] = await Promise.all([World.load(), loadPicture('wardrobe'), loadPicture('mirror')]).catch((error: unknown) => { hideHint(); get('load-failed').hidden = false; throw error; });
const { v, ground } = world, me = new Walker(...v.spawn, ground, v.farmer.speed), keys = new Set<Way>();
let view: View = world.fit(canvas, stage.clientWidth, stage.clientHeight), near: Spot | null = null, hover: Spot | null = null, goal: Spot | null = null, owner: Way = 'down';

const camera = () => world.camera(view, me.x, me.y - 16);
const draw = () => { const lifted = new Set<PlaceId>(); for (const s of [near, hover]) if (s && 'id' in s) lifted.add(s.id); world.draw(view, camera(), me, lifted, owner); };
const loop = new Loop((dt) => {
  if (keys.size) goal = null;
  const arrived = me.step(dt, keys); if (me.moving) hideHint(); if (!calm()) world.step(dt);
  if (arrived) arrive();
  findNear(); draw(); if (dialogOpen() || (calm() && !keys.size)) loop.stop();
});
wake = () => { if (dialogOpen() || document.hidden) loop.stop(); else if (calm() && !keys.size) { loop.stop(); draw(); } else loop.start(); };

const spotAt = (s: Spot): Point => { if ('person' in s) { const [x, y] = v.people[s.person]; return [x + (s.person === 'sam' ? -18 : 18), y + 4]; } if (s.id !== 'market') return v.doors[s.id]; const stall = v.stalls.find((t) => t.key === s.stall) ?? v.stalls[0]!; return [stall.x, stall.y]; };
function findNear() {
  let best: Spot | null = null, reach = 20;
  const look = (spot: Spot, x: number, y: number) => { const d = Math.hypot(x - me.x, y - me.y); if (d < reach) { reach = d; best = spot; } };
  for (const s of v.stalls) look({ id: 'market', stall: s.key }, s.x, s.y);
  for (const id of placeIds) if (id !== 'market') look({ id }, ...v.doors[id]);
  for (const person of ['me', 'sam'] as const) look({ person }, ...v.people[person]);
  const found = best as Spot | null; if (same(found, near)) return;
  near = found; prompt.hidden = !near; if (!near) return;
  const what = 'person' in near ? `talk to ${names[near.person]}` : `open: ${near.stall ? `${projectName[near.stall]} stall` : places[near.id].name}`;
  if (matchMedia('(pointer: coarse)').matches) { prompt.textContent = `Tap to ${what}`; return; }
  const key = document.createElement('kbd'); key.textContent = 'E'; prompt.replaceChildren('Press ', key, ` to ${what}`);
}

open = (spot, from) => { if (dialogOpen()) return; me.halt(); keys.clear(); goal = null; findNear(); draw(); if ('person' in spot) talk[spot.person](from); else openPanel(spot.id, from, spot.stall); };
function arrive() { const to = goal; goal = null; me.moving = false; if (to) { me.facing = 'up'; open(to, stage); } }
function walkTo(to: Point, spot: Spot | null = null) {
  goal = spot; me.path = ground.route(me.at, to); hideHint(); if (!calm() && me.path.length) { wake(); return; }
  const end = me.path.at(-1); if (end) [me.x, me.y] = end;
  me.path = []; findNear(); draw(); arrive();
}

function spotUnder([x, y]: Point): Spot | null {
  for (const person of ['me', 'sam'] as const) { const [a, b] = v.people[person]; if (Math.abs(x - a) < 11 && y > b - 34 && y < b + 3) return { person }; }
  for (const s of v.stalls) if (Math.abs(x - s.x) < 26 && y > s.y - 76 && y < s.y - 6) return { id: 'market', stall: s.key };
  for (const id of placeIds) {
    const [a, b, w, h] = v.hits[id], [lx, ly] = v.labels[id], half = v.boxes[`label-${id}`]![2] / 2;
    if ((x >= a && x <= a + w && y >= b && y <= b + h) || (Math.abs(x - lx) < half && Math.abs(y - ly) < 11)) return id === 'market' ? { id, stall: 'trade' } : { id };
  }
  return null;
}

const WAYS: Record<string, Way | undefined> = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' };
addEventListener('keydown', (e) => {
  if (dialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase(), way = WAYS[key];
  if (way) { e.preventDefault(); if (document.activeElement !== stage) stage.focus({ preventScroll: true }); keys.add(way); wake(); return; }
  const control = (e.target as Element).closest<HTMLElement>('a, button');
  if (near && !e.repeat && (key === 'e' || (key === 'enter' && !control))) { e.preventDefault(); open(near, control ?? stage); }
});
addEventListener('keyup', (e) => { const way = WAYS[e.key.toLowerCase()]; if (way) keys.delete(way); });
addEventListener('blur', () => keys.clear());

const pointAt = (e: MouseEvent): Point => { const r = stage.getBoundingClientRect(), [ox, oy] = camera(); return [(e.clientX - r.left) / view.z + ox, (e.clientY - r.top) / view.z + oy]; };
stage.addEventListener('click', (e) => { const p = pointAt(e), spot = spotUnder(p); if (spot) walkTo(spotAt(spot), spot); else walkTo(p); });
stage.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; hover = spotUnder(pointAt(e)); stage.classList.toggle('can-open', !!hover); if (!loop.running) draw(); });
stage.addEventListener('pointerleave', () => { hover = null; if (!loop.running) draw(); });
prompt.addEventListener('click', () => { if (near) open(near, stage); });
addEventListener('resize', () => { view = world.fit(canvas, stage.clientWidth, stage.clientHeight); draw(); });
document.addEventListener('visibilitychange', () => wake()); onCalmChange(() => wake());

/* People. Each of them turns to whoever talks to them. */
const towards = ([x, y]: Point, [a, b]: Point): Way => { const dx = x - a, dy = y - b; return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'; };
let visitor: Visitor = { name: '', look: randomLook() };
const wear = (next: Visitor) => { visitor = next; me.sheet = dress(next.look, wardrobe); draw(); };
const player = new Player(() => stage.focus({ preventScroll: true }));
const talk: Record<Person, (from: HTMLElement) => void> = {
  me(from) {
    owner = towards(me.at, v.people.me); me.facing = towards(v.people.me, me.at); draw(); setGreeted();
    const show = (id: PlaceId, stall?: ProjectId) => () => { const spot: Spot = stall ? { id, stall } : { id }; walkTo(spotAt(spot), spot); };
    say({ who: names.me, text: lines.greeting(visitor.name), face: { sheet: world.farmer }, answers: [{ label: 'Show me the projects', run: show('market', 'trade') }, { label: 'Show me the work', run: show('workshop') }, { label: "I'll look around" }] }, from);
  },
  sam(from) {
    me.facing = towards(v.people.sam, me.at); draw();
    say({ who: names.sam, text: music.line, face: { portrait: `/art/sam-${music.picked ? 'happy' : 'calm'}.png` }, answers: [{ label: 'Yes', run: () => player.open() }, { label: 'Not now' }] }, from);
  },
};
stage.addEventListener('pointerdown', () => stage.focus({ preventScroll: true }));
document.getElementById('player')!.addEventListener('pointerleave', () => { if (document.activeElement?.tagName === 'IFRAME') stage.focus({ preventScroll: true }); }); // so the arrow keys walk again after a click on play

/* For browser checks: /farm?inspect shows the running farm. It changes nothing on the page. */
if (/[?&]inspect\b/.test(location.search)) Object.assign(window, { farm: { me, keys, loop, V: v, ground, walkTo, spotAt, camera, get view() { return view; }, get near() { return near; } } });

/* Who is visiting: the saved character, or the character page on a first visit. */
const creator = new Creator(wardrobe, mirror), change = get('change');
change.addEventListener('click', () => { if (dialogOpen()) return; me.halt(); keys.clear(); goal = null; void creator.open(visitor, change).then((next) => { if (next) { wear(next); saveVisitor(next); } }); });
const saved = savedVisitor(); wear(saved ?? visitor); findNear(); wake();
if (!saved) {
  hideHint(); const next = await creator.open(null, stage) ?? { name: '', look: randomLook() };
  wear(next); saveVisitor(next);
}
if (!wasGreeted()) talk.me(stage);
