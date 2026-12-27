"""Puts the farmer together the way the game does: body, trousers, shirt, hair, arms. Colours are swapped like the game's."""
import os
from PIL import Image
from game import CONFIG, sheet

C = CONFIG['farmer']
# how far head and shoulders move in each body frame, down in art pixels (from the game's own table)
BOB = [1, 2, 2, 0, 5, 6, 1, 2, 2, 1, 0, 2, 0, 1, 1, 0, 2, 2, 3, 3, 2, 2, 1, 1]
SKIN = [(107, 0, 58), (224, 107, 101), (249, 174, 137)]
SLEEVE = [(74, 12, 6), (112, 23, 24), (142, 31, 12)]
SHOE = [(61, 17, 35), (91, 31, 36), (119, 41, 26), (173, 71, 27)]
EYE = (104, 43, 15)

def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def swap(im, table):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in table: px[x, y] = (*table[(r, g, b)], a)
    return im
def tint(im, colour):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a: px[x, y] = (r * colour[0] // 255, g * colour[1] // 255, b * colour[2] // 255, a)
    return im

def frame(n, way):
    base = sheet('Characters/Farmer/farmer_base'); fx, fy = n % 6 * 16, n // 6 * 32; side = {'down': 0, 'right': 1, 'up': 2}[way]; bob = BOB[n]
    skins, shoes, shirts = sheet('Characters/Farmer/skinColors'), sheet('Characters/Farmer/shoeColors'), sheet('Characters/Farmer/shirts')
    sx, sy = C['shirt'] % 16 * 8, C['shirt'] // 16 * 32
    table = {k: skins.getpixel((i, C['skin']))[:3] for i, k in enumerate(SKIN)}
    table |= {k: shoes.getpixel((i, C['shoes']))[:3] for i, k in enumerate(SHOE)}
    table |= {k: shirts.getpixel((sx, sy + 4 - i))[:3] for i, k in enumerate(SLEEVE)}
    table[EYE] = rgb(C['eyeColor'])
    out = Image.new('RGBA', (16, 32))
    out.alpha_composite(swap(base.crop((fx, fy, fx + 16, fy + 32)), table))
    px, py = C['pants'] % 10 * 192, C['pants'] // 10 * 688
    out.alpha_composite(tint(sheet('Characters/Farmer/pants').crop((px + fx, py + fy, px + fx + 16, py + fy + 32)), rgb(C['pantsColor'])))
    row = {'down': 0, 'right': 1, 'up': 3}[way] * 8
    out.alpha_composite(shirts.crop((sx, sy + row, sx + 8, sy + row + 8)), (4, 14 + bob))
    hx, hy = C['hair'] % 8 * 16, C['hair'] // 8 * 96 + side * 32
    hair = tint(sheet('Characters/Farmer/hairstyles').crop((hx, hy, hx + 16, hy + 32)), rgb(C['hairColor']))
    top = bob - (1 if C['hair'] >= 16 else 0)
    out.alpha_composite(hair.crop((0, max(0, -top), 16, 32 - max(0, top))), (0, max(0, top)))
    out.alpha_composite(swap(base.crop((fx + 96, fy, fx + 112, fy + 32)), table))
    return out

def build(out):
    ways = ('down', 'right', 'up', 'left'); im = Image.new('RGBA', (16 * 5, 32 * 4)); side = lambda way: 'right' if way == 'left' else way
    for r, way in enumerate(ways):
        for c, n in enumerate(C['frames'][side(way)]):
            f = frame(n, side(way)); im.paste(f.transpose(Image.FLIP_LEFT_RIGHT) if way == 'left' else f, (c * 16, r * 32))
    im.save(os.path.join(out, 'farmer.png'), optimize=True)
    return dict(w=16, h=32, rows={w: i for i, w in enumerate(ways)}, speed=C['speed'], run={w: C['steps'][side(w)] for w in ways})


FRAMES = [n for way in ('down', 'right', 'up') for n in C['frames'][way]]
def wardrobe(out):
    """Every piece a visitor can choose, uncoloured. src/village/dress.ts puts them together like frame() does."""
    w = CONFIG['wardrobe']; base, pants, hair, shirts = (sheet('Characters/Farmer/' + n) for n in ('farmer_base', 'pants', 'hairstyles', 'shirts'))
    skins, shoes = sheet('Characters/Farmer/skinColors'), sheet('Characters/Farmer/shoeColors'); rows = 2 + len(w['pants'])
    im = Image.new('RGBA', (16 * max(len(w['hair']), len(FRAMES) + len(w['shirt']) // 2) + 20, 32 * (rows + 3))); hats, hat = sheet('Characters/Farmer/hats'), w['hat']
    for j, row in enumerate((0, 1, 3)): x, y = hat % 12 * 20, hat // 12 * 80 + row * 20; im.paste(hats.crop((x, y, x + 20, y + 20)), (im.width - 20, j * 20)) # facing down, right and up
    for i, n in enumerate(FRAMES):
        x, y = n % 6 * 16, n // 6 * 32; im.paste(base.crop((x, y, x + 16, y + 32)), (i * 16, 0)); im.paste(base.crop((x + 96, y, x + 112, y + 32)), (i * 16, 32))
        for j, (p, _) in enumerate(w['pants']): im.paste(pants.crop((p % 10 * 192 + x, p // 10 * 688 + y, p % 10 * 192 + x + 16, p // 10 * 688 + y + 32)), (i * 16, 64 + j * 32))
    for i, n in enumerate(w['hair']): im.paste(hair.crop((n % 8 * 16, n // 8 * 96, n % 8 * 16 + 16, n // 8 * 96 + 96)), (i * 16, rows * 32))
    for i, n in enumerate(w['shirt']):
        x, y = n % 16 * 8, n // 16 * 32
        for j, row in enumerate((0, 1, 3)): im.paste(shirts.crop((x, y + row * 8, x + 8, y + row * 8 + 8)), (len(FRAMES) * 16 + i * 8, j * 8))
    im.save(os.path.join(out, 'wardrobe.png'), optimize=True)
    tones = lambda im, n, y: [list(im.getpixel((i, y))[:3]) for i in range(n)]
    return dict(hair=[dict(at=i, up=int(n >= 16)) for i, n in enumerate(w['hair'])], shirts=len(w['shirt']), pants=[name for _, name in w['pants']], skins=[tones(skins, 3, n) for n in w['skin']], naturalSkins=w['naturalSkins'], hairColors=w['hairColors'], pantsColors=w['pantsColors'],
                shoes=tones(shoes, 4, C['shoes']), eyes=list(rgb(C['eyeColor'])), bob=[BOB[n] for n in FRAMES], hairRow=rows, shirtAt=len(FRAMES) * 16, hatAt=im.width - 20,
                base=dict(skin=[list(c) for c in SKIN], sleeve=[list(c) for c in SLEEVE], shoe=[list(c) for c in SHOE], eyes=list(EYE)),
                walk={way: [FRAMES.index(n) for n in C['frames'][way]] for way in ('down', 'right', 'up')},
                me=dict(skin=w['skin'].index(C['skin']), hair=w['hair'].index(C['hair']), shirt=w['shirt'].index(C['shirt']), pants=[p for p, _ in w['pants']].index(C['pants'])))
