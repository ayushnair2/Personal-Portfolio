"""Packs only the art the mockup uses into public/art/. The site build never needs this; run it after changing the art: python3 tools/art/build.py"""
import json, os, sys
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from game import CONFIG, ROOT, item, sheet, sprite, tile
import farmer, game, rooms, trail, ui, village as v

OUT = os.path.join(ROOT, 'public', 'art'); CELL = 4
os.makedirs(OUT, exist_ok=True)
def save(im, name): im.save(os.path.join(OUT, name), optimize=True)

# ---- ground tiles that are really used ----
def ids(m): return {k: i + 1 for i, k in enumerate(sorted({k for layer in m.layers for row in layer for k in row if k}))}
at, out_at = ids(v), ids(trail) # the trail has a sheet of its own, fetched with its map
COLS = 16
def tiles(at):
    im = Image.new('RGBA', (COLS * 16, -(-len(at) // COLS) * 16))
    for k, i in at.items(): im.paste(tile(k), ((i - 1) % COLS * 16, (i - 1) // COLS * 16))
    return im

# ---- sprites. Everything that changes with the seasons is made in seasonal(), and has the same size in all of them. ----
NAMES = sorted({t['name'] for t in v.things + trail.things if not t['name'].startswith('tuft')})
def soil_tile(soil, up, down, left, right):
    col = {(0, 1): 1, (1, 1): 2, (1, 0): 3, (0, 0): 0}[(left, right)]; row = {(0, 1): 0, (1, 1): 1, (1, 0): 2, (0, 0): 3}[(up, down)]
    return soil.crop((col * 16, row * 16, col * 16 + 16, row * 16 + 16))
def seasonal():
    pics, solids = {}, {}
    for name in NAMES: pics[name], solids[name] = sprite(CONFIG['sprites'][name])
    for key, ids in CONFIG['standItems'].items():
        if key == 'comment': continue
        im = pics['stand'].copy()
        for i, n in enumerate(ids): im.alpha_composite(item(n), (2 + i % 3 * 14, 7 + i // 3 * 15))
        pics['stand-' + key] = im; solids['stand-' + key] = solids['stand']
    pics.pop('stand')
    crops = sheet(CONFIG['crops']['sheet'])
    for i, n in enumerate(CONFIG['crops']['cells'][game.now[0]]): pics[f'crop{i}'] = Image.new('RGBA', (16, 32)) if n is None else crops.crop((n % 16 * 16, n // 16 * 32, n % 16 * 16 + 16, n // 16 * 32 + 32)); solids[f'crop{i}'] = []
    soil = sheet('TerrainFeatures/hoeDirtSnow' if game.now[0] == 'winter' else 'TerrainFeatures/hoeDirt'); field = Image.new('RGBA', (v.fw * 16, v.fh * 16))
    for y in range(v.fh):
        for x in range(v.fw): field.paste(soil_tile(soil, int(y > 0), int(y < v.fh - 1), int(x > 0), int(x < v.fw - 1)), (x * 16, y * 16))
    pics['field'] = field; pics['bed'] = soil.crop((0, 0, 16, 16))
    # small moving things
    life, now = CONFIG['life'], game.now[0]; cursors = sheet('LooseSprites/Cursors'); critters = sheet('TileSheets/critters')
    bird = Image.new('RGBA', (9 * 32, 32)); n = life['bird'][now]
    for i in range(9): bird.paste(critters.crop(((n + i) % 10 * 32, (n + i) // 10 * 32, (n + i) % 10 * 32 + 32, (n + i) // 10 * 32 + 32)), (i * 32, 0))
    row = life['butterfly'].get(now); pics['bird'] = bird; pics['butterfly'] = critters.crop((128, row, 320, row + 16)) if row else Image.new('RGBA', (192, 16))
    drift = Image.new('RGBA', (11 * 16, 16)); x, y, _, _ = life['flakes']
    if now in life['drift']: drift = cursors.crop((352, life['drift'][now], 352 + 11 * 16, life['drift'][now] + 16))
    else:
        for i in range(11): drift.paste(cursors.crop((x + i % 5 * 4, y, x + i % 5 * 4 + 4, y + 4)), (i * 16 + 6, 6))
    pics['drift'] = drift; x, y, w, h = life['smoke']; smoke = cursors.crop((x, y, x + w, y + h)); pics['smoke'] = Image.merge('RGBA', [c.point(lambda q: q // 2 + 40) for c in smoke.split()[:3]] + [smoke.getchannel('A')])
    y = life['grass'][now]; tufts = sheet('TerrainFeatures/grass')
    for i in range(3): pics[f'tuft{i}'] = tufts.crop((i * 15, y, i * 15 + 15, y + 20)); solids[f'tuft{i}'] = []
    return pics, solids
pics, solids = seasonal()
for t in v.things:
    if t.get('items'): t['name'] = 'stand-' + t['items']
for key in v.STANDS: save(pics['stand-' + key], f'stand-{key}.png')
shade = CONFIG['sprites']['shade']; ends = sheet(shade['sheet']).crop((shade['rect'][0], shade['rect'][1], shade['rect'][0] + 48, shade['rect'][1] + 16))
for name, n in shade['wide'].items(): # one tile at each end and the middle repeated
    im = Image.new('RGBA', (n * 16, 16))
    for i in range(n): c = 0 if i == 0 else 32 if i == n - 1 else 16; im.paste(ends.crop((c, 0, c + 16, 16)), (i * 16, 0))
    pics['shade-' + name] = im
animals = {}
for name, a in CONFIG['animals'].items():
    if name == 'comment': continue
    w, h = a['size']; rows = list(a['rows'].items()); sh = sheet(a['sheet']); im = Image.new('RGBA', (w * a['frames'], h * len(rows)))
    for j, (_, r) in enumerate(rows): im.paste(sh.crop((0, r * h, w * a['frames'], r * h + h)), (0, j * h))
    pics[name] = im; animals[name] = dict(w=w, h=h, frames=a['frames'], ms=a['frameMs'], rows={d: j for j, (d, _) in enumerate(rows)})
for y in range(v.fh):
    for x in range(v.fw):
        if (x, y) not in ((3, 1), (6, 2)): v.put(f'crop{y % 4}', v.fx + x, v.fy + y + 1)

# ---- people, and the small things ----
os.makedirs(os.path.join(OUT, 'people'), exist_ok=True)
for who, c in CONFIG['villagers'].items():
    if who == 'comment': continue
    sh, strip = sheet('Characters/' + who.capitalize()), Image.new('RGBA', (16 * c['cells'], 32))
    for i in range(c['cells']): n = i; strip.paste(sh.crop((n % 4 * 16, n // 4 * 32, n % 4 * 16 + 16, n // 4 * 32 + 32)), (i * 16, 0))
    n = c['portrait']; save(strip, f'people/{who}.png'); save(sheet('Portraits/' + who.capitalize()).crop((n % 2 * 64, n // 2 * 64, n % 2 * 64 + 64, n // 2 * 64 + 64)), f'people/{who}-face.png')
for name, c in CONFIG['extras'].items():
    if name != 'comment': pics[name] = item(c['object']) if 'object' in c else sprite(c)[0]
# ---- buildings with their lights on. The game lights a lamp or a shop front 51 pixels far and a window or a door 26. Spring's picture shows which pixels are glass, because snow is as pale as glass ----
lights, glass = [], {}
for name, c in CONFIG['lit'].items():
    if name == 'comment': continue
    im = pics[name]; at_ = [(t['x'], t['y'] - im.height) for t in v.things if t['name'] == name]; glass[name] = []
    if 'swap' in c: lights += [[x + 8, y + 9, 51] for x, y in at_]
    for kind in ('bright', 'dark'):
        for x0, y0, w, h in c.get(kind, []):
            for y in range(y0, y0 + h):
                for x in range(x0, x0 + w):
                    r, g, b, a = im.getpixel((x, y))
                    if a and ((b > 120 and b >= r) if kind == 'bright' else r + g + b < 130): glass[name].append((x, y, (255, 226, 128, 255) if y - y0 < h * 0.6 else (250, 200, 96, 255)))
            lights += [[x + x0 + w // 2, y + y0 + h // 2, 51 if max(w, h) > 26 else 26] for x, y in at_]
lights += [list(g) for g in v.GLOWS]
def light_up(pics):
    for name, spots in glass.items():
        im = pics[name].copy()
        if 'swap' in CONFIG['lit'][name]: im.paste(tile(CONFIG['lit'][name]['swap'][1]), (0, 0))
        for x, y, colour in spots: im.putpixel((x, y), colour)
        pics[name + '-lit'] = im
light_up(pics)
save(sheet('LooseSprites/daybg').resize((32, 48), Image.NEAREST), 'mirror.png') # the backdrop of the game's own character page, back to one pixel per art pixel
for k, n in {**v.LABELS, **trail.LABELS}.items(): pics['label-' + k] = ui.label(n)
boxes, x, y, h = {}, 0, 0, 0; WIDTH = 512
for name, im in sorted(pics.items(), key=lambda p: (-p[1].height, p[0])):
    if x + im.width > WIDTH: x, y, h = 0, y + h, 0
    boxes[name] = [x, y, im.width, im.height]; x += im.width; h = max(h, im.height)
def pack(pics):
    im = Image.new('RGBA', (WIDTH, y + h))
    for name, (bx, by, bw, bh) in boxes.items(): assert pics[name].size == (bw, bh), name; im.paste(pics[name], (bx, by))
    return im
wear = {}
for season in game.SEASONS:
    game.now[0] = season; mine = {**pics, **seasonal()[0]}; light_up(mine); wear[season] = mine
    save(tiles(at), f'tiles-{season}.png'); save(tiles(out_at), f'trail-{season}.png'); save(pack(mine), f'sprites-{season}.png')
game.now[0] = 'spring'

# ---- where you cannot walk, in cells of 4 art pixels ----
def footing(m, more):
    """Solid cells of an outdoor map, and where its sprites go. `more` are boxes of its own that nobody can enter."""
    gw, gh = m.W * 16 // CELL, m.H * 16 // CELL; solid, placed = bytearray(gw * gh), []
    def block(x, y, w, h):
        for b in range(max(0, int(y // CELL)), min(gh, -int(-(y + h) // CELL))):
            for a in range(max(0, int(x // CELL)), min(gw, -int(-(x + w) // CELL))): solid[b * gw + a] = 1
    for cx, cy in m.solid_cells: block(cx * 16, cy * 16, 16, 16)
    for box in more: block(*box)
    for t in m.things:
        w, hh = boxes[t['name']][2:]; top = t['y'] - hh
        for a, b, c, d in solids[t['name']]: block(t['x'] + a, top + b, c, d)
        placed.append([t['name'], t['x'], top])
    return gw, gh, solid, placed
GW, GH, solid, placed = footing(v, [(0, 0, v.W * 16, 40), (0, 0, 22, v.H * 16), (v.W * 16 - 22, 0, 22, v.H * 16), (0, v.H * 16 - 40, v.W * 16, 40), (v.fx * 16 + 3, v.fy * 16 + 3, v.fw * 16 - 6, v.fh * 16 - 6)])
tw, th = trail.W * 16, trail.H * 16; way = round(trail.EXIT[0] * 16)
trail_ground = footing(trail, [(0, 0, tw, 30), (0, 0, 20, th), (tw - 20, 0, 20, th), (0, th - 26, way - 24, 26), (way + 24, th - 26, tw, 26), (0, th - 6, tw, 6)])
def runs(data):
    out, last, n = [], 0, 0
    for b in data:
        if b == last: n += 1
        else: out.append(n); last, n = b, 1
    return out + [n]

# ---- what the village wears on holidays: one small picture each, fetched only in those weeks ----
def holiday(name, c):
    game.now[0] = c['season']; cut = {n: sprite(s) for n, s in c['pieces'].items()}; game.now[0] = 'spring'
    at_, x, y, tall = {}, 0, 0, 0
    for n, (im, _) in sorted(cut.items(), key=lambda p: (-p[1][0].height, p[0])):
        if x + im.width > 160: x, y, tall = 0, y + tall, 0
        at_[n] = [x, y, im.width, im.height]; x += im.width; tall = max(tall, im.height)
    out = Image.new('RGBA', (160, y + tall))
    for n, b in at_.items(): out.paste(cut[n][0], (b[0], b[1]))
    save(out, f'holiday-{name}.png'); stands_, solid_, glow = [], [], []
    for n, px, py in c['stands']:
        im, boxes_ = cut[n]; left, top = round(px * 16), round(py * 16) - im.height; stands_.append([n, left, top]); solid_ += [[left + a, top + b, w_, h_] for a, b, w_, h_ in boxes_ if w_]
        if n in c['glows']: glow.append([left + im.width // 2, top + im.height // 2, c['glows'][n]])
    hides = [next(i for i, t in enumerate(v.things) if t['name'] == n and abs(t['x'] - px * 16) < 3 and abs(t['y'] - py * 16) < 3) for n, px, py in c['hides']]
    return {'season': c['season'], 'from': c['from'], 'to': c['to'], 'boxes': at_, 'things': stands_, 'solid': solid_, 'lights': glow, 'hides': hides}
holidays = {n: holiday(n, c) for n, c in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'holidays.config.json'))).items() if n != 'about'}

stalls = [dict(key=k, x=(x + 1.5) * 16, y=(y + 0.7) * 16) for k, (x, y) in v.STANDS.items()]
data = dict(w=v.W * 16, h=v.H * 16, cols=v.W, rows=v.H, tileCols=COLS, layers=[[at[k] if k else 0 for row in l for k in row] for l in v.layers],
            boxes=boxes, things=placed, field=[v.fx * 16, v.fy * 16], flats=v.flats, cell=CELL, gw=GW, gh=GH, solid=runs(solid), water=[list(c) for c in sorted(v.water_cells)], wet=[list(c) for c in sorted(v.wet_cells)],
            doors={k: [round(d[0] * 16), round(d[1] * 16)] for k, d in {**v.DOORS, **v.WAYS_OUT}.items() if d}, stalls=stalls, garden=dict(at=[round(n * 16) for n in v.GARDEN], beds=[[x * 16 + 8, y * 16 + 16] for x, y in v.BEDS]), labels=v.LABEL_AT, hits=v.HITS, spawn=[round(n * 16) for n in v.SPAWN],
            animals=animals, chimneys=[[round(a * 16), round(b * 16), s] for a, b, s in v.CHIMNEYS], perches=[list(p) for p in v.PERCHES], spots={k: [round(a * 16), round(b * 16)] for k, (a, b) in v.SPOTS.items()}, lights=lights, farmer=farmer.build(OUT), scale=CONFIG['scale'], holidays=holidays)
# ---- the trail, fetched only when someone goes there. It uses the same pictures as the village ----
gw, gh, cells, stood = trail_ground; px = lambda p: [round(p[0] * 16), round(p[1] * 16)]
json.dump(dict(w=tw, h=th, cols=trail.W, rows=trail.H, tileCols=COLS, layers=[[out_at[k] if k else 0 for row in l for k in row] for l in trail.layers], boxes=boxes, things=stood, flats=trail.flats, cell=CELL, gw=gw, gh=gh, solid=runs(cells),
               water=[list(c) for c in sorted(trail.water_cells)], wet=[list(c) for c in sorted(trail.wet_cells)], labels=trail.LABEL_AT, spawn=px(trail.EXIT), start=px(trail.START), flags=[px(f) for f in trail.FLAGS], perches=[list(p) for p in trail.PERCHES],
               lights=[[t['x'] + 8, t['y'] - 24, 51] for t in trail.things if t['name'] == 'torch']), open(os.path.join(OUT, 'trail.json'), 'w'), separators=(',', ':'))
ui.build(OUT)
me = Image.open(os.path.join(OUT, 'farmer.png')); strip = Image.new('RGBA', (64, 32))
for i in range(4): strip.paste(me.crop((0, i * 32, 16, i * 32 + 32)), (i * 16, 0))
save(strip, 'people/ayush.png')
strip = Image.new('RGBA', (48, 16)) # a gold, an iron and a copper bar stand for the three medals
for i, n in enumerate(CONFIG['medals']): strip.paste(item(n), (i * 16, 0))
save(strip, 'medals.png')
# the visitor's garden: a row for each crop, from seed to ripe, then what is picked. The wet soil is at the right, for snow in the second row
rows = [(s, *c) for s in game.SEASONS for c in CONFIG['garden'][s]]; im = Image.new('RGBA', (112, 32 * len(rows))); cells = sheet('TileSheets/crops'); grown = {s: [] for s in game.SEASONS}
for i, (s, n, row, steps, got) in enumerate(rows):
    if isinstance(got, str): name, k = got.split('/'); k = int(k); fruit = sheet('TileSheets/' + name).crop((k % 8 * 16, k // 8 * 16, k % 8 * 16 + 16, k // 8 * 16 + 16))
    else: fruit = item(got)
    for j, c in enumerate(steps):
        if c < 0: im.paste(fruit, (j * 16, i * 32 + 14))
        else: x = row % 2 * 128 + c * 16; im.paste(cells.crop((x, row // 2 * 32, x + 16, row // 2 * 32 + 32)), (j * 16, i * 32))
    im.paste(fruit, (80, i * 32)); grown[s].append([n, i])
for i, n in enumerate(('hoeDirt', 'hoeDirtSnow')): im.paste(sheet('TerrainFeatures/' + n).crop((64, 0, 80, 16)), (96, i * 32))
save(im, 'garden.png'); json.dump(grown, open(os.path.join(ROOT, 'src', 'farm', 'crops.json'), 'w'), separators=(',', ':'))
plans = {}
for name, (im, plan) in rooms.build(CELL, runs, {'stand-' + k: (pics['stand-' + k], solids['stand-' + k]) for k in v.STANDS}).items(): save(im, f'room-{name}.png'); plans[name] = plan
json.dump(plans, open(os.path.join(OUT, 'rooms.json'), 'w'), separators=(',', ':'))
json.dump(farmer.wardrobe(OUT), open(os.path.join(ROOT, 'src', 'village', 'wardrobe.json'), 'w'), separators=(',', ':'))
json.dump(data, open(os.path.join(OUT, 'village.json'), 'w'), separators=(',', ':'))

water = sheet('LooseSprites/Cursors').crop((0, 2064, 640, 2256)).resize((160, 48), Image.NEAREST)
save(water, 'water.png')
# the fishing bar, and the fish with the game's own difficulty, hours, seasons and weather
cur = sheet('LooseSprites/Cursors'); reel = Image.new('RGBA', (60, 150))
for box, to in (((644, 1999, 682, 2149), (0, 0)), ((614, 1840, 634, 1860), (40, 0)), ((682, 2078, 691, 2087), (40, 22))): reel.paste(cur.crop(box), to)
save(reel, 'fishing.png'); strip = Image.new('RGBA', (16 * len(CONFIG['fish']), 16)); facts = json.load(open(os.path.join(ROOT, 'art-source', 'Data', 'Fish.json'))); facts = facts.get('content', facts); fishes = []
for i, n in enumerate(CONFIG['fish']):
    strip.paste(item(n), (i * 16, 0)); name, hard, motion, _, _, hours, seasons, weather = facts[str(n)].split('/')[:8]; low, high = hours.split()
    fishes.append(dict(id=name.lower().replace(' ', '-'), name=name, difficulty=int(hard), motion=motion, hours=[int(low) / 100, int(high) / 100], seasons=seasons.split(), weather=weather))
save(strip, 'fish.png'); json.dump(fishes, open(os.path.join(ROOT, 'src', 'farm', 'fish.json'), 'w'), separators=(',', ':'))
sky = Image.new('RGBA', (256, 32)); flakes = sheet('LooseSprites/Cursors').crop((368, 192, 624, 208)); haze = max(flakes.get_flattened_data(), key=list(flakes.get_flattened_data()).count); flakes.putdata([(0, 0, 0, 0) if q == haze else q for q in flakes.get_flattened_data()]); sky.paste(flakes, (0, 0)); # light snow: the flakes without the game's white haze
sky.paste(sheet('TileSheets/rain').crop((0, 16, 64, 32)), (0, 16)); save(sky, 'weather.png')
def paint(m, season, placed, solid):
    game.now[0] = season; pics = wear[season]; im = Image.new('RGBA', (m.W * 16, m.H * 16)); gw = m.W * 16 // CELL
    for l in m.layers:
        for y, row in enumerate(l):
            for x, k in enumerate(row):
                if k: im.alpha_composite(tile(k), (x * 16, y * 16))
    if m is v: im.alpha_composite(pics['field'], (v.fx * 16, v.fy * 16))
    for name, x, y in m.flats: im.alpha_composite(pics[name], (x, y))
    for name, x, top in sorted(placed, key=lambda p: p[2] + boxes[p[0]][3]):
        p = pics[name]; sx, sy = max(0, -x), max(0, -top)
        if sx < p.width and sy < p.height and x < im.width and top < im.height: im.alpha_composite(p.crop((sx, sy, p.width, p.height)), (max(0, x), max(0, top)))
    if '--solid' in sys.argv:
        o = Image.new('RGBA', im.size); d = ImageDraw.Draw(o)
        for i, b in enumerate(solid):
            if b: d.rectangle([i % gw * 4, i // gw * 4, i % gw * 4 + 3, i // gw * 4 + 3], fill=(255, 0, 0, 90))
        im.alpha_composite(o)
    return im
# pictures of the village for link previews and for Home without JavaScript. They cannot know the date, so each shows the same view in all four seasons, in slanted strips
worn = [paint(v, season, placed, solid) for season in game.SEASONS]
def year(box, slant=0.18):
    w, h = box[2] - box[0], box[3] - box[1]; out = worn[0].crop(box); edge = Image.new('RGBA', (2, 1), (250, 234, 196, 255))
    for i in (1, 2, 3):
        im = worn[i].crop(box)
        for y in range(h):
            x = round(w * i / 4 + (h / 2 - y) * slant); out.paste(im.crop((x, y, w, y + 1)), (x, y)); out.paste(edge, (x - 1, y))
    return out
view = year((280, 70, 680, 280)); for_link = view.resize((1200, 630), Image.NEAREST); name = ui.label('Ayush Nair'); name = name.resize((name.width * 6, name.height * 6), Image.NEAREST)
for_link.alpha_composite(name, ((1200 - name.width) // 2, 490)); save(for_link.convert('RGB').quantize(160), 'social.png'); save(year((240, 60, 720, 360)).convert('RGB').quantize(160), 'square.png')
if '--preview' in sys.argv:
    for season, im in zip(game.SEASONS, worn): im.save(sys.argv[-1].replace('.png', f'-{season}.png')); paint(trail, season, stood, cells).save(sys.argv[-1].replace('.png', f'-trail-{season}.png'))
print(len(at), len(out_at), 'tiles', {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))})
