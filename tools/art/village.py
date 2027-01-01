"""The village itself: an original 60 by 47 tile map, put together with the game's own edge tiles."""
import math, random
from game import CONFIG, game_map, tile

def sandy(key):
    """Does this water tile show any bank?"""
    return any(p[0] > 150 and p[0] > p[2] + 70 for p in tile(key).get_flattened_data())

W, H = 60, 47
rnd = random.Random(7)

def noise(x, y, seed):
    def v(i, j):
        n = math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return n - math.floor(n)
    i, j = math.floor(x), math.floor(y); fx, fy = x - i, y - j; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    return (v(i, j) * (1 - fx) + v(i + 1, j) * fx) * (1 - fy) + (v(i, j + 1) * (1 - fx) + v(i + 1, j + 1) * fx) * fy

# ---- terrain, one letter per tile corner ----
land = [['L'] * (W + 1) for _ in range(H + 1)]
def fill(x0, y0, x1, y1, t):
    for y in range(max(0, y0), min(H, y1) + 1):
        for x in range(max(0, x0), min(W, x1) + 1): land[y][x] = t
def path(points, r=1.0):
    """A dirt path through the points, a little uneven like the game's."""
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        n = int(max(abs(bx - ax), abs(by - ay)) * 4) + 1
        for i in range(n + 1):
            x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n; rr = r + 0.75 * (noise(x / 2.3, y / 2.3, 3) - 0.35)
            for cy in range(int(y - 4), int(y + 5)):
                for cx in range(int(x - 4), int(x + 5)):
                    if 0 <= cx <= W and 0 <= cy <= H and math.hypot(cx - x, cy - y) <= rr + 0.35: land[cy][cx] = 'S'
def blob(cx, cy, rx, ry, t='S', wob=0.5):
    for y in range(H + 1):
        for x in range(W + 1):
            if math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x / 2.5, y / 2.5, 11) - 0.5) * wob < 1: land[y][x] = t

# ---- what stands where. x and y are the left and the bottom, in tiles ----
things, flats = [], []
def put(name, x, y, **more): things.append(dict(name=name, x=round(x * 16), y=round(y * 16), **more))
def flat(name, x, y): flats.append([name, round(x * 16), round(y * 16)])
put('store', 25, 15); put('museum', 5, 16); put('smith', 41, 17); put('cabin', 4.5, 30); put('post', 45, 39)
put('mailbox', 44, 39.9)
STANDS = {'trade': (20.8, 18), 'gridiron': (21.4, 22.2), 'teachly': (33.6, 19), 'minewatch': (36.2, 22.8)}
for key, (x, y) in STANDS.items(): put('stand', x, y, items=key)
# each lamp at the edge of the cobbles stands on its own stone foot: the kerb steps out one tile for it
FEET = ((18, 22, 19), (41, 22, 41), (16, 17, 17), (41, 14, 41), (18, 31, 0), (42, 25, 0))
for x, y in ((27.5, 25.9), (32.5, 25.9), *((a, b) for a, b, _ in FEET)): put('lamp', x, y)
put('bench', 43.3, 23.5); put('bench', 20, 25.2); put('benchleft', 19, 26.3); put('benchright', 24, 26.3); put('pots', 21.8, 14.6); put('well', 13.4, 24.4); put('coop', 12.4, 35.4)
put('bench', 11.6, 18.4); put('scarecrow', 12.2, 38.6)
flat('shade-cabin', 4.5, 30); flat('shade-well', 13.4, 24.4); flat('shade-coop', 12.4, 35.4)

# plank fences round the gardens, as in the game's town
put('yard', 50.6, 19.6); put('yardleft', 50.6, 23.6); put('yardright', 56.6, 23.6); put('planksshort', 10.4, 20); put('planksshort', 54, 41.8); put('planks', 41, 10.4)

# bins and flower pots by the doors
put('bin', 51.2, 40); put('pot', 46.4, 40); put('pot', 5.1, 31); put('bin', 9.8, 30.4); put('bin', 35.2, 15.2); put('pot', 27.6, 15.9); put('pot', 9.2, 17.2)

# raised flower beds
put('flowerbed', 52, 23.4); put('flowerbed', 42.6, 21.4)

# the woods are a little untidy: cut stumps and mushrooms between the trees
for x, y in ((3.4, 19), (56.4, 14.6), (19.4, 43.6), (56, 34.6), (12.6, 13.2), (38.6, 45.2), (54.8, 44.6), (10.4, 2.6), (30.6, 2.8), (52.4, 2.7)): put('stump', x, y)
for x, y in ((4.5, 19.5), (18.4, 44), (55, 35), (2.6, 33), (13.8, 13.4), (39.8, 45.4), (47.6, 2.9), (24.2, 2.9)): put('mushroom', x, y)

put('race', 35.5, 28.2)

DOORS = {'market': (31, 15.7), 'workshop': (46.5, 17.7), 'post': (48.5, 39.8), 'cabin': (7.1, 30.9), 'library': (7.5, 16.8)}

# crops in a ploughed field, and a fenced meadow for the cows below it
FIELD = (3, 34, 9, 4)
fx, fy, fw, fh = FIELD
CROPS = [(0, 4), (1, 5), (0, 5), (2, 5)]
PEN = (4, 40)
put('fence', 3, 40.6); put('fenceside', 3, 43.6); put('fenceside', 13, 43.6); put('hay', 5, 42.2); put('hay', 4.2, 42.8)

# trees: the middle of the trunk and the ground line. Neighbours are never the same kind.
WIDE = {'cherry': 6, 'elm': 4, 'oak': 3, 'maple': 3, 'pine': 3}
trees, last = [], [None, None]
def tree(kind, cx, y): trees.append((kind, cx, y)); put(kind, cx - WIDE[kind] / 2, y)
def wood():
    kind = rnd.choice([k for k in ('cherry', 'elm', 'oak', 'oak', 'maple', 'maple', 'pine') if k not in last]); last.pop(0); last.append(kind); return kind
STAIRS = 37
for row, y in enumerate((1.1, 2.4)):
    x = 0.4 + row * 2
    while x < W + 1:
        if not STAIRS - 2 < x < STAIRS + 6:
            if rnd.random() < 0.7 - row * 0.25: tree(wood(), x, y + rnd.random() * 0.3)
            else: put(rnd.choice(['bush', 'shrub', 'berrybush']), x - 1.5, y - 0.2 + rnd.random() * 0.4)
        x += 3.4 + rnd.random() * 1.8
for side in (0, 1):
    y = 11.5
    while y < H - 2:
        d = -0.4 + rnd.random() * 2.4; x = d if side == 0 else W - d
        tree(wood(), x, y)
        if rnd.random() < 0.75: q = rnd.choice(['bush', 'shrub', 'berrybush']); put(q, (0.6 if side == 0 else W - 3.2) + rnd.random() * 0.8, y + 1.7 + rnd.random() * 0.5)
        y += 3.6 + rnd.random() * 1.3
for row, y in enumerate((H - 2.2, H + 0.6)):
    x = 1.2 + row * 2.4
    while x < W + 1:
        if not row and (x < 17 or 24 < x < 40 or 42 < x < 55): x += 3; continue # keep the meadow, the shore and the yard open
        if row and x < 16: # low trees in front of the meadow
            n = int(x) % 3; tree(('oak', 'pine', 'maple')[n], x + (0.5, -0.4, 0)[n], y + (0.2, 1.1, 0.7)[n]); put(('shrub', 'berrybush', 'bush')[n], x + 1.6, y + (0.9, 0.3, 1.1)[n]); x += (5.2, 4.1, 4.8)[n]; continue
        if row or rnd.random() < 0.62: tree(wood(), x, y + rnd.random() * 1.1)
        else: put(rnd.choice(['bush', 'shrub', 'berrybush']), x - 1, y + rnd.random())
        x += 4.1 + rnd.random() * 1.7
for kind, x, y in (('cherry', 17.4, 13.6), ('elm', 22, 12.4), ('maple', 41.8, 32.8), ('oak', 21.4, 34.6), ('cherry', 40.6, 38.4), ('cherry', 55.6, 30.6), ('pine', 2.8, 21.6), ('maple', 17.6, 24.4),
                   ('maple', 54.2, 11.2), ('elm', 21.4, 42.2)): tree(kind, x, y)
for kind, x, y in (('berrybush', 14.2, 15.2), ('shrub', 15.6, 13.7), ('bush', 23, 12.8), ('shrub', 55, 33), ('bush', 1.2, 15), ('shrub', 11.2, 22.6), ('berrybush', 18.6, 40.6), ('bush', 50.6, 10.6), ('shrub', 47.4, 9.9)): put(kind, x, y)

# cobbles: the plaza, the street below it and the way up to the stairs
fill(20, 15, 40, 24, 'C'); fill(18, 15, 20, 18, 'C'); fill(29, 24, 32, 26, 'C'); fill(18, 26, 43, 29, 'C'); fill(20, 25, 24, 26, 'C')
for x in (20, 39): fill(x, 23, x + 1, 24, 'L') # its edge steps in and out, and the street has a nook for a bench, as in the game
fill(STAIRS, 6, STAIRS + 3, 15, 'C')
for x, y, edge in FEET: # a foot beside the cobbles (edge is its column of corners), or above and below the street
    if edge: fill(edge, y - 1, edge, y, 'C')
    else: fill(x, 30 if y > 30 else 25, x + 1, 30 if y > 30 else 25, 'C')
# dirt: narrow trails to every door, the yards and the pond's banks
path([(16, 27.4), (12, 27.6), (8.6, 26), (8, 21.5), (7.6, 17.4)], 0.75); path([(10.6, 27.4), (10.8, 31), (8, 31.2)], 0.75); blob(7.4, 31.2, 3.4, 1.2, wob=0.4)
path([(45, 27.4), (49, 27.2), (49.4, 23), (47.4, 18.6)], 0.75)
fill(17, 27, 17, 28, 'S'); fill(44, 27, 44, 28, 'S'); fill(17, 26, 17, 26, 'L'); fill(17, 29, 17, 29, 'L'); fill(44, 26, 44, 26, 'L'); fill(44, 29, 44, 29, 'L')
blob(32, 36.4, 8.9, 6.2, wob=0.35); fill(20, 30, 44, 30, 'L'); fill(26, 31, 39, 31, 'S'); fill(29, 30, 34, 30, 'S')
fill(44, 33, 45, 41, 'S'); path([(48.6, 28), (46.6, 30.6), (44.8, 33)], 0.75)
blob(49, 41, 5.4, 1.5, wob=0.6)
# bare patches in the grass, as on the lawns of the game's town
for x, y, rx, ry in ((53, 29.4, 2.2, 1.2), (20.4, 31.8, 2, 1.1), (13.2, 16.6, 1.6, 1), (43.4, 12.8, 1.7, 1), (19.6, 38.2, 1.8, 1.4), (15.4, 11.4, 1.8, 1), (54.4, 36.4, 1.5, 1.4), (43.6, 36, 1, 1)): blob(x, y, rx, ry, wob=0.7)
# the pond is the one on the game's farm. The ground under all of its banks is dirt, so grass never ends in a straight cut beside it.
PX, PY = 25, 31
pond = {name: [row[33:47] for row in game_map('Farm').layers[name][49:59]] for name in ('Back', 'Buildings')}
def is_wet(k): return bool(k) and ((k[0] == 'o' and 1227 <= int(k[1:]) <= 1305) or (k[0] == 'p' and int(k[1:]) >= 820))
for j in range(10):
    for i in range(14):
        if is_wet(pond['Back'][j][i]) or pond['Buildings'][j][i]: fill(PX + i, PY + j, PX + i + 1, PY + j + 1, 'S')

# darker grass gathers under the woods, the trees and the walls
def shade(cx, cy, rx, ry):
    for y in range(H + 1):
        for x in range(W + 1):
            if land[y][x] == 'L' and math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x / 2.2, y / 2.2, 21) - 0.5) * 0.5 < 1: land[y][x] = 'D'
for kind, x, y in trees: shade(x, y - 0.4, WIDE[kind] / 2 + 1.6, 2.3)
for x, y, rx, ry in ((9.5, 14, 6.6, 4.6), (49, 15, 9.5, 4.6), (49.5, 34, 6.5, 5), (7, 28.5, 4, 2.6), (15, 34, 4.4, 3), (7.6, 38, 7, 3), (15, 23.6, 3.4, 2.2), (16.6, 17.6, 3, 1.8), (53, 24, 3, 2)): shade(x, y, rx, ry)
for y in range(H + 1):
    for x in range(W + 1):
        wave = 4.4 * (noise(x / 3.1, y / 3.1, 31) - 0.5) # the edge of the woods is never a straight line
        if land[y][x] == 'L' and (4 < y <= 9 or x <= 2 + wave / 2 or x >= W - 2 + wave / 2 or y >= H - 3 + wave or y <= wave - 0.4): land[y][x] = 'D'
        if land[y][x] == 'D' and (2 <= y <= 4 or (y < 5 and STAIRS - 3 < x < STAIRS + 7)): land[y][x] = 'L' # light grass along the cliff's rim
for y in range(1, H):
    for x in range(1, W):
        if land[y][x] == 'D' and any(land[b][a] in 'SC' for b in (y - 1, y, y + 1) for a in (x - 1, x, x + 1)): land[y][x] = 'L'
def tidy(kind, other, least): # small lone patches go
    seen = set()
    for y in range(H + 1):
        for x in range(W + 1):
            if land[y][x] != kind or (x, y) in seen: continue
            patch, todo = [], [(x, y)]; seen.add((x, y))
            while todo:
                a, b = todo.pop(); patch.append((a, b))
                for q in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                    if 0 <= q[0] <= W and 0 <= q[1] <= H and q not in seen and land[q[1]][q[0]] == kind: seen.add(q); todo.append(q)
            if len(patch) < least:
                for a, b in patch: land[b][a] = other
tidy('D', 'L', 14); tidy('L', 'D', 10)

TILES = CONFIG['ground']
def corners(x, y): return land[y][x] + land[y][x + 1] + land[y + 1][x] + land[y + 1][x + 1]
for _ in range(60): # round off any corner the game has no tile for
    bad = [(x, y) for y in range(H) for x in range(W) if corners(x, y) not in TILES]
    if not bad: break
    for x, y in bad:
        q = corners(x, y)
        if q in TILES: continue
        kinds = set(q)
        if {'S', 'C'} <= kinds: # soil may only meet the kerb head on
            for a, b in ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)):
                if land[b][a] == 'S': land[b][a] = 'L'
        elif 'D' in kinds and kinds & {'S', 'C'}:
            for a, b in ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)):
                if land[b][a] == 'D': land[b][a] = 'L'
        else: # two corners touching only at a point
            odd = next(t for t in q if t != 'L')
            a, b = rnd.choice([(x + i, y + j) for i in (0, 1) for j in (0, 1) if land[y + j][x + i] == 'L']); land[b][a] = odd
assert not bad, bad

def pick(spec):
    names, odds = zip(*((s.split('*') + ['1'])[:2] for s in spec.split())); return rnd.choices(names, [int(o) for o in odds])[0]
ground = [[pick(TILES[corners(x, y)]) for x in range(W)] for y in range(H)]
# the cobbles come in pairs, so lay them the way the game does
for y in range(H):
    for x in range(W):
        if corners(x, y) == 'CCCC' and rnd.random() < 0.86: ground[y][x] = ('t736', 't737', 't768', 't769')[(y % 2) * 2 + x % 2]
# longer stretches of path edge use the game's three-tile waves
for y in range(H):
    x = 0
    while x < W - 2:
        q = [corners(x + i, y) for i in range(3)]
        if q == ['LLSS'] * 3 and rnd.random() < 0.6:
            ground[y][x:x + 3] = ['o179', 'o180', 'o205']; x += 3
        elif q == ['SSLL'] * 3 and rnd.random() < 0.6:
            ground[y][x:x + 3] = ['o229', 'o230', 'o204']; x += 3
        elif q == ['DDLL'] * 3 and rnd.random() < 0.75:
            ground[y][x:x + 3] = ['o276', 'o277', 'o278']; x += 3
        elif q == ['LLDD'] * 3 and rnd.random() < 0.6:
            ground[y][x:x + 3] = ['o301', 'o302', 'o303']; x += 3
        else: x += 1

# pebbles, sprigs and hoof marks on open dirt, as on the game's own trails
loose = random.Random(3)
for y in range(H):
    for x in range(W):
        if corners(x, y) == 'SSSS' and loose.random() < 0.16: ground[y][x] = loose.choice(['o560', 'o560', 'o488', 'o231', 'o585', 'o598', 'o599', 'o610', 'o623'])

# a row of flat stones along the trails beside the street, and deep dark spots, two or three together, in the long grass
for y, x0, x1 in ((27, 8, 17), (27, 44, 50)):
    for x in range(x0, x1):
        if corners(x, y) == 'SSSS' and loose.random() < 0.85: ground[y][x] = loose.choice(['o598', 'o599', 'o623'])
for y in range(8, H - 1):
    for x in range(1, W - 3):
        n = 2 + loose.randrange(2)
        if loose.random() < 0.05 and all(corners(x + i, y) == 'DDDD' for i in range(n)) and not any('o329' in ground[b][max(0, x - 2):x + n + 2] for b in (y - 1, y)): ground[y][x:x + n] = ['o329'] * n

layers = [ground]
def layer(): layers.append([[None] * W for _ in range(H)]); return layers[-1]
steps, shadows, shadows2, decals, edges, over = layer(), layer(), layer(), layer(), layer(), layer()
solid_cells, water_cells, wet_cells = set(), set(), set()
town = game_map('Town').layers

# the round red mosaic in the middle of the plaza
for j in range(6):
    for i in range(6): decals[18 + j][27 + i] = f't{858 + j * 32 + i}'

# ---- the ground each building stands on in the game: wall shadows, doorsteps and paving ----
def lot(x0, y0, x1, y1, dx, dy, back=()):
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not (0 <= x + dx < W and 0 <= y + dy < H): continue
            for name, to in (('Back2', shadows), ('Back3', shadows2)):
                k = town[name][y][x]
                if k and k[0] == 's': to[y + dy][x + dx] = k
            k = town['Back'][y][x]
            if k in back: steps[y + dy][x + dx] = decals[y + dy][x + dx] = 'x' + k[1:] if k in ('o972', 'o973', 'o974') else k # x: doorstep stones without the grass round them
lot(37, 52, 48, 58, -13, -42, ('t993', 't994'))
lot(89, 78, 104, 84, -48, -65, ('o812', 'o838'))
lot(98, 86, 108, 91, -94, -74, ('o972', 'o973', 'o974', 't874'))
lot(6, 75, 15, 87, 38, -47, ('o660',))
for x in (90, 91): edges[17][x - 48] = town['Buildings'][82][x] # the smith's shovel and plank
solid_cells |= {(42, 17), (43, 17)}

# ---- cliff along the north, made of the game's rim, face and foot. It steps between two levels and has one flight of stairs ----
CLIFF = 3
HIGH = (('o468', 'o467'), ('o493', 'o492'), ('o518', 'o517'), ('o543', 'o542'))
DOWN = (('o464', 'o440'), ('o489', 'o465'), ('o514', 'o490'), ('o539', 'o515'), (None, 'o540'))
UP = (('o342', 'o368'), ('o367', 'o393'), ('o392', 'o418'), ('o417', 'o443'), ('o442', None))
TUFTS = ((0, 1, 'o446'), (1, 0, 'o447'), (2, 1, 'o448'))
def face(x, low):
    for j in range(4): edges[CLIFF + low + j][x] = HIGH[j][x % 2]
    if rnd.random() < 0.3:
        j, odd, k = rnd.choice(TUFTS)
        if x % 2 == odd: edges[CLIFF + low + j][x] = k
    ground[CLIFF + low + 4][x] = 'o405'; ground[CLIFF + low + 3][x] = 'o355'
STEPS = {8: DOWN, 18: UP, 48: DOWN, 56: UP} # where the level changes
x, low = 0, 0
while x < W:
    if x == STAIRS - 1: # the rim turns up beside the stairs
        edges[0][x + 1], edges[0][x + 4] = 'o394', 'o391'
        for j, k in enumerate(('o419', 'o444', 'o469', 'o494', 'o519', 'o544')): edges[CLIFF - 2 + j][x + 1] = k
        for j in range(4): edges[CLIFF + j][x] = HIGH[j][x % 2]
        for j, k in enumerate(('o416', 'o441', 'o445', 'o491', 'o516', 'o541')): edges[CLIFF - 2 + j][x + 4] = k
        x += 5; continue
    if x in STEPS:
        step = STEPS[x]
        for j in range(5):
            for i in (0, 1): edges[CLIFF + j][x + i] = step[j][i]
        for i in (0, 1): ground[CLIFF + 4][x + i] = 'o355'; ground[CLIFF + 5][x + i] = 'o405'
        low = int(step is DOWN); x += 2; continue
    face(x, low); x += 1
for i in range(4):
    x = STAIRS + i; ground[0][x] = ground[1][x] = ('o225', 'o227', 'o227', 'o228')[i]
    ground[2][x] = 'p790'; ground[3][x] = 't932'; ground[4][x] = ('t964', 't963')[i % 2]; ground[5][x] = ('t999', 't998')[i % 2]
for y in range(H):
    for x in range(W):
        k = edges[y][x]
        if k and y < 9: solid_cells.add((x, y))
solid_cells -= {(STAIRS, y) for y in range(9)} | {(STAIRS + 3, y) for y in range(9)}

# ---- pond: water and banks as laid out on the game's farm ----
for j in range(10):
    for i in range(14):
        b, e = pond['Back'][j][i], pond['Buildings'][j][i]; wet = is_wet(b)
        if wet: ground[PY + j][PX + i] = b
        if e == 'o1293' and j < 4: edges[PY + j + 1][PX + i] = e; e = 'o209' # two lily pads, moved off the bank and onto the water
        if e: edges[PY + j][PX + i] = e
        if wet and not sandy(b): wet_cells.add((PX + i, PY + j))
        if wet or e: solid_cells.add((PX + i, PY + j))
        if wet and not e: water_cells.add((PX + i, PY + j))

# the doorsteps lie under the wall shadows; they were only marked above to keep the flowers off
for y in range(H):
    for x in range(W):
        if steps[y][x]: decals[y][x] = None
HIDDEN = {(42, 21), (46, 10), (47, 10), (16, 16)} # half behind a bench or a chimney
# a flower here and there on open grass, never side by side
for y in range(8, H - 2):
    for x in range(2, W - 2):
        if corners(x, y) in ('LLLL', 'DDDD') and (x, y) not in HIDDEN and not edges[y][x] and not decals[y][x] and not steps[y][x] and not any(decals[b][a] for b in (y - 1, y) for a in range(x - 2, min(W, x + 3))) and rnd.random() < 0.06:
            decals[y][x] = rnd.choice(['o257', 'o307', 'o307', 'o232'])
SPAWN = (30.5, 19.4)

# name scrolls over each place, and the area that answers a click, in art pixels
LABELS = {'market': 'Market', 'workshop': 'Workshop', 'post': 'Post office', 'cabin': 'Cabin', 'library': 'Library', 'race': 'Race board'}
LABEL_AT = {'market': [480, 84], 'workshop': [729, 142], 'post': [784, 462], 'cabin': [112, 388], 'library': [152, 130], 'race': [592, 408]}
HITS = {'market': [400, 80, 160, 160], 'workshop': [688, 144, 80, 128], 'post': [720, 460, 128, 164], 'cabin': [72, 384, 80, 96], 'library': [80, 130, 144, 126]}

# where each small thing is, in tiles. fish: where to stand, and where the bobber lands
SPOTS = {'race': (39, 28.8), 'cat': (54.6, 37.6), 'letter': (35.8, 11.4), 'fish': (31.4, 41.7), 'bobber': (31.4, 38.6)}

# where smoke leaves a chimney, in tiles, and in which seasons a fire is lit
CHIMNEYS = [(47.2, 9.9, ['spring', 'summer', 'fall', 'winter']), (8.35, 24.4, ['spring', 'fall', 'winter']), (47.6, 28.8, ['fall', 'winter']), (32.2, 6.2, ['winter']), (6.45, 9.3, ['winter'])]

# tufts of tall grass in loose clumps, and open spots where a bird may land
extra = random.Random(11)
TREES = {(round(x), round(y) - 1) for _, x, y in trees}
def bare(x, y): return 8 < y < H - 3 and 2 < x < W - 3 and corners(x, y) in ('LLLL', 'DDDD') and not any(layer_[y][x] for layer_ in layers[1:]) and not (fx - 1 <= x <= fx + fw and fy - 2 <= y <= fy + fh + 3)
def stands_here(x, y): return any(t['x'] - 4 < x * 16 + 8 < t['x'] + 100 and t['y'] - 60 < y * 16 < t['y'] + 6 for t in things if t['name'] in ('store', 'museum', 'smith', 'cabin', 'post', 'well', 'coop')) or any(abs(t['x'] / 16 - x) < 2 and -1 < t['y'] / 16 - y < 2 for t in things if t['name'] in ('bench', 'pots', 'lamp', 'mailbox', 'scarecrow', 'hay', 'race'))
OPEN = [(x, y) for y in range(H) for x in range(W) if bare(x, y) and not stands_here(x, y)]
for x, y in OPEN:
    if noise(x / 2.6, y / 2.6, 47) > 0.7:
        for i in range(2): put(f'tuft{extra.choice((0, 1, 1, 2))}', x + i * 0.5 + extra.random() * 0.2 - 0.1, y + 0.55 + i * 0.35 + extra.random() * 0.15)
PERCHES = []
for x, y in extra.sample(OPEN, len(OPEN)):
    if noise(x / 2.6, y / 2.6, 47) < 0.6 and all(math.hypot(x - a / 16, y - b / 16) > 4.5 for a, b in PERCHES): PERCHES.append((x * 16 + 8, y * 16 + 10))
