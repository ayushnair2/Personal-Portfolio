/* Puts a character together the way the game does: body, trousers, shirt, hair, arms. The pieces are packed by tools/art/farmer.py. */
import wardrobe from './wardrobe.json';

/** Each part is a position in the wardrobe's own list. */
export interface Look { skin: number; hair: number; hairColor: number; shirt: number; pants: number; pantsColor: number }
export type Part = keyof Look;
type Tone = number[];

export const choices: Record<Part, number> = {
  skin: wardrobe.skins.length, hair: wardrobe.hair.length, hairColor: wardrobe.hairColors.length, shirt: wardrobe.shirts, pants: wardrobe.pants.length, pantsColor: wardrobe.pantsColors.length,
};
export const parts = Object.keys(choices) as Part[];
/** The blue, green and purple skins sit at the end of the list. Visitors can choose them, but chance never does. */
export const randomLook = () => Object.fromEntries(parts.map((p) => [p, Math.floor(Math.random() * (p === 'skin' ? wardrobe.naturalSkins : choices[p]))])) as unknown as Look;

const hex = (h: string): Tone => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const colour = (list: (string | number)[][], i: number) => ({ name: String(list[i]![0]), hex: String(list[i]![1]) });
export const hairColor = (i: number) => colour(wardrobe.hairColors, i);
export const pantsColor = (i: number) => colour(wardrobe.pantsColors, i);
export const pantsName = (i: number) => wardrobe.pants[i]!;
export const skinTone = (i: number) => `rgb(${wardrobe.skins[i]![2]!.join()})`;

const W = 16, H = 32;
/** A sheet laid out like farmer.png: standing plus four frames of a run, for down, right, up and left. */
export function dress(look: Look, sheet: CanvasImageSource, hat = false): HTMLCanvasElement {
  const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] as const; };
  const [out, to] = canvas(W * 5, H * 4), [scrap, s] = canvas(W, H);

  /** One piece on the scrap canvas, recoloured pixel by pixel, then laid over the frame. */
  const lay = (x: number, y: number, w: number, h: number, dx: number, dy: number, fx: number, fy: number, paint?: (rgb: Tone) => Tone) => {
    s.clearRect(0, 0, W, H); s.drawImage(sheet, x, y, w, h, dx, dy, w, h);
    if (paint) {
      const image = s.getImageData(0, 0, W, H), d = image.data;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const c = paint([d[i]!, d[i + 1]!, d[i + 2]!]); d[i] = c[0]!; d[i + 1] = c[1]!; d[i + 2] = c[2]!; }
      s.putImageData(image, 0, 0);
    }
    to.drawImage(scrap, fx, fy);
  };
  const tint = (c: Tone) => (rgb: Tone) => rgb.map((v, i) => Math.floor((v * c[i]!) / 255));
  const { base } = wardrobe, shirtX = wardrobe.shirtAt + look.shirt * 8, swaps = new Map<string, Tone>();
  base.skin.forEach((c, i) => swaps.set(c.join(), wardrobe.skins[look.skin]![i]!)); base.shoe.forEach((c, i) => swaps.set(c.join(), wardrobe.shoes[i]!)); swaps.set(base.eyes.join(), wardrobe.eyes);
  s.drawImage(sheet, shirtX, 0, 8, 8, 0, 0, 8, 8); base.sleeve.forEach((c, i) => swaps.set(c.join(), [...s.getImageData(0, 4 - i, 1, 1).data].slice(0, 3))); // sleeves take the shirt's edge colours
  const body = (rgb: Tone) => swaps.get(rgb.join()) ?? rgb, hair = wardrobe.hair[look.hair]!, hairTint = tint(hex(hairColor(look.hairColor).hex)), pantsTint = tint(hex(pantsColor(look.pantsColor).hex));

  (['down', 'right', 'up'] as const).forEach((way, row) => wardrobe.walk[way].forEach((frame, col) => {
    const x = col * W, y = row * H, bob = wardrobe.bob[frame]!, top = bob - hair.up;
    lay(frame * W, 0, W, H, 0, 0, x, y, body);
    lay(frame * W, 64 + look.pants * H, W, H, 0, 0, x, y, pantsTint);
    lay(shirtX, row * 8, 8, 8, 4, 14 + bob, x, y);
    lay(hair.at * W, wardrobe.hairRow * H + row * H + Math.max(0, -top), W, H - Math.abs(top), 0, Math.max(0, top), x, y, hairTint);
    if (hat) lay(wardrobe.hatAt, row * 20, 20, 20, -2, bob - 3, x, y); // it sits over the hair and moves with the head, as in the game
    lay(frame * W, H, W, H, 0, 0, x, y, body);
  }));
  for (let col = 0; col < 5; col++) { to.save(); to.translate((col + 1) * W, 3 * H); to.scale(-1, 1); to.drawImage(out, col * W, H, W, H, 0, 0, W, H); to.restore(); } // left is right, flipped
  return out;
}
