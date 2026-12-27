/* Checks a new villager from the maker page and adds them to src/people.json. */
export interface New { name: string; place: string; at: number[]; lines: string[]; answer: string; picture: string }
const PLACES = ['village', 'market', 'workshop', 'library', 'cabin', 'post'];
/** The maker's picture: sixteen cells of 16 by 32, four steps each way. */
export const WIDE = 256, TALL = 32;

const text = (value: unknown, most: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '');
/** A short name for files and code: "Ana María" is ana-maria. */
export const idOf = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The new text of people.json and the picture to write, or an error that says what to change. The rest of the file keeps its layout. */
export function add(file: string, from: Partial<New>): { id: string; file: string; picture: Buffer } {
  const name = text(from.name, 16), id = idOf(name), lines = (Array.isArray(from.lines) ? from.lines : []).map((l) => text(l, 240)).filter(Boolean).slice(0, 6), at = Array.isArray(from.at) ? from.at.map(Number) : [];
  if (!id) throw new Error('Give them a name with at least one letter or number.');
  if ((JSON.parse(file).people as { id: string }[]).some((p) => p.id === id)) throw new Error(`Someone called ${id} is already in src/people.json. Pick another name, or remove them first.`);
  if (!lines.length) throw new Error('Give them at least one line.');
  if (!PLACES.includes(String(from.place)) || at.length !== 2 || !at.every((n) => Number.isFinite(n) && n >= 0 && n < 200)) throw new Error('Click the map to choose where they stand.');
  const picture = Buffer.from(String(from.picture).replace(/^data:image\/png;base64,/, ''), 'base64');
  if (picture.length < 33 || picture.toString('latin1', 1, 4) !== 'PNG' || picture.readUInt32BE(16) !== WIDE || picture.readUInt32BE(20) !== TALL) throw new Error('The picture did not arrive whole. Try again.');
  const q = JSON.stringify, list = (all: string[]) => `[${all.map((l) => q(l)).join(', ')}]`;
  const entry = `    {\n      "id": ${q(id)}, "name": ${q(name)}, "place": ${q(from.place)}, "at": [${at.map((n) => Math.round(n * 10) / 10).join(', ')}], "sprite": "/art/people/${id}.png",\n      "lines": ${list(lines)},\n      "answers": [{"label": ${q(text(from.answer, 40) || 'Bye')}}]\n    }`;
  const end = file.lastIndexOf('\n  ]\n}'); if (end < 0) throw new Error('src/people.json is not laid out as expected, so nothing was written.');
  const next = `${file.slice(0, end)},\n${entry}${file.slice(end)}`; JSON.parse(next); return { id, file: next, picture };
}
