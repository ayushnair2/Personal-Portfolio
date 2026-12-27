/* Behaviour of the villager maker page. It uses the village's own code, so what it shows is what the site will show. */
import { choices, dress, hairColor, pantsColor, pantsName, parts, randomLook, type Look, type Part } from '../../src/village/dress';
import { loadPicture, type Point } from '../../src/village/data';
import type { PlaceId } from '../../src/content';
import { nextSky, sky } from '../../src/village/light';
import { Room } from '../../src/village/room';
import type { View } from '../../src/village/scene';
import { Walker } from '../../src/village/walker';
import { World } from '../../src/village/world';
import { say } from '../../src/farm/talk';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = get<HTMLFormElement>('maker'), field = (name: string) => form.elements.namedItem(name) as HTMLInputElement, where = get('where'), result = get('result');
const figure = get<HTMLCanvasElement>('figure').getContext('2d')!, map = get<HTMLCanvasElement>('map'), cx = map.getContext('2d')!;
const [world, wardrobe] = await Promise.all([World.load(true), loadPicture('wardrobe')]);
while (sky() !== 'day') nextSky(); // easier to see
const WAYS = ['down', 'right', 'up', 'left'];

let look: Look = randomLook(), strip = document.createElement('canvas'), scene: World | Room = world, good = false;
const names: Partial<Record<Part, (i: number) => string>> = { hairColor: (i) => hairColor(i).name, pants: pantsName, pantsColor: (i) => pantsColor(i).name };

/** Four steps each way: standing, one foot, standing, the other foot. */
function paint() {
  const sheet = dress(look, wardrobe); strip = document.createElement('canvas'); strip.width = 256; strip.height = 32; const s = strip.getContext('2d')!;
  WAYS.forEach((_, row) => [0, 1, 0, 3].forEach((col, i) => s.drawImage(sheet, col * 16, row * 32, 16, 32, (row * 4 + i) * 16, 0, 16, 32)));
  for (const part of parts) { field(part).max = String(choices[part] - 1); field(part).value = String(look[part]); get(`now-${part}`).textContent = names[part]?.(look[part]) ?? `${look[part] + 1} of ${choices[part]}`; }
}
let step = 0; const walk = () => { figure.clearRect(0, 0, 64, 32); for (let i = 0; i < 4; i++) figure.drawImage(strip, (i * 4 + step) * 16, 0, 16, 32, i * 16, 0, 16, 32); step = (step + 1) % 4; };
setInterval(walk, 170);

const spot = (): Point => [Math.round(Number(field('x').value) * 16), Math.round(Number(field('y').value) * 16)];
const chosen = () => field('x').value !== '' && field('y').value !== '';
/** What they must not stand on: doors, stalls and shelves, and the people already there. The tests hold the same rule. */
function trouble([x, y]: Point): string {
  const keep: (readonly number[])[] = scene instanceof Room ? [scene.plan.exit, scene.plan.start, ...scene.plan.spots.map((s) => s.at)] : [world.v.spawn, ...Object.values(world.v.doors), ...world.v.stalls.map((s) => [s.x, s.y]), world.v.spots.race];
  if (x < 8 || y < 8 || x > scene.w - 8 || y > scene.h - 2 || scene.ground.hits(x, y)) return 'Something is in the way there.';
  if (keep.some(([a, b]) => Math.hypot(a! - x, b! - y) <= 18)) return 'That is too close to a door, a stand or something to read.';
  if (scene.people.some((p) => Math.hypot(p.at[0] - x, p.at[1] - y) <= 24)) return `That is too close to someone else.`;
  return '';
}
function draw() {
  const view: View = { cx, d: 1, z: 1, w: scene.w, h: scene.h }; map.width = scene.w; map.height = scene.h; cx.imageSmoothingEnabled = false;
  const away = new Walker(-99, -99, scene.ground, 80), at = spot(), here = chosen(); const why = here ? trouble(at) : ''; good = here && !why;
  scene.draw(view, [0, 0], away, undefined, here ? [{ y: at[1], draw: (c) => { c.fillStyle = good ? '#fff8' : '#f008'; c.fillRect(at[0] - 9, at[1] - 7, 18, 9); c.drawImage(strip, 0, 0, 16, 32, at[0] - 8, at[1] - 31, 16, 32); } }] : []);
  where.textContent = !here ? 'Click the map where they should stand.' : why || 'They can stand here.';
}
const refresh = () => { paint(); draw(); };

for (const part of parts) field(part).addEventListener('input', () => { look = { ...look, [part]: Number(field(part).value) }; refresh(); });
get('chance').addEventListener('click', () => { look = randomLook(); refresh(); });
for (const n of ['x', 'y']) field(n).addEventListener('input', draw);
map.addEventListener('click', (e) => { const r = map.getBoundingClientRect(); field('x').value = ((e.clientX - r.left) / 16).toFixed(1); field('y').value = ((e.clientY - r.top) / 16).toFixed(1); draw(); });
field('place').addEventListener('change', async () => { const id = field('place').value; scene = id === 'village' ? world : await Room.enter(id as PlaceId, world.kit); field('x').value = field('y').value = ''; draw(); });

const lines = () => field('lines').value.split('\n').map((l) => l.trim()).filter(Boolean);
get('hear').addEventListener('click', () => {
  const all = lines(), from = get('hear'); if (!all.length) { result.textContent = 'Write a line first.'; return; }
  const line = (i: number) => say({ who: field('name').value.trim() || 'No name yet', text: all[i]!.replace('{hey}', 'Hey, welcome!'), face: { sheet: strip }, answers: i < all.length - 1 ? [{ label: 'Next', run: () => line(i + 1) }, { label: 'Bye' }] : [{ label: field('answer').value || 'Bye' }] }, from); line(0);
});
form.addEventListener('submit', async (e) => {
  e.preventDefault(); draw(); if (!good) { result.textContent = where.textContent; where.scrollIntoView({ block: 'center' }); return; }
  const [x, y] = [Number(field('x').value), Number(field('y').value)];
  const reply = await fetch('/villager/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: field('name').value, place: field('place').value, at: [x, y], lines: lines(), answer: field('answer').value, picture: strip.toDataURL('image/png') }) });
  const { id, error } = await reply.json() as { id?: string; error?: string }, words = error ?? `Saved as ${id}. Open /farm to meet them, then run npm test.`;
  if (id) sessionStorage.setItem('villager-saved', words); result.textContent = words; // the page reloads by itself when people.json changes
});
result.textContent = sessionStorage.getItem('villager-saved') ?? ''; sessionStorage.removeItem('villager-saved');
refresh(); document.documentElement.dataset.ready = '';
