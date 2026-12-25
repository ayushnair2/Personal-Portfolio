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
    walk = C['walk']; ways = ('down', 'right', 'up', 'left')
    im = Image.new('RGBA', (16 * 5, 32 * 4))
    for r, way in enumerate(ways):
        frames = [{'down': 0, 'right': 6, 'up': 12, 'left': 6}[way]] + walk[way]
        for c, n in enumerate(frames):
            f = frame(n, 'right' if way == 'left' else way)
            im.paste(f.transpose(Image.FLIP_LEFT_RIGHT) if way == 'left' else f, (c * 16, r * 32))
    im.save(os.path.join(out, 'farmer.png'), optimize=True)
    face = im.crop((0, 0, 16, 16)); face.resize((64, 64), Image.NEAREST).save(os.path.join(out, 'icon.png'), optimize=True)
    return dict(w=16, h=32, rows={w: i for i, w in enumerate(ways)}, frames=4, ms=C['frameMs'], speed=C['speed'])
