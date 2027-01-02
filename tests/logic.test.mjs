/* The parts with rules of their own: where feet can go, what is remembered, the time of day and the song pick. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runnerImport } from 'vite';

const load = async (file) => (await runnerImport(new URL(`../src/${file}`, import.meta.url).pathname.replaceAll('%20', ' '), { logLevel: 'error' })).module;
const art = (name) => JSON.parse(readFileSync(new URL(`../public/art/${name}.json`, import.meta.url)));
const storage = (start = {}) => { const kept = { ...start }; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, value) => { kept[k] = String(value); } }; return kept; };

const { Ground } = await load('village/ground.ts'), { Walker } = await load('village/walker.ts');
const village = art('village'), rooms = art('rooms'), people = JSON.parse(readFileSync(new URL('../src/people.json', import.meta.url))).people;
/** The ground of a place with its villagers standing at one of their stops for each time of day. */
const SKIES = ['day', 'evening', 'night'], stopsOf = (p, when) => p[when] ?? p.day ?? [{ at: p.at }], px = ([x, y]) => [Math.round(x * 16), Math.round(y * 16)];
const peopled = (land, place, when = 'day', turn = 0) => { const ground = new Ground(land); for (const p of people) if (p.place === place) { const stops = stopsOf(p, when), [x, y] = px(stops[turn % stops.length].at); ground.hold(p, [x - 6, y - 7, 12, 8]); } return ground; };
const outside = peopled(village, 'village');
/** Every different way the villagers of a place can be standing. */
const scenes = (place) => { const seen = new Set(); return SKIES.flatMap((when) => [0, 1, 2].map((turn) => [when, turn])).filter(([when, turn]) => { const key = people.filter((p) => p.place === place).map((p) => { const s = stopsOf(p, when); return s[turn % s.length].at.join(); }).join('|'); return !seen.has(key) && seen.add(key); }); };

/** Follows a route the way the farm does, and returns where it ends. */
function follow(ground, from, to) {
  const me = new Walker(...from, ground, village.farmer.speed); me.path = ground.route(from, to); let frames = 0;
  while (me.path.length && frames++ < 60 * 60) { me.step(1 / 60, new Set()); assert.ok(!ground.hits(me.x, me.y), `inside something at ${me.at}`); }
  return me.at;
}
const near = ([a, b], [x, y], far) => Math.hypot(a - x, b - y) <= far;

test('every door, stall and secret can be reached on foot from the start', () => {
  const { cat, letter, fish, race } = village.spots;
  const places = { ...village.doors, ...Object.fromEntries(village.stalls.map((s) => [s.key, [s.x, s.y]])), cat: [cat[0] - 18, cat[1]], letter: [letter[0], letter[1] + 12], fish, race };
  for (const [when, turn] of scenes('village')) { const ground = peopled(village, 'village', when, turn); for (const [name, at] of Object.entries(places)) assert.ok(near(turn || when !== 'day' ? ground.route(village.spawn, at).at(-1) : follow(ground, village.spawn, at), at, 20), `${name} is out of reach: ${when} ${turn}`); }
});

test('everything in a room, and the way out, can be reached', () => {
  for (const [id, room] of Object.entries(rooms)) {
    for (const [when, turn] of scenes(id)) { const ground = peopled({ ...room, spawn: room.start }, id, when, turn); for (const at of [room.exit, ...room.spots.map((s) => s.at)]) assert.ok(near(follow(ground, room.start, at), at, 20), `${id}: ${at} is out of reach`); }
  }
});

test('walking covers the same ground at 30, 60 and 120 frames a second, and never enters a wall', () => {
  const ends = [30, 60, 120].map((rate) => {
    const me = new Walker(...village.spawn, outside, village.farmer.speed);
    for (const [way, seconds] of [['left', 2], ['up', 1], ['right', 3], ['down', 2]]) for (let i = 0; i < seconds * rate; i++) { me.step(1 / rate, new Set([way])); assert.ok(!outside.hits(me.x, me.y)); }
    return me.at;
  });
  for (const end of ends) assert.ok(near(end, ends[1], 2), `${ends.join(' and ')}`);
});

test('a diagonal is no faster, and stops at once', () => {
  const open = { hits: () => false, along: (_x, _y, want) => want, up: (_x, _y, want) => want };
  const far = (keys) => { const me = new Walker(0, 0, open, 80); for (let i = 0; i < 60; i++) me.step(1 / 60, new Set(keys)); const at = me.at; me.step(1 / 60, new Set()); assert.deepEqual(me.at, at); assert.equal(me.moving, false); return Math.hypot(...at); };
  assert.ok(Math.abs(far(['left']) - 80) < 0.01); assert.ok(Math.abs(far(['left', 'up']) - 80) < 0.01); assert.equal(far(['left', 'right']), 0);
});

test('names are cut to one short line', async () => {
  storage(); const { cleanName, NAME_LENGTH } = await load('farm/visitor.ts');
  assert.equal(cleanName('  Robin  '), 'Robin'); assert.equal(cleanName('a\nb\u202Ec'), 'abc'); assert.equal([...cleanName('🐔'.repeat(40))].length, NAME_LENGTH); assert.equal(cleanName(' \t '), '');
});

test('a saved character comes back, and a damaged one is ignored', async () => {
  const { saveVisitor, savedVisitor } = await load('farm/visitor.ts'), look = { skin: 1, hair: 2, hairColor: 3, shirt: 4, pants: 0, pantsColor: 1 };
  const kept = storage(); assert.equal(savedVisitor(), null); assert.equal(saveVisitor({ name: 'Sky', look }), true); assert.deepEqual(savedVisitor(), { name: 'Sky', look });
  for (const bad of ['{', '3', '{}', '{"name":4,"look":{}}', JSON.stringify({ name: 'x', look: { ...look, hair: 999 } }), JSON.stringify({ name: 'x', look: { ...look, skin: -1 } })]) { kept['village-visitor'] = bad; storage(kept); assert.equal(savedVisitor(), null, bad); }
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }; assert.equal(savedVisitor(), null); assert.equal(saveVisitor({ name: '', look }), false);
});

test('day, evening and night start on the hour', async () => {
  const { skyAt } = await load('village/light.ts');
  assert.deepEqual([0, 5, 6, 16, 17, 19, 20, 23].map(skyAt), ['night', 'night', 'day', 'day', 'evening', 'evening', 'night', 'night']);
});

test('music points at Spotify and nowhere else', async () => {
  const { music } = await load('music/song.ts');
  assert.match(music.url, /^https:\/\/open\.spotify\.com\/(track|album)\/[A-Za-z0-9]{22}$/); assert.match(music.player, /^https:\/\/open\.spotify\.com\/embed\/(track|album)\/[A-Za-z0-9]{22}$/); assert.doesNotMatch(music.line, /[{}]/);
});

test('the season follows the date in Toronto', async () => {
  const { seasonAt, after } = await load('village/season.ts');
  for (const [day, want] of [['2026-12-26T12:00Z', 'winter'], ['2027-02-28T12:00Z', 'winter'], ['2027-03-01T12:00Z', 'spring'], ['2027-06-15T12:00Z', 'summer'], ['2027-09-01T12:00Z', 'fall'], ['2027-11-30T12:00Z', 'fall'], ['2027-12-01T03:00Z', 'fall']]) assert.equal(seasonAt(new Date(day)), want, day);
  assert.equal(after('winter'), 'spring');
});

test('every season has its own ground and sprites, all laid out alike', () => {
  const size = (name) => readFileSync(new URL(`../public/art/${name}.png`, import.meta.url)).subarray(16, 24).toString('hex');
  for (const kind of ['tiles', 'sprites']) for (const season of ['summer', 'fall', 'winter']) assert.equal(size(`${kind}-${season}`), size(`${kind}-spring`), `${kind}-${season}`);
});

test('the weather is the same for everyone on a day, and some days are wet', async () => {
  const { wetDay } = await load('village/weather.ts'); assert.equal(wetDay(new Date('2026-12-26T06:00Z'), 'winter'), wetDay(new Date('2026-12-27T04:00Z'), 'winter'));
  for (const [season, low, high] of [['winter', 0.35, 0.55], ['summer', 0.2, 0.4]]) { let wet = 0; for (let i = 0; i < 400; i++) wet += wetDay(new Date(Date.UTC(2027, 0, 1 + i, 15)), season); assert.ok(wet / 400 > low && wet / 400 < high, `${season}: ${wet / 400}`); }
});

test('villagers keep clear of doors, stalls and shelves, and have a free way between their stops', () => {
  for (const p of people) {
    const room = rooms[p.place], land = room ? { ...room, spawn: room.start } : village, ground = new Ground(land);
    const keep = room ? [room.exit, room.start, ...room.spots.map((s) => s.at)] : [village.spawn, ...Object.values(village.doors), ...village.stalls.map((s) => [s.x, s.y]), village.spots.race];
    const stops = [...new Set(SKIES.flatMap((when) => stopsOf(p, when).map((s) => px(s.at).join())))].map((s) => s.split(',').map(Number));
    for (const at of stops) for (const spot of keep) assert.ok(!near(at, spot, 18), `${p.id} at ${at} stands on ${spot}`);
    if (p.talkFrom) continue; // behind a counter
    for (const [x, y] of stops) for (const [a, b] of stops) for (let i = 0; i <= 40; i++) assert.ok(!ground.hits(x + ((a - x) * i) / 40, y + ((b - y) * i) / 40), `${p.id} walks into something between ${[x, y]} and ${[a, b]}`);
  }
});

test('the weather can be asked about every frame without leaving anything to clear away', async () => {
  const { Skies, wetDay } = await load('village/weather.ts'), made = Intl.DateTimeFormat; let n = 0; Intl.DateTimeFormat = new Proxy(made, { construct: (to, args) => { n++; return new to(...args); } });
  try { for (let i = 0; i < 1000; i++) wetDay(new Date(), 'winter'); const skies = Object.create(Skies.prototype, { asked: { value: null }, season: { value: () => 'winter' }, brings: { value: { minute: -1, season: '', wet: false }, writable: true } }); for (let i = 0; i < 1000; i++) assert.equal(skies.now, wetDay(new Date(), 'winter') ? 'snow' : 'clear'); } finally { Intl.DateTimeFormat = made; }
  assert.equal(n, 0);
});

test('a visitor can talk across the whole front of a counter, and whoever is behind it stops and turns', async () => {
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
  const { Villager } = await load('village/people.ts');
  for (const p of people.filter((q) => q.talkFrom)) {
    const room = rooms[p.place], ground = new Ground({ ...room, spawn: room.start }), y = px(p.talkFrom)[1];
    const open = []; for (let x = p.counter[0] * 16; x <= p.counter[1] * 16; x += 4) if (!ground.hits(x, y)) open.push(x);
    assert.ok(open.length > 15, `${p.id} has ${open.length} places along the counter`);
    for (const x of open) {
      const v = new Villager(p, {}); v.join(ground); v.rest = 0; for (let i = 0; i < 20; i++) v.step(1 / 60, [0, 999]); // on the move, if they ever are
      const me = [x, y]; assert.deepEqual(v.across(me), me); const was = [...v.at]; for (let i = 0; i < 300; i++) v.step(1 / 60, me);
      assert.deepEqual(v.at, was, `${p.id} walks off while someone is at ${me}`); const [dx, dy] = [me[0] - v.at[0], me[1] - v.at[1]]; assert.equal(v.facing, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : 'down');
    }
  }
});

test('when a villager moves on, the ground is free again', () => {
  const ground = new Ground(village), was = ground.solid.slice(), reach = ground.reach.slice(), who = {}; ground.hold(who, [420, 370, 12, 8]); assert.ok(ground.hits(426, 376)); ground.hold(who, [500, 370, 12, 8]); assert.ok(!ground.hits(426, 376)); ground.hold(who, null);
  assert.deepEqual(ground.solid, was); assert.deepEqual(ground.reach, reach);
});

test('the journal ignores anything damaged or unknown', async () => {
  const { readPage } = await load('farm/journal.ts');
  assert.deepEqual(readPage(null), { done: [], noticed: false, hat: false }); for (const bad of ['{', 'null', '3', '{"done":7}']) assert.deepEqual(readPage(bad).done, [], bad);
  assert.deepEqual(readPage('{"done":["sam","x","cat","sam"],"noticed":true,"hat":1}'), { done: ['sam', 'cat'], noticed: true, hat: false });
});

test('something bites in every season, at every hour, in any weather', async () => {
  const { biting } = await load('farm/reel.ts'); for (const s of ['spring', 'summer', 'fall', 'winter']) for (const when of SKIES) for (const wet of [true, false]) assert.ok(biting(s, when, wet).length >= 2, `${s} ${when} ${wet}`);
  assert.ok(biting('fall', 'night', false).some((f) => f.name === 'Midnight Carp')); assert.ok(!biting('fall', 'day', false).some((f) => ['Midnight Carp', 'Catfish'].includes(f.name)));
});

test('the fishing bar: a careful hand lands a carp, an idle one loses it, and easy mode never loses', async () => {
  const { Reel, allFish } = await load('farm/reel.ts'); const dice = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const run = (fish, easy, hand, seed) => { const r = new Reel(fish, easy, dice(seed)); let n = 0; while (r.state === 'playing' && n++ < 60 * 120) { r.tick(hand(r)); assert.ok(r.bar >= 0 && r.bar <= 568 - r.height); } return r.state; };
  let v = 0, was = 0; const careful = (r) => { v = r.bar - was; was = r.bar; return r.bar + r.height / 2 + v * 14 > r.fish + 20; };
  const won = Array.from({ length: 20 }, (_, i) => run(allFish[0], false, careful, i + 1)).filter((s) => s === 'caught').length; assert.ok(won >= 16, `${won} of 20`);
  assert.equal(run({ difficulty: 60, motion: 'dart' }, false, () => false, 3), 'lost'); for (const fish of allFish) assert.equal(run(fish, true, () => false, 5), 'caught', fish.name);
});

test('everything to look at in a room says something true to the content file', async () => {
  const { objects, roll } = await load('farm/objects.ts'); const seen = Object.values(rooms).flatMap((r) => r.spots.flatMap((s) => s.look ?? []));
  assert.deepEqual([...seen].sort(), Object.keys(objects).sort()); for (const name of seen) { assert.ok(objects[name].does); assert.ok(['dice', 'arcade'].includes(name) || objects[name].say.length > 20); assert.ok(!/undefined|\u2014|\bI\b/.test(objects[name].say), objects[name].say); }
  assert.equal(roll(() => 0.5), '4 and 4, so 8. The odds of an 8 are 5 in 36.');
});

test('the villager maker adds one person, keeps the rest of the file, and refuses what would break it', async () => {
  const { add, idOf } = await import('../tools/villager/save.ts'), file = readFileSync(new URL('../src/people.json', import.meta.url), 'utf8');
  const picture = Buffer.alloc(40); picture.write('\x89PNG', 'latin1'); picture.writeUInt32BE(256, 16); picture.writeUInt32BE(32, 20);
  const good = { name: ' Ana  Mar\u00eda ', place: 'village', at: [20, 18.04], lines: ['A "quoted" line.', ' '], answer: '', picture: `data:image/png;base64,${picture.toString('base64')}` };
  const made = add(file, good), next = JSON.parse(made.file).people; assert.equal(made.id, 'ana-maria'); assert.equal(next.length, people.length + 1); assert.deepEqual(next.slice(0, -1), people);
  assert.deepEqual(next.at(-1), { id: 'ana-maria', name: 'Ana Mar\u00eda', place: 'village', at: [20, 18], sprite: '/art/people/ana-maria.png', lines: ['A "quoted" line.'], answers: [{ label: 'Bye' }] });
  for (const bad of [{ name: '../..' }, { name: 'Sam' }, { lines: [] }, { place: 'moon' }, { at: [1] }, { at: ['x', 2] }, { picture: 'data:image/png;base64,AAAA' }]) assert.throws(() => add(file, { ...good, ...bad }), Error, JSON.stringify(bad));
  assert.equal(idOf('../../etc/x'), 'etc-x');
});

test('a villager who stops for someone never becomes solid under their feet', async () => {
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
  const { Villager } = await load('village/people.ts'), clint = people.find((p) => p.id === 'clint'), room = rooms.workshop; let stopped = 0; const caught = [];
  for (let i = 0; i < 400; i++) {
    const ground = new Ground({ ...room, spawn: room.start }), who = new Villager({ ...clint, day: clint.day.slice(1), evening: clint.day.slice(1), night: clint.day.slice(1) }, { width: 256 }); who.join(ground);
    for (let n = 0; n < 60 * 90 && !who.walking; n++) who.step(1 / 60, [-99, -99]); for (let n = 0; n < i % 25; n++) who.step(1 / 60, [-99, -99]);
    const turn = i * 2.399, me = [who.at[0] + Math.cos(turn) * (12 + (i % 9) / 2), who.at[1] + Math.sin(turn) * (12 + (i % 9) / 2)]; if (!who.walking || ground.hits(...me)) continue;
    who.step(1 / 60, me); stopped++; if (ground.hits(...me)) caught.push([who.at, me]);
  }
  assert.ok(stopped > 50, `${stopped}`); assert.equal(caught.length, 0, `${caught.length} of ${stopped}`);
});

test('what moves in a room plays frames that are in its picture', () => {
  for (const [id, n] of [['cabin', 2], ['workshop', 1], ['market', 1]]) assert.equal(rooms[id].moves.length, n, id);
  for (const [id, { moves }] of Object.entries(rooms)) {
    const png = readFileSync(new URL(`../public/art/room-${id}.png`, import.meta.url)), w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    for (const m of moves) { assert.ok(m.ms > 0 && m.frames.length > 1, id); for (const [x, y] of m.frames) assert.ok(x + m.w <= w && y + m.h <= h, id); }
  }
});

test('holidays go up in their own weeks, and every door and stop stays within reach', async () => {
  const { holidayAt } = await load('village/season.ts'), { stopsOf } = await load('village/people.ts'), on = (day) => holidayAt(new Date(`${day}T12:00:00-05:00`), village.holidays);
  for (const [day, want] of [['2026-12-17', undefined], ['2026-12-18', 'december'], ['2026-12-31', 'december'], ['2027-01-01', undefined], ['2026-10-24', undefined], ['2026-10-25', 'halloween'], ['2026-10-31', 'halloween'], ['2026-11-01', undefined]]) assert.equal(on(day), want, day);
  assert.equal(holidayAt(new Date('2027-01-01T03:00:00Z'), village.holidays), 'december', 'the day is Toronto\'s');
  const stops = people.filter((p) => p.place === 'village').flatMap((p) => ['day', 'evening', 'night'].flatMap((when) => stopsOf(p, when).map((s) => s.at.map((n) => n * 16))));
  const places = [...Object.values(village.doors), ...village.stalls.map((s) => [s.x, s.y]), village.spawn, village.spots.race, village.spots.fish, ...stops];
  for (const [name, { solid, things, boxes }] of Object.entries(village.holidays)) {
    const ground = new Ground(village); for (const box of solid) ground.hold(box, box);
    for (const at of places) { assert.ok(!ground.hits(...at), `${name} covers ${at}`); const end = ground.route(village.spawn, at).at(-1) ?? village.spawn; assert.ok(Math.hypot(end[0] - at[0], end[1] - at[1]) < 8, `${name} blocks the way to ${at}`); }
    for (const [x, y] of Object.values(village.doors)) for (const [a, b, w, h] of solid) assert.ok(a > x + 14 || a + w < x - 14 || b > y + 40 || b + h < y - 8, `${name} crowds the door at ${x}, ${y}`);
    for (const [thing] of things) assert.ok(boxes[thing], thing);
  }
});

test('the trail can be run from flag to flag, and the medal times suit it', async () => {
  const trail = art('trail'), ground = new Ground(trail), { medals, PACE, medalFor, readBest } = await load('farm/medals.ts');
  const me = new Walker(...trail.start, ground, village.farmer.speed); me.pace = PACE; let seconds = 0; assert.ok(!ground.hits(...trail.start));
  for (const goal of [...trail.flags, trail.start]) { me.path = ground.route(me.at, goal); while (me.path.length) { me.step(1 / 60, new Set()); seconds += 1 / 60; assert.ok(!ground.hits(me.x, me.y)); assert.ok(seconds < 60); } assert.ok(near(me.at, goal, 8), `${goal} is out of reach`); }
  const [gold, silver, bronze] = medals; assert.ok(seconds < gold.under - 1 && gold.under < seconds * 1.25, `the quickest way takes ${seconds.toFixed(1)}`); assert.ok(gold.under < silver.under && silver.under < bronze.under);
  assert.equal(medalFor(gold.under - 0.1).id, 'gold'); assert.equal(medalFor(gold.under).id, 'silver'); assert.equal(medalFor(bronze.under), undefined);
  assert.equal(readBest('{"best":31.4}'), 31.4); for (const bad of [null, '', '{', '3', '{"best":"9"}', '{"best":2}', '{"best":null}']) assert.equal(readBest(bad), null);
  assert.ok(near(ground.route(trail.spawn, trail.start).at(-1), trail.start, 4)); assert.ok(near(outside.route(village.spawn, village.doors.trail).at(-1), village.doors.trail, 6), 'the stairs are out of reach');
});

test('the arcade market adds up, and spreading money softens the fall', async () => {
  const { Market, athletes, CASH, lesson } = await load('farm/market.ts'); let one = 0, spread = 0;
  for (let n = 0; n < 300; n++) {
    let seed = n + 1; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const a = new Market(chance); seed = n + 1; const b = new Market(chance), all = a.hurt.who; assert.notEqual(a.hurt.who, a.star.who);
    for (let i = 0; i < 5; i++) a.buy(all); assert.equal(a.cash, 0); assert.ok(Math.abs(a.worth - CASH) < 1e-6); athletes.forEach((_, i) => b.buy(i));
    while (!a.over) a.tick(); seed = n + 99; while (!b.over) b.tick(); assert.equal(a.left, 0); assert.equal(a.beat, 120); assert.ok(a.most > 0.99 && b.most < 0.5); one += a.lost; spread += b.lost;
    const w = b.worth; athletes.forEach((_, i) => b.sell(i)); assert.ok(Math.abs(b.worth - w) < 1e-6); for (const p of a.prices.flat()) assert.ok(p >= 1 && Number.isFinite(p)); for (const text of [...lesson(a), ...lesson(b)]) assert.doesNotMatch(text, /NaN|undefined/);
  }
  assert.ok(one / 300 > 380 && spread / 300 < 180, `${one / 300} and ${spread / 300}`); assert.match(lesson(new Market())[0], /kept your cash/);
});

test('the garden grows by the clock, needs water twice, and survives a spoiled save', async () => {
  const { HALF, growth, ripe, thirsty, pour, stage, read } = await load('farm/garden.ts'), bed = { crop: 0, water: [] };
  assert.ok(thirsty(bed, 0) && stage(bed, 1e9) === 0, 'seeds wait for water'); assert.ok(pour(bed, 1000) && !pour(bed, 2000), 'wet soil takes no more');
  assert.equal(growth(bed, 1000 + HALF * 9), 0.5); assert.ok(pour(bed, 1000 + HALF * 9)); assert.ok(!ripe(bed, HALF * 10 - 1) && ripe(bed, 1000 + HALF * 10) && !thirsty(bed, 1e12)); assert.ok(HALF * 2 >= 60_000 && HALF * 2 <= 120_000, 'a minute or two');
  for (const bad of [null, '', 'x', '[]', 'null', '{"patches":{"winter":{"next":9,"beds":"no"}},"picked":-2}']) assert.equal(read(bad, 6, 5).picked, 0);
  const kept = read(JSON.stringify({ picked: 4, patches: { winter: { next: 1, beds: [{ crop: 1, water: [9e9, 'a'] }, { crop: 77, water: [] }] } } }), 6, 50).patches.winter;
  assert.deepEqual(kept, { next: 1, beds: [{ crop: 1, water: [50] }, null, null, null, null, null] });
});

test('every bed and the seed chest can be reached', () => { const ground = new Ground(village); for (const at of [village.garden.at, ...village.garden.beds.map(([x, y]) => [x, y + 2])]) assert.ok(near(follow(ground, village.spawn, at), at, 8), `${at} is out of reach`); });

test('nobody has to chase Clint: whoever walks to where he is finds him there', async () => {
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
  const { Villager } = await load('village/people.ts'), clint = people.find((p) => p.id === 'clint'), room = rooms.workshop, missed = []; let walks = 0, strolling = 0;
  for (let i = 0; i < 240; i++) {
    const ground = new Ground({ ...room, spawn: room.start }), v = new Villager({ ...clint, evening: clint.day, night: clint.day }, { width: 256 }); v.join(ground);
    const from = i % 3 ? room.spots[i % room.spots.length].at : room.start; for (let n = 0; n < 200 + i * 47; n++) v.step(1 / 60, from); // somewhere on his round
    if (i % 2) { for (let n = 0; n < 60 * 90 && !v.walking; n++) v.step(1 / 60, from); for (let n = 0; n < i % 50; n++) v.step(1 / 60, from); } // or just setting off
    if (ground.hits(...from) || v.meets(from)) continue; const seen = [...v.at]; if (v.walking) strolling++; walks++;
    const me = new Walker(...from, ground, village.farmer.speed), to = [[18, 4], [-18, 4], [0, 18], [0, -16]].map(([a, b]) => [seen[0] + a, seen[1] + b]).filter(([a, b]) => !ground.hits(a, b)).sort((a, b) => Math.hypot(a[0] - from[0], a[1] - from[1]) - Math.hypot(b[0] - from[0], b[1] - from[1]))[0]; if (!to) continue;
    me.path = ground.route(from, to); let n = 0; while (me.path.length && n++ < 1200) { me.step(1 / 60, new Set()); v.step(1 / 60, me.at); }
    if (!v.meets(me.at)) missed.push(`${from} to ${seen}, now ${v.at.map(Math.round)}`);
  }
  assert.ok(walks > 120 && strolling > 20, `${walks} walks, ${strolling} while he was on his way`); assert.deepEqual(missed, []);
  // and he still goes on his round when nobody comes, or when someone walks away
  const v = new Villager({ ...clint, evening: clint.day, night: clint.day }, { width: 256 }); v.join(new Ground({ ...room, spawn: room.start })); const stops = new Set(); let y = v.at[1] + 40; for (let n = 0; n < 60 * 120; n++) { y += 0.06; v.step(1 / 60, [v.at[0], y]); if (!v.walking) stops.add(v.at.join()); } assert.ok(stops.size > 1, 'he stands still for good');
});
