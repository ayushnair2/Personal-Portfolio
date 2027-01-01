"""The five rooms: original, small, and put together from the game's indoor trim, walls, floors and furniture.
Furniture is cut out piece by piece (tools/art/rooms.config.json). x and y are the left and the bottom, in tiles, as in village.py."""
import json, os, random
from PIL import Image
from game import load, sprite, tile

HERE = os.path.dirname(__file__)
R = json.load(open(os.path.join(HERE, 'rooms.config.json')))
TRIM = 'i0 i1 i2 i3 i32 i41 i43 i36 i64 i68 i73 i74 i75 i105 i106 i107 i137 i139 i79 i80 i81 i111 i112 i113 i143 i145 i160 i161 i162 i163 i165 i166 i167 i96 i130 i2120 i2121 i2152 i2153 i10'

def cut(spec):
    im, solid = sprite({'from': 'ij', **spec, 'without': TRIM + ' ' + spec.get('without', '')} if 'map' in spec else spec)
    if 'crop' in spec: l, t, r, b = spec['crop']; im.paste((0, 0, 0, 0), (0, 0, im.width, t)); im.paste((0, 0, 0, 0), (0, b, im.width, im.height))
    return im, solid

FLAMES = (276, 1985, 12, 11) # the first flame in the game's Cursors sheet. The rest follow to the right.
def frames(move):
    """The pictures of something that moves, one for each frame."""
    if 'flames' in move: x, y, w, h = FLAMES; return [load('LooseSprites/Cursors').crop((x + w * i, y, x + w * i + w, y + h)) for i in range(move['flames'])]
    return [sprite({'tiles': [row]})[0] for row in move['tiles']]

def shell(room):
    """The empty room: floor, three rows of wall, the trim and the way out at the bottom."""
    w, h, door = room['size'][0], room['size'][1], room['door']; low = h - 3; end = w - 2; rnd = random.Random(w * h)
    wall, dark = R['walls'][room['wall']], room['wall'] in R['darkWainscot']
    im = Image.new('RGBA', (w * 16, h * 16)); solid = set()
    def lay(k, x, y): im.alpha_composite(tile(k), (x * 16, y * 16))
    def floor(x, y):
        if y == 4: return 'i198' if x == 1 else ('i200', 'i199')[x % 2]
        if rnd.random() < 0.1: return rnd.choice(('i2118', 'i2119') if y % 2 else ('i2085', 'i2083'))
        return (('i263', 'i264') if y % 2 else ('i231', 'i232'))[(x + 1) % 2]
    for y in range(4, low + 1):
        for x in range(1, w - 1): lay(floor(x, y), x, y)
    for x0, y0, x1, y1, keys in room.get('floors', []):
        ks = keys.split()
        for y in range(y0, y1):
            for x in range(x0, x1): lay(ks[(x * 7 + y * 3) % len(ks)], x, y)
    for x0, y, x1 in room.get('shade', []):
        for x in range(x0, x1): lay('i540', x, y)
    for y in (low + 1, low + 2): lay('i231' if y % 2 else 'i263', door, y)
    side = lambda x: 0 if x == 1 else 2 if x == end else 1
    for x in range(1, w - 1):
        for j in (0, 1): lay(wall[j][side(x)], x, 1 + j)
        lay(wall[1][1], x, 3); lay((('i79', 'i80', 'i81') if dark else ('i73', 'i74', 'i75'))[side(x)], x, 2); lay((('i111', 'i112', 'i113') if dark else ('i105', 'i106', 'i107'))[side(x)], x, 3)
        lay(('i1', 'i2', 'i3')[side(x)], x, 0)
    lay('i143' if dark else 'i137', 1, 4); lay('i145' if dark else 'i139', end, 4); lay('i32', 0, 1); lay('i41', 1, 1); lay('i43', end, 1); lay('i36', w - 1, 1)
    for y in range(2, low): lay('i64', 0, y); lay('i68', w - 1, y)
    for x in range(w):
        if x == door: continue
        lay('i160' if x == 0 else 'i161' if x == 1 else 'i162' if x == door - 1 else 'i163' if x == door + 1 else 'i166' if x == end else 'i167' if x == w - 1 else 'i165', x, low)
    lay('i64', door - 1, low + 1); lay('i68', door + 1, low + 1); lay('i96', door - 1, low + 2); lay('i165', door, low + 2); lay('i130', door + 1, low + 2)
    for y in range(h):
        for x in range(w):
            if y < 4 or x in (0, w - 1) or (y > low and x != door) or (x, y) in ((1, 4), (end, 4), (1, low), (end, low)): solid.add((x, y))
    return im, solid

def look(name, box, foot):
    """Something to look at, from just below it. What hangs on a wall is seen from the floor."""
    x, y, w, h = box; return dict(at=[x + w // 2, max(foot + 7, 72)], look=name, box=box)

def build(cell, runs, stands):
    """For each room: one sheet (the empty room on top, its furniture below) and where everything goes."""
    out = {}
    for name, room in R['rooms'].items():
        w, h = room['size']; base, cells = shell(room); night = base.copy(); pics, solids = {}, {}
        for n in {t[0] for t in room['things'] + room.get('flats', [])}:
            pics[n], solids[n] = stands[n] if n in stands else cut(R['pieces'][n])
        for n, x, _ in room.get('flats', []):
            if n == 'window':
                for j, k in enumerate(R['sun']): base.alpha_composite(tile(k), (x * 16, (4 + j) * 16))
        where = {}
        for n, x, y in room.get('flats', []):
            where[n] = [round(x * 16), round(y * 16) - pics[n].height, pics[n].width, pics[n].height], round(y * 16)
            for im, key in ((base, n), (night, n + '-night' if n + '-night' in R['pieces'] else n)):
                p = cut(R['pieces'][key])[0]; im.alpha_composite(p, (round(x * 16), round(y * 16) - p.height))
        gw, gh = w * 16 // cell, h * 16 // cell; solid = bytearray(gw * gh)
        def block(x, y, bw, bh):
            for b in range(max(0, int(y // cell)), min(gh, -int(-(y + bh) // cell))):
                for a in range(max(0, int(x // cell)), min(gw, -int(-(x + bw) // cell))): solid[b * gw + a] = 1
        for cx, cy in cells: block(cx * 16, cy * 16, 16, 16)
        block(0, (h - 3) * 16 + 10, room['door'] * 16, 48); block((room['door'] + 1) * 16, (h - 3) * 16 + 10, w * 16, 48); block(0, h * 16 - 8, w * 16, 8)
        things = []
        for n, x, y in room['things']:
            p = pics[n]; left, top = round(x * 16), round(y * 16) - p.height; things.append([n, left, top]); a, b, c, d = p.getbbox(); where[n] = [left + a, top + b, c - a, min(d, 48) - b], round(y * 16)
            for a, b, c, d in solids[n]: block(left + a, top + b, c, d)
        boxes = {'day': [0, 0, base.width, base.height], 'night': [base.width, 0, base.width, base.height]}; x, y, tall = 0, base.height, 0; width = base.width * 2
        for n, p in sorted(((n, pics[n]) for n in {t[0] for t in room['things']}), key=lambda q: (-q[1].height, q[0])):
            if x + p.width > width: x, y, tall = 0, y + tall, 0
            boxes[n] = [x, y, p.width, p.height]; x += p.width; tall = max(tall, p.height)
        strips, moves = [], []; y, x, tall = y + tall, 0, 0
        for n, left, top in things:
            for move in R['pieces'].get(n, {}).get('moves', []):
                for i, p in enumerate(shown := frames(move)):
                    if p not in [q for q, *_ in strips]: strips.append((p, x, y)); x += p.width; tall = max(tall, p.height)
                at = [next([b, c] for q, b, c in strips if q == p) for p in shown]
                moves.append(dict(x=left + move['at'][0], y=top + move['at'][1], base=top + pics[n].height, w=shown[0].width, h=shown[0].height, ms=move['ms'], late=move.get('late', 0), frames=at))
        im = Image.new('RGBA', (width, y + tall)); im.paste(base, (0, 0)); im.paste(night, (base.width, 0))
        for n, (bx, by, _, _) in boxes.items():
            if n in pics: im.paste(pics[n], (bx, by))
        for p, bx, by in strips: im.paste(p, (bx, by))
        out[name] = (im, dict(w=w * 16, h=h * 16, cell=cell, gw=gw, gh=gh, solid=runs(solid), boxes=boxes, things=things, moves=moves,
                              exit=[room['door'] * 16 + 8, (h - 3) * 16 + 34], start=[room['door'] * 16 + 8, (h - 3) * 16 + 6],
                              spots=[dict(at=[round(s['at'][0] * 16), round(s['at'][1] * 16)], part=s['part']) if 'part' in s else look(s['look'], *where[s['look']]) for s in room['spots']]))
    return out

def preview(name, im, data):
    """The room as it looks in the browser, for checking."""
    view = im.crop((0, 0, data['w'], data['h']))
    for n, x, y in sorted(data['things'], key=lambda t: t[2] + data['boxes'][t[0]][3]):
        a, b, w, h = data['boxes'][n]; p = im.crop((a, b, a + w, b + h)); view.alpha_composite(p.crop((0, max(0, -y), w, h)), (x, max(0, y)))
    return view
