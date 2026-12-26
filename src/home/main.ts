/* Home: a fixed look at the village square, with the farmer taking a stroll. */
import type { Point } from '../village/data';
import { Loop, calm, onCalmChange } from '../village/motion';
import { Walker } from '../village/walker';
import { World } from '../village/world';

const STOPS: Point[] = [[620, 414], [500, 372], [400, 352], [400, 270], [520, 270], [520, 352], [400, 414]];
const box = document.querySelector<HTMLElement>('.scene')!, canvas = box.querySelector('canvas')!, card = document.querySelector('.hello')!;
const world = await World.load().catch((error: unknown) => { const still = new Image(); still.className = 'still'; still.src = '/art/square.png'; still.alt = ''; canvas.replaceWith(still); throw error; });
const me = new Walker(400, 414, world.ground, world.v.farmer.speed), nobody: ReadonlySet<never> = new Set();
let next = 0, rest = 1.5, view = world.fit(canvas, box.clientWidth, box.clientHeight), camera: Point = [0, 0];

const draw = () => world.draw(view, camera, me);
function fit() {
  view = world.fit(canvas, box.clientWidth, box.clientHeight);
  const wide = box.clientWidth > 820, covered = wide ? card.getBoundingClientRect().right / view.z : 0;
  camera = world.camera(view, wide ? 484 - covered / 2 : 480, wide ? 200 : 218); draw();
}
const loop = new Loop((dt) => {
  world.step(dt);
  if (rest > 0) { rest -= dt; me.moving = false; if (rest <= 0) me.path = world.ground.route(me.at, STOPS[next]!); }
  else if (me.step(dt, nobody)) { next = (next + 1) % STOPS.length; rest = 0.6 + Math.random() * 1.6; me.moving = false; }
  draw();
});
const wake = () => { loop.stop(); if (calm()) draw(); else loop.start(); };
addEventListener('resize', fit); document.addEventListener('visibilitychange', wake); onCalmChange(wake);
void document.fonts.ready.then(fit); fit(); wake();
