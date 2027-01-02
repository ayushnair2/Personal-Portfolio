"""The five rooms and the mine: original, small, and put together from the game's indoor trim, walls, floors and furniture.
Furniture is cut out piece by piece (tools/art/rooms.config.json). x and y are the left and the bottom, in tiles, as in village.py."""
import json, math, os, random
from PIL import Image
import ui
from game import game_map, item, load, sprite, tile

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

# ---- the mine: the walls and the floor of a chamber in the game's mine, made wider, with the jungle and the boarded door taken out ----
WIDE = 20 # tiles
def cave(seed=4):
    m = game_map('Mine').layers; rnd = random.Random(seed); X, Y = 62, 2
    jungle = lambda k: k and k[0] == 'm' and int(k[1:]) < 64 and int(k[1:]) % 16 >= 9
    def column(x):
        """Which column of the chamber stands at x, and how far into the added part it is."""
        return (X + x, None) if x < 3 else (X + x - (WIDE - 12), None) if x >= WIDE - 3 else (None, x - 3)
    im = Image.new('RGBA', (WIDE * 16, 17 * 16), (0, 0, 0, 255)); rim = Image.new('RGBA', im.size); solid = set()
    KEY = {}
    def lay(on, k, x, y):
        KEY[x, y, on is rim] = k
        if k and not jungle(k) and k not in ('m77', 'm79'): on.alpha_composite(tile(k), (x * 16, y * 16))
    low = {12: '213 214 215 221 213 214 216 . 220 214 215 221 213 214 215 206'.split()} # the edge of the floor at the bottom, with the way out in it
    for y in range(17):
        for x in range(WIDE):
            at, mid = column(x); row = Y + y
            if 7 <= row < 17: # floor: packed earth, with the wall's shadow on its first row
                inside = 1 <= x < WIDE - 1 if row < 13 else 2 <= x < WIDE - 2 if row < 16 else x == 9
                if inside: lay(im, 'm234' if row == 7 else 'm' + rnd.choice(('138',) * 9 + ('139', '153', '154', '155', '140', '169')), x, y)
            if mid is not None and 3 <= row <= 6: lay(im, f'm{73 + mid % 4 + 16 * (row - 3)}', x, y); solid.add((x, y))
            if at is None: continue
            for name in ('Buildings', 'Front'):
                k = m[name][row][at]
                if not k or row in (2, 3) and at > 70 or k in ('m173', 'm32', 'm16', 'm51', 'm7', 'm23', 'm39', 'm55'): continue
                if row < 14: lay(im, k, x, y)
                if name == 'Buildings': solid.add((x, y))
    put = lambda k, x, y: lay(rim, 'm' + str(k), x, y)
    put(213, 1, 12); put(197, 2, 12); put(205, WIDE - 3, 12); put(206, WIDE - 2, 12)
    for i, k in enumerate(low[12]):
        if k != '.': put(k, 2 + i, 13)
    put(232, 8, 14); put(236, 10, 14); put(213, 8, 15); put(214, 9, 15); put(221, 10, 15)
    for x in range(WIDE):
        solid.add((x, 14)) if x != 9 else None; solid.add((x, 15)); solid.add((x, 16))
        if x < 2 or x > WIDE - 3: solid.add((x, 13)); solid.add((x, 12)) if x in (0, 1, WIDE - 2, WIDE - 1) else None
        for y in range(5): solid.add((x, y))
    for y in range(17): solid.add((0, y)); solid.add((WIDE - 1, y))
    earth = im.crop((9 * 16, 9 * 16, 10 * 16, 10 * 16)) # where the stones at the side leave a gap, the floor goes on up to them
    for x, y, on in ((1, 11, im), (WIDE - 2, 11, im), (8, 14, rim), (10, 14, rim)):
        bit = tile(KEY[x, y, on is rim]); left = x < WIDE // 2
        for b in range(16):
            row = range(15, -1, -1) if left else range(16)
            for a in row:
                if bit.getpixel((a, b))[3] > 200: break
                im.putpixel((x * 16 + a, y * 16 + b), earth.getpixel((a, b)))
    return im, rim.crop((0, 12 * 16, rim.width, 16 * 16)), solid

# what stands along the back wall: the middle in art pixels, the ore, its glow, and the lanterns over it. One lantern is low risk, three is high
SEAMS = {'low': ('Low', 72, 12, (40, 190, 70), (4,)), 'medium': ('Medium', 144, 10, (240, 150, 30), (8, 9)), 'high': ('High', 232, 4, (240, 50, 40), (13, 14, 15))}
def mine(cell, runs, stand):
    """One chamber. Its walls are lit by the lanterns alone, so it looks the same by day and by night."""
    base, rim, cells = cave(); w, h = base.width, 256; base = base.crop((0, 0, w, h)); gw, gh = w // cell, h // cell; solid = bytearray(gw * gh); pics, things, spots = {'rim': rim}, [['rim', 0, h - rim.height]], []
    def block(x, y, bw, bh):
        for b in range(max(0, int(y // cell)), min(gh, -int(-(y + bh) // cell))):
            for a in range(max(0, int(x // cell)), min(gw, -int(-(x + bw) // cell))): solid[b * gw + a] = 1
    for x, y in cells: block(x * 16, y * 16, 16, 16)
    block(0, 212, 144, 44); block(160, 212, w, 44); lamps, seams = [], []
    for name, (text, mid, ore, glow, lanterns) in SEAMS.items():
        heap = Image.new('RGBA', (44, 30)); rock = item(ore)
        for x, y in ((14, 0), (0, 12), (28, 12), (14, 14)): heap.alpha_composite(rock, (x, y))
        pics[name] = heap; things.append([name, mid - 22, 78]); block(mid - 20, 80, 40, 26); seams.append((mid, 94, glow))
        for x in lanterns: base.alpha_composite(tile('m97'), (x * 16, 48)); lamps.append((x * 16 + 8, 58))
        spots.append(dict(at=[mid, 117], look=name, box=[mid - 40, 20, 80, 90]))
    for i, (x, y) in enumerate(((258, 138), (272, 146), (36, 186), (244, 190))): pics['stone'] = item(668); things.append(['stone', x, y]); block(x + 1, y + 8, 14, 7)
    px = base.load()
    for y in range(h):
        for x in range(w):
            lit = min(0.95, sum(max(0, 1 - math.hypot(x - a, (y - b) * 0.8) / 92) ** 1.6 * 0.6 for a, b in lamps) + 0.55 * max(0, 1 - math.hypot(x - 152, y - 232) / 110)); c = [v * (0.92 + k * lit) for v, k in zip(px[x, y], (1.15, 0.95, 0.6))]
            for a, b, glow in seams: near = max(0, 1 - math.hypot(x - a, (y - b) * 1.5) / 46) ** 1.5 * 0.34; c = [v + g * near for v, g in zip(c, glow)]
            px[x, y] = (*[min(255, int(v)) for v in c], 255)
    for text, mid, *_ in SEAMS.values(): name = ui.label(text); base.alpha_composite(name, (mid - name.width // 2, 22))
    pics['stand-minewatch'], boxes_ = stand; left, top = 52, 180 - stand[0].height; things.append(['stand-minewatch', left, top])
    for a, b, c, d in boxes_: block(left + a, top + b, c, d)
    spots.append(dict(at=[left + stand[0].width // 2, 192], part='minewatch'))
    boxes, x, y, tall = {'day': [0, 0, w, h], 'night': [0, 0, w, h]}, 0, h, 0
    for n, p in sorted(pics.items(), key=lambda q: -q[1].height):
        if x + p.width > w: x, y, tall = 0, y + tall, 0
        boxes[n] = [x, y, p.width, p.height]; x += p.width; tall = max(tall, p.height)
    im = Image.new('RGBA', (w, y + tall)); im.paste(base, (0, 0))
    for n, p in pics.items(): im.paste(p, tuple(boxes[n][:2]))
    return im, dict(w=w, h=h, cell=cell, gw=gw, gh=gh, solid=runs(solid), boxes=boxes, things=things, moves=[], exit=[152, 230], start=[152, 206], spots=spots)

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
    out['mine'] = mine(cell, runs, stands['stand-minewatch'])
    return out

def preview(name, im, data):
    """The room as it looks in the browser, for checking."""
    view = im.crop((0, 0, data['w'], data['h']))
    for n, x, y in sorted(data['things'], key=lambda t: t[2] + data['boxes'][t[0]][3]):
        a, b, w, h = data['boxes'][n]; p = im.crop((a, b, a + w, b + h)); view.alpha_composite(p.crop((0, max(0, -y), w, h)), (x, max(0, y)))
    return view
