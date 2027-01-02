/* What the things in the rooms say when a visitor looks at them. Every fact comes from content.ts, so a change there shows up here. */
import { content, type ProjectId } from '../content';

const project = (id: ProjectId) => content.projects.find((p) => p.id === id)!, job = (role: string) => content.work.find((j) => j.role.includes(role))!;
const about = (id: ProjectId) => `${project(id).name}. ${project(id).text}`, worked = (role: string) => { const j = job(role); return `${j.org}, ${j.dates}. ${j.text ?? `${j.role}.`}`; };
const pages = content.projects.filter((p) => p.repo).map((p) => p.name);

/** does: finishes "Press E to". say: the line shown. The names are those in tools/art/rooms.config.json. */
export const objects: Record<string, { does: string; say: string }> = {
  arcade: { does: 'play the arcade machine', say: '' }, // it opens src/farm/arcade.ts
  crates: { does: 'look in the crates', say: about('gridiron') },
  easel: { does: 'read the easel', say: about('teachly') },
  map: { does: 'study the map', say: about('minewatch') },
  sunflower: { does: 'look at the sunflower', say: `A sunflower for ${job('Full-Stack').org}, two co-op terms running.` },
  letters: { does: 'look through the papers', say: worked('Full-Stack') },
  robot: { does: 'look at the machine', say: worked('(AI)') },
  parcel: { does: 'read the parcel', say: `Packed for ${job('Engineering Intern').org}: ${job('Engineering Intern').role}, ${job('Engineering Intern').dates}.` },
  study: { does: 'look at the study desk', say: `${content.education.school}. ${content.education.degree}, ${content.education.dates}.` },
  cloud: { does: 'poke the cloud', say: `A small cloud, fully certified: ${content.certification}.` },
  globe: { does: 'spin the globe', say: 'The globe spins, slows down and stops on Toronto.' },
  shoes: { does: 'look at the running shoes', say: `Running shoes, for the ${content.race.name} on ${content.race.date}.` },
  tv: { does: 'watch the TV', say: `Game film. ${content.interests[1]} on a small screen.` },
  dice: { does: 'roll the dice', say: '' },
  parcels: { does: 'read the parcels', say: `${pages.length} parcels, one for each public project: ${pages.slice(0, -1).join(', ')} and ${pages.at(-1)}. The code is on GitHub.` },
  phone: { does: 'try the phone', say: 'No ring. LinkedIn is the better line.' },
  low: { does: 'look at the green stones', say: 'Low risk: one lantern and green stones.' },
  medium: { does: 'look at the orange stones', say: 'Medium risk: two lanterns and orange stones.' },
  high: { does: 'look at the red stones', say: 'High risk: three lanterns and red stones. A ranking puts sites like this at the top.' },
  bench: { does: 'look at the bench', say: 'A bench for anyone waiting on a reply.' },
};
/** Two dice, and how often that total comes up. */
export function roll(chance = Math.random) { const a = 1 + Math.floor(chance() * 6), b = 1 + Math.floor(chance() * 6), sum = a + b; return `${a} and ${b}, so ${sum}. The odds of ${sum === 8 || sum === 11 ? 'an' : 'a'} ${sum} are ${6 - Math.abs(7 - sum)} in 36.`; }
