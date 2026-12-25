/* Home: a fixed look at the village square, with the farmer taking a stroll. */
(async function () {
  'use strict';
  const { V, World, Loop, Farmer, route, calm, onCalm } = window.Valley, box = document.querySelector('.scene'), cv = box.querySelector('canvas');
  const world = await World.load(), me = new Farmer(400, 414), stops = [[620, 414], [500, 372], [400, 352], [400, 270], [560, 270], [560, 352], [400, 414]]; let at = 0, rest = 1.5, view, cam;
  function fit() {
    view = world.fit(cv, box.clientWidth, box.clientHeight); const wide = box.clientWidth > 820, card = document.querySelector('.hello').getBoundingClientRect();
    const free = wide ? card.right / view.z : 0; cam = world.camera(view, wide ? 480 - free / 2 + 4 : 480, wide ? 200 : 218); draw();
  }
  const draw = () => world.draw(view, cam, me);
  const loop = new Loop((dt) => { world.step(dt); if (rest > 0) { rest -= dt; me.moving = false; if (rest <= 0) me.path = route([me.x, me.y], stops[at]); } else if (me.step(dt, new Set())) { at = (at + 1) % stops.length; rest = 0.6 + Math.random() * 1.6; me.moving = false; } draw(); });
  const wake = () => { loop.stop(); if (calm()) draw(); else loop.start(); };
  addEventListener('resize', fit); document.addEventListener('visibilitychange', wake); onCalm(wake); document.fonts.ready.then(fit); fit(); wake();
})();
