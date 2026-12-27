/* The journal: a short list that leads to the projects, the jobs, the resume, Sam and the secrets. It is kept in this browser only, and opens only when asked. */
import { show } from './panels';

export const quests = ['project', 'jobs', 'resume', 'sam', 'secrets'] as const;
export const secrets = ['cat', 'letter', 'fish'] as const;
export type Quest = (typeof quests)[number];
export type Secret = (typeof secrets)[number];
const KEY = 'village-journal';

interface Page { done: string[]; noticed: boolean; hat: boolean }
/** Whatever is saved, with anything unknown or damaged left out. */
export function readPage(text: string | null): Page {
  try { const p = JSON.parse(text ?? '{}') as Partial<Page> | null, known: string[] = [...quests, ...secrets]; return { done: Array.isArray(p?.done) ? known.filter((k) => p.done!.includes(k)) : [], noticed: p?.noticed === true, hat: p?.hat === true }; }
  catch { return { done: [], noticed: false, hat: false }; }
}

export class Journal {
  private page: Page;
  private box = document.getElementById('journal') as HTMLDialogElement;
  private button = document.getElementById('journal-open')!;
  /** `lead` closes the journal and shows the way to a quest. `dress` puts the reward on, or takes it off. */
  constructor(lead: (quest: Quest) => void, private dress: () => void) {
    let kept: string | null = null; try { kept = localStorage.getItem(KEY); } catch { /* storage is blocked, so it lasts for this visit */ }
    this.page = readPage(kept);
    for (const b of this.box.querySelectorAll<HTMLElement>('[data-lead]')) b.addEventListener('click', () => { this.box.close(); lead(b.dataset.lead as Quest); });
    this.box.querySelector('.hat')!.addEventListener('click', () => { this.page.hat = !this.page.hat; this.save(); this.dress(); });
    this.paint();
  }
  get noticed() { return this.page.noticed; }
  notice() { this.page.noticed = true; this.save(); }
  /** Everything is found, and the visitor chose to wear the hat. */
  get hat() { return this.page.hat && this.complete; }
  get complete() { return quests.every((q) => this.page.done.includes(q)); }

  mark(what: Quest | Secret) {
    const { done } = this.page; if (done.includes(what)) return; done.push(what);
    if (secrets.every((s) => done.includes(s)) && !done.includes('secrets')) done.push('secrets');
    this.save();
  }
  open(from: HTMLElement) { show(this.box, from, this.box.querySelector('h2')!); this.box.querySelector('.panel-body')!.scrollTop = 0; }

  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.page)); } catch { /* storage is blocked */ } this.paint(); }
  private paint() {
    const { done } = this.page, n = quests.filter((q) => done.includes(q)).length, found = secrets.filter((s) => done.includes(s)).length;
    for (const row of this.box.querySelectorAll<HTMLElement>('[data-quest]')) { const ok = done.includes(row.dataset.quest!); row.classList.toggle('done', ok); row.querySelector('.state')!.textContent = ok ? 'Done: ' : 'To do: '; }
    this.box.querySelector('.found')!.textContent = `${found} of ${secrets.length} found.`;
    this.button.querySelector('.set')!.textContent = `${n}/${quests.length}`; this.button.setAttribute('aria-label', `Journal, ${n} of ${quests.length} done`);
    const reward = this.box.querySelector<HTMLElement>('.reward')!; reward.classList.toggle('won', this.complete); reward.querySelector('p')!.textContent = this.complete ? 'Everything is done. The straw hat is yours.' : 'Finish the list to earn a hat for your character.';
    const hat = reward.querySelector<HTMLElement>('.hat')!; hat.hidden = !this.complete; hat.textContent = this.page.hat ? 'Take the hat off' : 'Wear the hat';
  }
}
