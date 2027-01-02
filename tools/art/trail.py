"""The running trail north of the village: an original 66 by 50 tile map with the lake of the game's forest in the middle and one loop around it, in and out of the trees."""
import math, random
from game import game_map, tile
from terrain import Terrain, is_wet, noise, sandy

W, H = 66, 50
rnd = random.Random(19)
field = Terrain(W, H, rnd); land, corners = field.land, field.corners
things, flats, trees = [], [], []
def put(name, x, y): things.append(dict(name=name, x=round(x * 16), y=round(y * 16)))

# ---- the loop, in tiles. It starts and ends at the bunting, runs clockwise, and a short path leads down to the village ----
LOOP = [(34, 44.4), (24, 43.2), (16, 45), (8, 42.6), (6.4, 36), (10.6, 31), (6.2, 25), (7.4, 17), (12.6, 12.6), (13.4, 6.6), (22, 5.2), (29, 8), (38, 5.4), (47, 7.6), (56, 5.2), (60, 11), (55.4, 17.4), (59.6, 24), (56.6, 31), (60, 38), (53, 43.6), (44, 42.8), (34, 44.4)]
FLAGS = [(8, 42.6), (6.2, 25), (13.4, 6.6), (38, 5.4), (60, 11), (56.6, 31)] # where the checkpoints are, in the order they are passed
START = (34, 44.4)
EXIT = (30.5, 48)

# ---- the lake of the game's forest, with its pier ----
LX, LY, X0, Y0, X1, Y1 = 17, 14, 21, 17, 53, 42
forest = game_map('Forest').layers
PIER = {f'o{n}' for n in (1637, 1638, 1639, 1662, 1663, 1664, 1687, 1688, 1689)}
def watery(k):
    if not k or k in PIER: return False
    if is_wet(k): return True
    px = tile(k).get_flattened_data(); return sum(p[2] > p[0] + 20 and p[2] > p[1] for p in px) > 60
LOG = 'o0' # holds its place. Nothing is drawn for it
lake = {}
for y in range(Y0, Y1):
    for x in range(X0, X1):
        back, edge, over = (forest[n][y][x] for n in ('Back', 'Buildings', 'Buildings2'))
        if watery(back) or back in PIER or (edge and edge[0] == 'o'): lake[(x - X0 + LX, y - Y0 + LY)] = (back, edge, over)
for y in range(Y0 + 1, Y1 - 1): # the log that floats in it is part of the lake too
    for x in range(X0 + 1, X1 - 1):
        at = (x - X0 + LX, y - Y0 + LY)
        if at not in lake and all((at[0] + a, at[1] + b) in lake for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): lake[at] = (forest['Back'][y][x], forest['Buildings'][y][x] or LOG, None)
# the trail comes first, then open dirt round the whole shore
field.path(LOOP, 0.95); field.path([EXIT, (30.5, 50)], 1.0); field.path([(30.5, 44), EXIT], 0.8); field.blob(34, 44.2, 4.6, 1.5, wob=0.5)
field.path([(29.9, 8.4), (30.8, 15)], 0.8); field.path([(12, 30), (17, 29)], 0.7); field.path([(52, 32), (57, 31)], 0.7); field.path([(38, 42), (38, 44)], 0.9)
for x, y in lake: field.fill(x, y, x + 1, y + 1, 'S')
for x, y, rx, ry in ((21, 11, 2, 1), (47, 12.4, 2.4, 1.1), (14, 20, 1.4, 1.2), (56, 47, 2, 1), (19, 41, 1.7, 1)): field.blob(x, y, rx, ry, wob=0.7)

# ---- trees and undergrowth keep clear of the trail and the shore ----
WIDE = {'cherry': 6, 'elm': 4, 'oak': 3, 'maple': 3, 'pine': 3}
def legs():
    for (ax, ay), (bx, by) in zip(LOOP + [EXIT], LOOP[1:] + [(30.5, 44)]): yield ax, ay, bx, by
    yield 30.5, 48, 30.5, 50; yield 29.9, 8.4, 30.8, 15; yield 12, 30, 17, 29; yield 52, 32, 57, 31
LEGS = list(legs())
def off(x, y):
    """How far this is from the middle of the nearest path."""
    best = 99
    for ax, ay, bx, by in LEGS:
        t = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 or 1))); best = min(best, math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)))
    return best
def ashore(x, y): return min((math.hypot(x - a - 0.5, y - b - 0.5) for a, b in lake), default=99)
BENCHES = ((21.4, 11.9), (44.6, 12.9))
def clear(x, y, half):
    """A crown hides neither the trail, nor the water, nor a bench behind it."""
    return all(off(x, y - n) > 1.1 + half / 2 for n in (2, 3.5, 5)) and not any(abs(x - a - 0.5) < half + 0.6 and -7 < b - y < 0.5 for a, b in lake) and all(not (a - half - 0.5 < x < a + 4.3 + half and -7 < b - y < 1.5) for a, b in BENCHES)
spot = lambda x, y: all(math.hypot((x - a), (y - b) * 1.15) > 3.3 for _, a, b in trees)
last = [None, None]
def grow(x, y):
    kind = rnd.choice([k for k in ('pine', 'pine', 'oak', 'oak', 'maple', 'maple', 'elm', 'cherry') if k not in last and (WIDE[k] < 6 or clear(x, y, 3))]); last.pop(0); last.append(kind); trees.append((kind, x, y)); put(kind, x - WIDE[kind] / 2, y)
for y in [i * 2.9 for i in range(0, 19)]: # the edge of the wood, all the way round
    for x in (0.6, W - 0.6):
        if spot(x, y + 0.6): grow(x + rnd.random() * 0.8 - 0.4, y + 0.6 + rnd.random() * 0.6)
for x in range(3, W, 4):
    for y in (1.6, H + 0.5):
        if off(x, y) > 2.6 and spot(x, y) and not (y > 9 and 24 < x < 42): grow(x + rnd.random(), y + rnd.random() * 0.6)
for _ in range(900):
    x, y = 1 + rnd.random() * (W - 2), 2 + rnd.random() * (H - 2)
    if off(x, y) > 1.9 and ashore(x, y) > 2.2 and spot(x, y) and clear(x, y, 1.6) and noise(x / 7, y / 7, 5) > 0.3: grow(x, y)
LOW = (('bush', 3, 1.6), ('shrub', 2, 1.3), ('berrybush', 2, 1.3), ('stump', 1, 1.1), ('mushroom', 1, 0.9), ('hay', 0, 0))
low = []
for _ in range(700):
    kind, wide, room = rnd.choice(LOW[:5]); x, y = 1 + rnd.random() * (W - 3), 3 + rnd.random() * (H - 4)
    if all(not (a - 1.5 < x < a + 5 and -1 < y - b < 2.5) for a, b in BENCHES) and off(x, y - 0.4) > room + 0.9 and ashore(x, y) > 1.8 and all(math.hypot(x - a, y - b) > 2.1 for _, a, b in trees) and all(math.hypot(x - a, y - b) > 3.6 for a, b in low): low.append((x, y)); put(kind, x - wide / 2, y)
    if len(low) > 62: break

# ---- what people put here: the bunting at the start, two flags at each checkpoint, torches, and benches by the water ----
put('race', 34 - 1.5, 43.3)
for x, y in FLAGS: put('torch', x - 2.4, y + 0.3)
for x, y in ((29, 42.9), (39.2, 42.5), (28.2, 9.8), (33, 9.8)): put('torch', x, y)
for x, y in BENCHES: put('bench', x, y)

for kind, x, y in trees: field.shade(x, y - 0.4, WIDE[kind] / 2 + 1.6, 2.2)
for y in range(H + 1):
    for x in range(W + 1):
        wave = 3.4 * (noise(x / 3.1, y / 3.1, 31) - 0.5)
        if land[y][x] == 'L' and (x <= 2 + wave or x >= W - 2 + wave or y <= 2 + wave or y >= H - 1 + wave): land[y][x] = 'D'
field.part(); field.tidy('D', 'L', 14); field.tidy('L', 'D', 10); field.settle()
loose = random.Random(5); ground = field.ground(loose); field.spots(ground, loose)
layers = [ground]
def layer(): layers.append([[None] * W for _ in range(H)]); return layers[-1]
decals, edges, over = layer(), layer(), layer()
solid_cells, water_cells, wet_cells = set(), set(), set()
for (x, y), (back, edge, top) in lake.items():
    wet = watery(back)
    if wet or back in PIER or edge == LOG: ground[y][x] = back
    if edge and edge != LOG: edges[y][x] = edge
    if top and top[0] == 'o': over[y][x] = top
    if wet and not sandy(back): wet_cells.add((x, y))
    if wet or edge: solid_cells.add((x, y))
    if wet and not edge: water_cells.add((x, y))
for y in range(3, H - 2):
    for x in range(2, W - 2):
        if corners(x, y) in ('LLLL', 'DDDD') and not edges[y][x] and not any(decals[b][a] for b in (y - 1, y) for a in range(x - 2, min(W, x + 3))) and rnd.random() < 0.07: decals[y][x] = rnd.choice(['o257', 'o307', 'o307', 'o232'])
extra = random.Random(23)
def bare(x, y): return not any(a - 1 < x < a + 4.5 and -1.5 < y - b < 1.5 for a, b in BENCHES) and 2 < y < H - 2 and 2 < x < W - 3 and corners(x, y) in ('LLLL', 'DDDD') and not any(l[y][x] for l in layers[1:])
OPEN = [(x, y) for y in range(H) for x in range(W) if bare(x, y)]
for x, y in OPEN:
    if noise(x / 2.6, y / 2.6, 47) > 0.68:
        for i in range(2): put(f'tuft{extra.choice((0, 1, 1, 2))}', x + i * 0.5 + extra.random() * 0.2 - 0.1, y + 0.55 + i * 0.35 + extra.random() * 0.15)
PERCHES = []
for x, y in extra.sample(OPEN, len(OPEN)):
    if noise(x / 2.6, y / 2.6, 47) < 0.6 and all(math.hypot(x - a / 16, y - b / 16) > 6 for a, b in PERCHES): PERCHES.append((x * 16 + 8, y * 16 + 10))

LABELS = {'home': 'Village', 'run': 'Start'}
LABEL_AT = {'home': [round(EXIT[0] * 16), round(EXIT[1] * 16) - 46], 'run': [544, 648]}
