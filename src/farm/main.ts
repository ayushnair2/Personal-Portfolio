/* The farm page: keys, clicks and taps, doors, rooms, stalls and people. */
import { content, placeIds, places, type PlaceId } from '../content';
import { Player } from '../music/player';
import { music } from '../music/song';
import { loadPicture, type Box, type Part, type Point, type RoomId, type Trail, type Way } from '../village/data';
import { dress, randomLook } from '../village/dress';
import { nextSky, sky } from '../village/light';
import { Loop, calm, onCalmChange } from '../village/motion';
import { REACH, towards, type Villager } from '../village/people';
import { Room } from '../village/room';
import type { Scene, Standing, View } from '../village/scene';
import { after } from '../village/season';
import { Walker } from '../village/walker';
import { World } from '../village/world';
import { Creator } from './creator';
import { objects, roll } from './objects';
import { openFish, play, prepare } from './fishing';
import type { Garden } from './garden';
import { Journal, type Quest } from './journal';
import { medalFor, medals, PACE, readBest, shown } from './medals';
import type { Result, Run } from './run';
import { dialogOpen, openPanel, setUpDialogs, show as showDialog } from './panels';
import { NOTE, Secrets } from './secrets';
import { ready, say } from './talk';
import type { Thing } from './things';
import { saveVisitor, savedVisitor, setGreeted, wasGreeted, type Visitor } from './visitor';

/** Somewhere to walk to and do something. `does` finishes the sentence "Press E to". */
interface Spot { id: string; at: Point; hits: Box[]; does: () => string; run: (from: HTMLElement) => void; /** the sign that lifts */ sign?: string; reach?: Point; /** someone who has stopped for the visitor. It counts only when nothing closer is in reach */ met?: () => boolean; /** no sign of it, so nothing marks it in a room */ quiet?: boolean }

const get = (id: string) => document.getElementById(id)!;
const stage = get('stage'), canvas = stage.querySelector('canvas')!, hint = get('hint'), prompt = get('prompt'), inside = get('inside'), told = get('told'), fade = get('fade'), skyButton = get('sky'), seasonButton = get('season'), weatherButton = get('weather'), journalButton = get('journal-open');
const partNames: Record<Part, string> = { ...Object.fromEntries(content.projects.map((p) => [p.id, p.name])) as Record<'trade' | 'gridiron' | 'teachly' | 'minewatch', string>, jobs: 'job board', now: 'what is happening now', education: 'education', skills: 'skills', resume: 'resume', interests: 'interests', race: 'race board', github: 'GitHub', linkedin: 'LinkedIn', credits: 'credits' };
const hideHint = () => { if (!hint.hidden) hint.hidden = true; };

let wake = () => {}, lead = (quest: Quest) => { const [id, part] = LEADS[quest] ?? []; if (id) openPlace(id, journalButton, part); }, dressAgain = () => {};
const LEADS: Partial<Record<Quest, [PlaceId, Part]>> = { project: ['market', 'trade'], jobs: ['workshop', 'jobs'], resume: ['library', 'resume'] };
const journal = new Journal((quest) => lead(quest), () => dressAgain());
/** Opens a panel and notes it in the journal. */
const reveal = (id: PlaceId, from: HTMLElement, part?: Part) => { openPanel(id, from, part); if (id === 'market') journal.mark('project'); if (id === 'workshop') journal.mark('jobs'); };
let openPlace = (id: PlaceId, from: HTMLElement, part?: Part) => { if (!dialogOpen()) reveal(id, from, part); };
journalButton.addEventListener('click', () => { if (!dialogOpen()) openJournal(); });
let openJournal = () => journal.open(journalButton);
get('fish-open').addEventListener('click', () => { (get('journal') as HTMLDialogElement).close(); openFish(journalButton); });
for (const link of document.querySelectorAll('#part-resume a')) link.addEventListener('click', () => journal.mark('resume'));
setUpDialogs(() => wake());
for (const button of document.querySelectorAll<HTMLElement>('[data-place]')) button.addEventListener('click', () => openPlace(button.dataset.place as PlaceId, button));
let goTo = (_thing: Thing, _from: HTMLElement) => {};
for (const button of document.querySelectorAll<HTMLElement>('[data-thing]')) button.addEventListener('click', () => { const list = button.closest('dialog'); list?.close(); goTo(button.dataset.thing as Thing, list ? stage : button); });
get('things-open').addEventListener('click', () => { if (!dialogOpen()) { const list = get('things') as HTMLDialogElement; showDialog(list, get('things-open'), list.querySelector('h2')!); } });
get('hint-close').addEventListener('click', () => { hideHint(); stage.focus({ preventScroll: true }); });
let telling = 0;
/** A short line over the map, read out by screen readers too. */
const tell = (text: string) => { told.textContent = text; told.classList.add('on'); clearTimeout(telling); telling = window.setTimeout(() => told.classList.remove('on'), 5000); };

const [world, wardrobe, mirror] = await Promise.all([World.load(true), loadPicture('wardrobe'), loadPicture('mirror')]).catch((error: unknown) => { hideHint(); get('load-failed').hidden = false; get('change').hidden = skyButton.hidden = seasonButton.hidden = weatherButton.hidden = true; for (const b of document.querySelectorAll<HTMLElement>('.farm-nav .thing, .farm-nav .more')) b.hidden = true; throw error; });
const { v } = world, me = new Walker(...v.spawn, world.ground, v.farmer.speed), keys = new Set<Way>();
let scene: Scene = world, view: View = world.fit(canvas, stage.clientWidth, stage.clientHeight), near: Spot | null = null, hover: Spot | null = null, goal: Spot | null = null, busy = false, waiting: (() => void) | null = null;

/** A decoration may have gone up right where the visitor stands. They step to the nearest open ground. */
world.dressed = () => { if (scene === world && me.ground.hits(...me.at)) [me.x, me.y] = world.ground.route(me.at, me.at).at(-1) ?? me.at; if (!loop.running) draw(); };
const camera = () => scene.camera(view, me.x, me.y - 16);
const inRoom = () => (scene instanceof Room ? scene : null);
/** The trail, once someone has gone there, with the run on it. */
let trail: { scene: World; plan: Trail; run: Run } | null = null;
const onTrail = () => (trail && scene === trail.scene ? trail : null);
const secrets = new Secrets(world, tell, () => { showPrompt(); if (!loop.running) draw(); }, (what) => journal.mark(what), { prepare, play: (fish) => play(fish, stage) });
/** The visitor's garden. It loads when it comes into view, or from the menu. */
let garden: Garden | null = null, growing: Promise<void> | null = null;
const openGarden = () => (growing ??= import('./garden').then(({ Garden }) => Garden.open(world, tell, () => { if (scene !== world) return; showPrompt(); if (!loop.running) draw(); })).then((g) => { garden = g; }));
function tendGarden() { const [x, y] = v.garden.at; if (!growing && Math.abs(x - me.x) < view.w && Math.abs(y - me.y) < view.h) openGarden().then(() => { showPrompt(); if (!loop.running) draw(); }).catch(() => { setTimeout(() => { growing = null; }, 5000); }); }
function chest(from: HTMLElement) { if (!garden) return; const g = garden; say({ who: 'Seed chest', text: `Seeds for ${world.season}. Which ones next?`, atOnce: true, answers: [...g.seeds.map((label, i) => ({ label, run: () => g.choose(i) })), { label: 'Close' }] }, from); }
function extras(): Standing[] {
  if (scene === world) { tendGarden(); return [...secrets.standing(me.at, calm()), ...(garden?.standing() ?? [])]; }
  const out = onTrail(); if (out) return out.run.standing([...camera(), view.w, view.h] as Box);
  return spots.filter((s) => !s.quiet && s !== near).map((s) => ({ y: 9999, draw: (cx) => scene.bubble(cx, 'alert', s.at[0], s.at[1], 30) })); // marks what can be opened
}
const draw = () => scene.draw(view, camera(), me, hover?.sign ?? near?.sign, extras());
const loop = new Loop((dt) => {
  if (keys.size) goal = null;
  const run = onTrail()?.run, arrived = run?.holding ? false : me.step(dt, keys); if (me.moving) { hideHint(); secrets.stop(); if (!journal.noticed && scene === world) { journal.notice(); tell('Your journal is at the top right. It lists a few things to see.'); } } for (const p of scene.people) p.waiting = goal?.id === p.who.id; if (!calm()) scene.step(dt, me.at);
  if (arrived) arrive();
  if (!busy && (scene === world ? me.y < v.doors.trail[1] - 4 && Math.abs(me.x - v.doors.trail[0]) < 34 : me.y > (inRoom()?.plan.exit[1] ?? trail!.plan.spawn[1] + 14))) void (scene === world ? toTrail() : leave());
  run?.step(dt, me.at);
  findNear(); draw(); if (dialogOpen() || (calm() && !keys.size)) loop.stop();
});
wake = () => { if (dialogOpen() || document.hidden) loop.stop(); else if (calm() && !keys.size) { loop.stop(); scene.settle(me.at); findNear(); draw(); } else loop.start(); };

/* What there is to do, outdoors and in each room. */
const personSpot = (p: Villager): Spot => ({ id: p.who.id, get at() { return p.from; }, get reach() { return p.at; }, met: () => p.meets(me.at), get hits(): Box[] { return [[p.at[0] - 11, p.at[1] - 34, 22, 37]]; }, quiet: true, does: () => `talk to ${p.who.name}`, run: (from) => talk(p, from) });
const outside: Spot[] = [
  ...world.people.map(personSpot),
  { id: 'cat', at: [v.spots.cat[0] - 18, v.spots.cat[1]], reach: v.spots.cat, hits: [[v.spots.cat[0] - 10, v.spots.cat[1] - 24, 20, 26]], does: () => 'pet the cat', run: () => secrets.pet() },
  { id: 'letter', at: [v.spots.letter[0], v.spots.letter[1] + 12], hits: [[v.spots.letter[0] - 9, v.spots.letter[1] - 17, 18, 19]], does: () => 'read the note', run: (from) => { journal.mark('letter'); say({ who: 'A folded note', text: NOTE, answers: [{ label: 'Put it back' }] }, from); } },
  { id: 'fish', at: v.spots.fish, hits: [[v.spots.bobber[0] - 26, v.spots.bobber[1] - 18, 52, 40]], does: () => secrets.prompt, run: () => { me.facing = 'up'; secrets.fish(); } },
  { id: 'race', sign: 'race', at: v.spots.race, hits: [[v.labels.race[0] - 46, v.labels.race[1] - 11, 92, 52]], does: () => 'read the race board', run: (from) => board(from) },
  { id: 'trail', sign: 'trail', at: v.doors.trail, hits: [[v.doors.trail[0] - 32, 14, 64, 76]], does: () => 'go up to the trail', run: () => void toTrail() },
  { id: 'seeds', sign: 'garden', at: v.garden.at, hits: [[v.labels.garden[0] - 30, v.labels.garden[1] - 11, 60, 46]], does: () => 'choose seeds', run: (from) => { openGarden().then(() => chest(from)).catch(() => tell('The garden did not load. Try again in a moment.')); } },
  ...v.garden.beds.map(([x, y], i): Spot => ({ id: `bed-${i}`, at: [x, y + 2], hits: [[x - 12, y - 26, 24, 28]], does: () => garden?.does(i) ?? 'look at the garden', run: () => garden?.tend(i) })),
  { id: 'mine', sign: 'mine', at: v.doors.mine, hits: [[v.doors.mine[0] - 24, v.labels.mine[1] - 11, 48, 90]], does: () => 'go into the mine', run: () => void toMine() },
  ...v.stalls.map((s): Spot => ({ id: s.key, sign: 'market', at: [s.x, s.y], hits: [[s.x - 26, s.y - 76, 52, 70]], does: () => `open: ${partNames[s.key]} stall`, run: (from) => openPlace('market', from, s.key) })),
  ...placeIds.map((id): Spot => { const [x, y] = v.labels[id], w = v.boxes[`label-${id}`]![2]; return { id, sign: id, at: v.doors[id], hits: [v.hits[id], [x - w / 2, y - 11, w, 22]], does: () => `go into the ${places[id].name}: ${places[id].menu.toLowerCase()}`, run: () => void enter(id) }; }),
];
const indoors = (room: Room): Spot[] => [
  ...room.people.map(personSpot),
  { id: 'exit', at: room.plan.exit, quiet: true, hits: [[room.plan.exit[0] - 24, room.plan.exit[1] - 22, 48, 60]], does: () => 'go outside', run: () => void leave() },
  ...room.plan.spots.map((s): Spot => s.look !== undefined ? { id: s.look, at: s.at, reach: s.at, quiet: true, hits: [s.box], does: () => objects[s.look]!.does, run: (from) => { room.shake(s.look); if (s.look === 'arcade') { arcade(from); return; } tell(s.look === 'dice' ? roll() : objects[s.look]!.say); } } : ({ id: s.part, at: s.at, hits: [[s.at[0] - 26, s.at[1] - 74, 52, 78]], does: () => (s.part === 'credits' ? 'read the credits book' : `open: ${partNames[s.part]}`), run: (from) => { if (s.part === 'credits') location.href = '/credits'; else openPlace(room.id === 'mine' ? 'market' : room.id, from, s.part); } })),
];
const trailSpots = (plan: Trail): Spot[] => [
  { id: 'home', sign: 'home', at: plan.spawn, hits: [[plan.spawn[0] - 34, plan.spawn[1] - 58, 68, 80]], does: () => 'go back to the village', run: () => void leave() },
  { id: 'run', sign: 'run', at: plan.start, hits: [[plan.start[0] - 30, plan.start[1] - 76, 60, 62]], does: () => 'read the race board', run: (from) => board(from) },
];
let spots = outside;

function showPrompt() {
  prompt.hidden = !near; if (!near) return;
  const what = near.does();
  if (matchMedia('(pointer: coarse)').matches) { prompt.textContent = `Tap to ${what}`; return; }
  const key = document.createElement('kbd'); key.textContent = 'E'; prompt.replaceChildren('Press ', key, ` to ${what}`);
}
function findNear() {
  let best: Spot | null = null, reach = REACH;
  const far = ([x, y]: Point) => Math.hypot(x - me.x, y - me.y);
  for (const s of spots) { const d = s.reach ? Math.min(far(s.at), far(s.reach)) : far(s.at); if (d < reach) { reach = d; best = s; } }
  best ??= spots.find((s) => s.met?.()) ?? null; if (calm()) onTrail()?.run.pass(me.at);
  if (best === near) return;
  near = best; showPrompt();
}

function halt() { me.halt(); keys.clear(); goal = null; }
openPlace = (id, from, part) => { if (busy) waiting = () => openPlace(id, from, part); if (dialogOpen() || busy) return; halt(); secrets.stop(); findNear(); draw(); reveal(id, from, part); };
openJournal = () => { if (busy) return; halt(); secrets.stop(); findNear(); draw(); journal.open(journalButton); };
function use(spot: Spot, from: HTMLElement) { if (dialogOpen() || busy) return; halt(); if (spot.id !== 'fish') secrets.stop(); findNear(); draw(); spot.run(from); }
function arrive() { const to = goal; goal = null; me.moving = false; if (to) { me.facing = 'up'; use(to, stage); } }
function walkTo(to: Point, spot: Spot | null = null, hurry = 1) {
  if (busy) return; me.hurry = hurry;
  goal = spot; me.path = me.ground.route(me.at, to); hideHint(); if (!calm() && me.path.length) { wake(); return; }
  const end = me.path.at(-1); if (end) { if (Math.hypot(end[0] - me.x, end[1] - me.y) > 1) secrets.stop(); [me.x, me.y] = end; }
  me.path = []; findNear(); draw(); arrive();
}

/* Doors. The picture fades to black and back at the game's pace, or simply changes with reduced motion. */
const FADE = 530, pause = (ms: number) => new Promise((done) => { setTimeout(done, ms); });
async function change(to: () => Promise<Scene>, at: (next: Scene) => Point, facing: Way, words: (next: Scene) => string, lost = 'That room did not load. The menu still opens everything in it.') {
  if (busy) return; busy = true; halt(); secrets.stop(); const coming = to(); coming.catch(() => {}); if (!calm()) { fade.classList.add('on'); await pause(FADE); }
  try {
    const next = await coming; scene = next; me.ground = next.ground; [me.x, me.y] = at(next); me.facing = facing; const room = inRoom();
    const out = onTrail(); spots = room ? indoors(room) : out ? trailSpots(out.plan) : outside; near = hover = null; stage.classList.remove('can-open'); inside.hidden = scene === world; seasonButton.hidden = weatherButton.hidden = scene !== world;
    if (scene !== world) { inside.querySelector('.room')!.textContent = room?.name ?? 'Trail'; get('leave').textContent = room ? 'Go outside' : 'To the village'; }
    view = next.fit(canvas, stage.clientWidth, stage.clientHeight); if (calm()) next.settle(me.at); hideHint(); prompt.hidden = true; findNear(); tell(words(next));
  } catch { tell(lost); }
  busy = false; draw(); fade.classList.remove('on'); wake(); const next = waiting; waiting = null; next?.(); // a menu button pressed during the fade
}
const enter = (id: PlaceId) => change(() => Room.enter(id, world.kit), (room) => (room as Room).plan.start, 'up', () => `You are in the ${places[id].name}: ${places[id].about}.`);
/** The mine is a room like the others. It loads when someone goes there. */
const toMine = () => change(() => Room.enter('mine', world.kit), (room) => (room as Room).plan.start, 'up', () => 'You are in the mine. MineWatch ranks Canadian mine sites by ecological risk. Its sensor data is simulated.', 'The mine did not load. Try again in a moment.');
const toGarden = () => { void openGarden().catch(() => {}); return change(() => Promise.resolve(world), () => v.garden.at, 'down', () => 'This is the garden. Stand by a bed to plant, water or pick. The chest has other seeds.'); };
const leave = () => { if (scene === world) return Promise.resolve(); endRun(); const [x, y] = v.doors[inRoom()?.id ?? 'trail']; return change(() => Promise.resolve(world), () => [x, y + 4], 'down', () => 'You are back outside.'); };

/* The trail. Its map and the run load the first time someone goes there. */
function endRun() { const out = onTrail(); if (out?.run.active) { out.run.stop(); me.pace = 1; spots = trailSpots(out.plan); } }
async function toTrail(andRun = false) {
  const coming = trail ? Promise.resolve(trail) : Promise.all([world.trail(), import('./run')]).then(([found, { Run }]) => (trail = { ...found, run: new Run(found.plan, found.scene, tell, finished) }));
  if (!onTrail()) await change(() => coming.then((t) => t.scene), () => trail!.plan.spawn, 'up', () => 'You are on the trail. It goes once round the lake.', 'The trail did not load. Try again in a moment.');
  if (onTrail()) { scene.warm(); if (andRun) startRun(); }
}
function startRun() {
  const out = onTrail(); if (!out || busy) return; halt(); [me.x, me.y] = out.plan.start; me.facing = 'left'; me.pace = calm() ? 1 : PACE; spots = []; near = hover = null; showPrompt(); hideHint(); out.run.start(); stage.focus({ preventScroll: true }); draw(); wake();
}
function finished(result: Result) { halt(); me.pace = 1; const out = onTrail(); if (out) spots = trailSpots(out.plan); findNear(); draw(); board(stage, result); }
get('run-stop').addEventListener('click', () => { endRun(); tell('The run is over.'); findNear(); draw(); stage.focus({ preventScroll: true }); });

/** The race board, with how a run went when there was one. */
const runBoard = get('run-board') as HTMLDialogElement;
function board(from: HTMLElement, result?: Result) {
  const ran = runBoard.querySelector<HTMLElement>('.ran')!, medal = ran.querySelector('i')!, best = trail?.run.best ?? savedBest(); ran.hidden = !result; medal.hidden = !result?.medal;
  if (result) { const place = result.medal ? medals.indexOf(result.medal) : 0; medal.style.backgroundPositionX = `${-place * 48}px`; ran.querySelector('p')!.textContent = result.seconds === null ? 'Once round the lake, with every checkpoint. Nicely walked.' : `${shown(result.seconds)}. ${result.medal ? `${result.medal.name}!` : `Bronze is under ${medals.at(-1)!.under} seconds.`}${result.isBest ? ' That is your best time so far.' : ''}`; }
  runBoard.querySelector('.best')!.textContent = best === null ? 'No time yet. Your best is kept in this browser only.' : `Your best: ${shown(best)}${medalFor(best) ? `, ${medalFor(best)!.name.toLowerCase()}` : ''}. Kept in this browser only.`;
  get('run-start').textContent = result ? 'Run again' : 'Start the run'; get('run-walk').textContent = onTrail() ? 'Keep walking' : 'Just walk the trail'; showDialog(runBoard, from, runBoard.querySelector('h2')!); runBoard.querySelector('.panel-body')!.scrollTop = 0;
}
const savedBest = () => { try { return readBest(localStorage.getItem('village-run')); } catch { return null; } };
get('run-start').addEventListener('click', () => { runBoard.close(); if (onTrail()) startRun(); else void toTrail(true); });
get('run-walk').addEventListener('click', () => { runBoard.close(); void toTrail(); });
/** The arcade machine. The game loads the first time someone plays it. */
function arcade(from: HTMLElement) { import('./arcade').then(({ openArcade }) => { if (dialogOpen() || busy) return; halt(); draw(); openArcade(from, wardrobe); }).catch(() => tell('The arcade machine did not start. Try again in a moment.')); }
goTo = (thing, from) => {
  if (busy || dialogOpen()) return; secrets.stop(); endRun(); if (thing === 'arcade') { arcade(from); return; }
  const there = thing === 'trail' ? toTrail() : thing === 'garden' ? toGarden() : inRoom()?.id === 'mine' ? Promise.resolve() : toMine();
  void there.then(() => setTimeout(() => { if (!dialogOpen()) stage.focus({ preventScroll: true }); })); // so the arrow keys and E work at once, after the list has given focus back
};
get('leave').addEventListener('click', () => { if (dialogOpen()) return; void leave().then(() => stage.focus({ preventScroll: true })); });

const named = (word: string) => word[0]!.toUpperCase() + word.slice(1);
const nameSky = () => { skyButton.querySelector('.set')!.textContent = named(sky()); };
skyButton.addEventListener('click', () => { nextSky(); nameSky(); if (calm()) { scene.settle(me.at); findNear(); } draw(); });
setInterval(() => { const was = skyButton.textContent; nameSky(); if (was !== skyButton.textContent && !loop.running) draw(); }, 60_000); nameSky();
/* Pressing again while a season loads moves on to the next, and the last one asked for wins. */
let asked = world.season;
const nameWeather = () => { weatherButton.querySelector('.set')!.textContent = named(world.skies.now); };
weatherButton.addEventListener('click', () => { world.skies.toggle(); nameWeather(); if (calm() && world.skies.now !== 'clear') tell('Reduced motion is on, so nothing falls from the sky.'); draw(); });
const nameSeason = () => { seasonButton.querySelector('.set')!.textContent = named(asked); nameWeather(); }; nameSeason();
seasonButton.addEventListener('click', async () => {
  const want = asked = after(asked); nameSeason();
  try { await world.wear(want, () => want === asked); nameWeather(); }
  catch { if (want !== asked) return; asked = world.season; nameSeason(); tell('That season did not load. The village stays as it is.'); }
  if (!loop.running) draw();
});

const within = ([x, y]: Point, [a, b, w, h]: Box) => x >= a && x <= a + w && y >= b && y <= b + h;
/** Small things, such as the note, get a finger's room around them. */
const roomy = ([x, y, w, h]: Box, least: number): Box => { const a = Math.max(0, least - w) / 2, b = Math.max(0, least - h) / 2; return [x - a, y - b, w + a * 2, h + b * 2]; };
/** People come first, then whatever is nearest to the pointer. */
/** What is big enough already, such as a building, gets no more room round its sign: the ground beside it is for walking. */
const room = (hits: Box[], least: number) => (hits.some(([, , w, h]) => w >= least && h >= least) ? hits : hits.map((h) => roomy(h, least)));
const spotUnder = (p: Point, least = 0) => spots.filter((s) => room(s.hits, least).some((h) => within(p, h))).sort((a, b) => Number(!!b.reach) - Number(!!a.reach) || Number(placeIds.includes(a.id as PlaceId)) - Number(placeIds.includes(b.id as PlaceId)) || Math.abs(a.at[0] - p[0]) - Math.abs(b.at[0] - p[0]))[0] ?? null;

const WAYS: Record<string, Way | undefined> = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' };
addEventListener('keydown', (e) => {
  if (e.key === 'Meta') keys.clear(); // a Mac never says that a key was let go while Command is down
  if (dialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase(), way = WAYS[key];
  if (way) { e.preventDefault(); if (document.activeElement !== stage) stage.focus({ preventScroll: true }); if (!busy) keys.add(way); wake(); return; }
  const control = (e.target as Element).closest<HTMLElement>('a, button');
  if (near && !e.repeat && (key === 'e' || (key === 'enter' && !control))) { e.preventDefault(); use(near, control ?? stage); }
});
addEventListener('keyup', (e) => { const way = WAYS[e.key.toLowerCase()]; if (way) keys.delete(way); });
for (const lost of ['blur', 'contextmenu']) addEventListener(lost, () => keys.clear());

const pointAt = (e: MouseEvent): Point => { const r = stage.getBoundingClientRect(), [ox, oy] = camera(); return [(e.clientX - r.left) / view.z + ox, (e.clientY - r.top) / view.z + oy]; };
stage.addEventListener('click', (e) => { const p = pointAt(e), spot = spotUnder(p) ?? (matchMedia('(pointer: coarse)').matches ? spotUnder(p, 48 / view.z) : null); if (spot) walkTo(spot.at, spot); else walkTo(p); });
stage.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; hover = spotUnder(pointAt(e)); stage.classList.toggle('can-open', !!hover); if (!loop.running) draw(); });
stage.addEventListener('pointerleave', () => { hover = null; if (!loop.running) draw(); });
prompt.addEventListener('click', () => { if (near) use(near, stage); });
const refit = () => { view = scene.fit(canvas, stage.clientWidth, stage.clientHeight); draw(); };
addEventListener('resize', refit); new ResizeObserver(refit).observe(stage); // the menu can change height without the window doing so
document.addEventListener('visibilitychange', () => wake()); onCalmChange(() => wake());

/* People. Each of them turns to whoever talks to them, and says one line at a time. */
let visitor: Visitor = { name: '', look: randomLook() };
const wear = (next: Visitor) => { visitor = next; me.sheet = dress(next.look, wardrobe, journal.hat); draw(); };
dressAgain = () => wear(visitor);
const player = new Player(() => stage.focus({ preventScroll: true }));

/** Someone who asked for a place gets there quicker than on a stroll. */
const HURRY = 1.8;
/** Walks to a place outdoors, or opens it straight away from inside. */
function show(id: PlaceId, from: HTMLElement) {
  if (scene !== world) { openPlace(id, from); return; }
  if (id !== 'market') { walkTo(v.doors[id], { id, at: v.doors[id], hits: [], does: () => '', run: (f) => openPlace(id, f) }, HURRY); return; }
  const stall = outside.find((s) => s.id === 'trade')!; walkTo(stall.at, stall, HURRY);
}
/** From the journal: outdoors the visitor walks there, and Sam is outdoors. */
lead = (quest) => {
  if (quest === 'sam') { const go = () => { const spot = outside.find((s) => s.id === 'sam')!; walkTo(spot.at, spot, HURRY); }; if (scene === world) go(); else void leave().then(go); return; }
  const [id] = LEADS[quest] ?? []; if (id) show(id, stage);
};
function talk(person: Villager, from: HTMLElement) {
  const { who } = person; person.facing = towards(me.at, person.at); me.facing = towards(person.at, me.at); draw(); if (who.id === 'ayush') setGreeted(); if (who.id === 'sam') journal.mark('sam');
  const lines = music.picked && who.withPick ? who.withPick : who.lines, fill = (text: string) => text.replace('{hey}', visitor.name ? `Hey ${visitor.name}, welcome!` : 'Hey, welcome!').replace('{song}', content.pick.title.trim()).replace('{artist}', content.pick.artist.trim());
  const face = who.portrait ? { portrait: who.portrait } : { sheet: person.sheet };
  const line = (i: number) => say({ atOnce: who.id === 'ayush', who: who.name, text: fill(lines[i]!), face, answers: i < lines.length - 1 ? [{ label: 'Next', run: () => line(i + 1) }, { label: 'Bye' }] : who.answers.map(({ label, go }) => ({ label, run: go === 'music' ? () => player.open() : go ? () => show(go as PlaceId, from) : undefined })) }, from);
  line(0);
}
stage.addEventListener('pointerdown', () => stage.focus({ preventScroll: true }));
document.getElementById('player')!.addEventListener('pointerleave', () => { if (document.activeElement?.tagName === 'IFRAME') stage.focus({ preventScroll: true }); }); // so the arrow keys walk again after a click on play

/* For browser checks: /farm?inspect shows the running farm. It changes nothing on the page. */
if (/[?&]inspect\b/.test(location.search)) Object.assign(window, { farm: { me, world, keys, loop, V: v, walkTo, go: (id: string) => { const s = spots.find((q) => q.id === id)!; walkTo(s.at, s); }, camera, secrets, enter, leave, toTrail, toMine, toGarden, get garden() { return garden; }, arcade: () => arcade(stage), get trail() { return trail; }, findNear, get busy() { return busy; }, get scene() { return scene; }, get ground() { return scene.ground; }, get spots() { return spots; }, get view() { return view; }, get near() { return near; } } });

/* Who is visiting: the saved character, or the character page on a first visit. */
const creator = new Creator(wardrobe, mirror), changeButton = get('change');
changeButton.addEventListener('click', () => { if (dialogOpen() || busy) return; halt(); secrets.stop(); void creator.open(visitor, changeButton, journal.hat).then((next) => { if (next) { wear(next); saveVisitor(next); } }); });
const saved = savedVisitor(); wear(saved ?? visitor); findNear(); wake();
/* Once the page is quiet, get the rooms, the faces and the night ready, so nothing loads or decodes during a walk. */
const later = (run: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 4000 }) : setTimeout(run, 1500));
later(() => world.warm()); for (const id of placeIds) later(() => { void Room.enter(id, world.kit).then((room) => { for (const { who } of room.people) if (who.portrait) ready(who.portrait); }).catch(() => {}); });
for (const { who } of world.people) if (who.portrait) later(() => ready(who.portrait!));
if (!saved) {
  hideHint(); const next = await creator.open(null, stage) ?? { name: '', look: randomLook() };
  wear(next); saveVisitor(next);
}
const host = world.people.find((p) => p.who.id === 'ayush');
if (!wasGreeted() && host && scene === world && !busy) talk(host, stage);
