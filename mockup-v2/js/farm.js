/* The farm page: keys, clicks and taps, doors, and the five place panels. */
(async function () {
  'use strict';
  const { V, World, Loop, Farmer, route, hits, reach, wet, calm, onCalm } = window.Valley, $ = (id) => document.getElementById(id);
  const stage = $('stage'), cv = stage.querySelector('canvas'), hint = $('hint'), prompt = $('prompt'), names = { market: 'Market', workshop: 'Workshop', post: 'Post office', cabin: 'Cabin', library: 'Library' };
  const stallNames = { trade: 'Trade Superstars', gridiron: 'Gridiron Warehouse', teachly: 'Teachly', minewatch: 'MineWatch' };
  const returnTo = new WeakMap(), panelOpen = () => document.querySelector('dialog[open]') !== null;
  let wake = () => {};

  function openPanel(id, opener, stall) {
    if (panelOpen()) return;
    const p = $('panel-' + id); returnTo.set(p, opener); p.showModal(); p.querySelector('.panel-body').scrollTop = 0; p.querySelector('h2').focus({ preventScroll: true });
    if (stall && stall !== 'trade') $('stall-' + stall).scrollIntoView();
  }
  for (const p of document.querySelectorAll('dialog')) {
    p.querySelector('.close').addEventListener('click', () => p.close());
    p.addEventListener('click', (e) => { const r = p.getBoundingClientRect(); if (e.target === p && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) p.close(); });
    p.addEventListener('keydown', (e) => { // moved by hand: Safari's Tab skips links and buttons
      if (e.key !== 'Tab') return; e.preventDefault();
      const stops = [...p.querySelectorAll('a[href], button, .panel-body[tabindex]')], i = stops.indexOf(document.activeElement), n = stops.length; stops[e.shiftKey ? (i <= 0 ? n - 1 : i - 1) : (i + 1) % n].focus();
    });
    p.addEventListener('close', () => { returnTo.get(p)?.focus({ preventScroll: true }); wake(); });
  }
  let open = openPanel;
  for (const b of document.querySelectorAll('[data-place]')) b.addEventListener('click', () => open(b.dataset.place, b));
  const hideHint = () => { hint.hidden = true; };
  $('hint-close').addEventListener('click', () => { hideHint(); stage.focus({ preventScroll: true }); });

  let world;
  try { world = await World.load(); } catch (e) { hideHint(); $('load-failed').hidden = false; throw e; }
  const me = new Farmer(...V.spawn), keys = new Set(); let view, near = null, hover = null, goal = null;
  const cam = () => world.camera(view, me.x, me.y - 16);
  const draw = () => world.draw(view, cam(), me, new Set([near && near.id, hover].filter(Boolean)));
  const resize = () => { view = world.fit(cv, stage.clientWidth, stage.clientHeight); draw(); };
  const loop = new Loop((dt) => {
    if (keys.size) goal = null;
    const there = me.step(dt, keys); if (me.moving) hideHint(); if (!calm()) world.step(dt);
    if (there) arrive(); findNear(); draw(); if (panelOpen() || (calm() && !keys.size)) loop.stop();
  });
  wake = () => { if (panelOpen() || document.hidden) loop.stop(); else if (calm() && !keys.size) { loop.stop(); draw(); } else loop.start(); };

  const doorOf = (g) => (g.id === 'market' ? V.stalls.find((s) => s.key === g.stall) || V.stalls[0] : { x: V.doors[g.id][0], y: V.doors[g.id][1] });
  function findNear() {
    let best = null, bd = 20;
    for (const s of V.stalls) { const d = Math.hypot(s.x - me.x, s.y - me.y); if (d < bd) { bd = d; best = { id: 'market', stall: s.key }; } }
    for (const id in V.doors) { const d = Math.hypot(V.doors[id][0] - me.x, V.doors[id][1] - me.y); if (d < bd) { bd = d; best = { id }; } }
    if (best?.id === near?.id && best?.stall === near?.stall) return; near = best; prompt.hidden = !near; if (!near) return;
    const what = near.stall ? `${stallNames[near.stall]} stall` : names[near.id];
    if (matchMedia('(pointer: coarse)').matches) prompt.textContent = `Tap to open: ${what}`; else { const k = document.createElement('kbd'); k.textContent = 'E'; prompt.replaceChildren('Press ', k, ` to open: ${what}`); }
  }
  open = (id, opener, stall) => { if (panelOpen()) return; me.halt(); keys.clear(); goal = null; findNear(); draw(); openPanel(id, opener, stall); };
  function arrive() { const g = goal; goal = null; me.moving = false; if (g) { me.facing = 'up'; open(g.id, stage, g.stall); } }
  function walkTo(x, y, g = null) {
    goal = g; me.path = route([me.x, me.y], [x, y]); hideHint(); if (!calm() && me.path.length) { wake(); return; }
    const end = me.path.at(-1); if (end) [me.x, me.y] = end; me.path = []; findNear(); draw(); arrive();
  }
  function placeAt(x, y) {
    for (const s of V.stalls) if (Math.abs(x - s.x) < 26 && y > s.y - 76 && y < s.y - 6) return { id: 'market', stall: s.key };
    for (const id in V.hits) { const [a, b, w, h] = V.hits[id], lw = V.boxes['label-' + id][2] / 2, [lx, ly] = V.labels[id]; if ((x >= a && x <= a + w && y >= b && y <= b + h) || (Math.abs(x - lx) < lw && Math.abs(y - ly) < 11)) return id === 'market' ? { id, stall: 'trade' } : { id }; }
    return null;
  }
  const KEYS = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' };
  addEventListener('keydown', (e) => {
    if (panelOpen() || e.ctrlKey || e.metaKey || e.altKey) return; const key = e.key.toLowerCase(), way = KEYS[key];
    if (way) { e.preventDefault(); if (document.activeElement !== stage) stage.focus({ preventScroll: true }); keys.add(way); wake(); return; }
    const control = e.target.closest?.('a, button'); if (near && !e.repeat && (key === 'e' || (key === 'enter' && !control))) { e.preventDefault(); open(near.id, control || stage, near.stall); }
  });
  addEventListener('keyup', (e) => { const way = KEYS[e.key.toLowerCase()]; if (way) keys.delete(way); }); addEventListener('blur', () => keys.clear());
  const at = (e) => { const r = stage.getBoundingClientRect(), [ox, oy] = cam(); return [(e.clientX - r.left) / view.z + ox, (e.clientY - r.top) / view.z + oy]; };
  stage.addEventListener('click', (e) => { const p = at(e), g = placeAt(...p); if (g) { const d = doorOf(g); walkTo(d.x, d.y, g); } else walkTo(...p); });
  stage.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; hover = placeAt(...at(e))?.id || null; stage.classList.toggle('can-open', !!hover); if (!loop.running) draw(); });
  stage.addEventListener('pointerleave', () => { hover = null; if (!loop.running) draw(); });
  prompt.addEventListener('click', () => { if (near) open(near.id, stage, near.stall); });
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => wake()); onCalm(() => wake());
  resize(); findNear(); wake();
  if (/inspect/.test(location.search)) window.farm = { me, world, keys, loop, V, hits, reach, wet, route, walkTo, doorOf, cam, get view() { return view; }, get near() { return near; } };
})();
