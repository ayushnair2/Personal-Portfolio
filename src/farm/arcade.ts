/* The arcade machine on screen. Loaded when someone first plays. Closing it at any time ends the game. */
import { dress, type Look } from '../village/dress';
import { athletes, BEAT, CASH, dollars, lesson, Market } from './market';
import { show } from './panels';

const box = document.getElementById('arcade') as HTMLDialogElement, get = <T extends HTMLElement>(part: string) => box.querySelector<T>(part)!;
const rows = [...box.querySelectorAll<HTMLElement>('[data-athlete]')], news = get('.news'), LOOKS: Look[] = [
  { skin: 3, hair: 13, hairColor: 4, shirt: 2, pants: 1, pantsColor: 0 }, { skin: 9, hair: 2, hairColor: 0, shirt: 9, pants: 0, pantsColor: 2 },
  { skin: 6, hair: 17, hairColor: 8, shirt: 16, pants: 0, pantsColor: 3 }, { skin: 1, hair: 7, hairColor: 5, shirt: 20, pants: 1, pantsColor: 7 },
];
let market = new Market(), timer = 0, dressed = false;
const set = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };
const turn = (to: 'intro' | 'game' | 'end') => { for (const part of box.querySelectorAll<HTMLElement>('[data-screen]')) part.hidden = part.dataset.screen !== to; get('.arcade-body').scrollTop = 0; };

function paint() {
  set(get('.left'), `${market.left} s`); set(get('.cash'), dollars(market.cash)); set(get('.worth'), dollars(market.worth));
  rows.forEach((row, i) => {
    const part = (name: string) => row.querySelector<HTMLElement>(name)!, now = market.price(i), first = market.prices[i]![0]!, change = Math.round((now / first - 1) * 100), held = market.value(i);
    set(part('.price'), `$${now.toFixed(2)}`); set(part('.change'), `${change < 0 ? '-' : '+'}${Math.abs(change)}%`); part('.change').classList.toggle('down', change < 0); set(part('.held'), held >= 0.5 ? `You hold ${dollars(held)}` : 'You hold none');
    part('[data-do=buy]').toggleAttribute('disabled', market.cash < 1); part('[data-do=sell]').toggleAttribute('disabled', held < 0.01);
    line(part('canvas.chart') as HTMLCanvasElement, market.prices[i]!);
  });
}
/** The price so far, left to right over the whole minute. */
function line(canvas: HTMLCanvasElement, prices: number[]) {
  const cx = canvas.getContext('2d')!, { width: w, height: h } = canvas, low = Math.min(...prices) * 0.97, high = Math.max(...prices) * 1.03; cx.clearRect(0, 0, w, h); cx.fillStyle = prices.at(-1)! < prices[0]! ? '#ff9a7a' : '#8ee06a';
  const y = (p: number) => Math.round((h - 2) * (1 - (p - low) / (high - low))); let was = y(prices[0]!);
  prices.forEach((p, i) => { const at = y(p); cx.fillRect(Math.round((i / 120) * (w - 2)), Math.min(at, was), 2, Math.abs(at - was) + 2); was = at; });
}

function stop() { clearInterval(timer); timer = 0; }
function start() {
  stop(); market = new Market(); set(news, 'The market is open. Buy, sell, or wait.'); turn('game'); paint(); rows[0]!.querySelector<HTMLElement>('[data-do=buy]')!.focus({ preventScroll: true });
  timer = window.setInterval(() => { if (document.hidden) return; market.tick(); if (market.news) set(news, market.news); paint(); if (market.over) end(); }, BEAT * 1000);
}
function end() {
  stop(); const gain = Math.round(market.worth) - CASH; set(get('.result'), `You finished with ${dollars(market.worth)}, ${gain === 0 ? 'right where you began' : `${dollars(Math.abs(gain))} ${gain > 0 ? 'up' : 'down'}`}.`);
  get('.lesson').replaceChildren(...lesson(market).map((text) => { const p = document.createElement('p'); p.textContent = text; return p; })); turn('end'); get('[data-screen=end] h3').focus({ preventScroll: true });
}
rows.forEach((row, i) => { for (const b of row.querySelectorAll<HTMLElement>('[data-do]')) b.addEventListener('click', () => {
  if (b.dataset.do === 'buy') { market.buy(i); set(news, `Bought ${athletes[i]!.name}. ${dollars(market.cash)} left.`); } else { market.sell(i); set(news, `Sold ${athletes[i]!.name}. Cash: ${dollars(market.cash)}.`); }
  paint(); if (b.hasAttribute('disabled')) (box.querySelector<HTMLElement>(`[data-athlete]:nth-child(${i + 1}) [data-do]:not([disabled])`) ?? box.querySelector<HTMLElement>('[data-do]:not([disabled])'))?.focus({ preventScroll: true }); // a button that has just gone grey would drop the keyboard
}); });
for (const b of box.querySelectorAll('.start')) b.addEventListener('click', start);
box.addEventListener('close', stop);

/** `wardrobe` is the picture visitors' own characters are cut from. */
export function openArcade(from: HTMLElement, wardrobe: CanvasImageSource) {
  if (!dressed) { dressed = true; rows.forEach((row, i) => { row.querySelector<HTMLCanvasElement>('canvas.face')!.getContext('2d')!.drawImage(dress(LOOKS[i]!, wardrobe), 0, 2, 16, 18, 0, 0, 16, 18); }); }
  stop(); turn('intro'); show(box, from, box.querySelector('h2')!);
}
