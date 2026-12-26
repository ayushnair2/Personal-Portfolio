"""Reads the game's maps and sheets from art-source/ (never committed) and cuts out only what art.config.json names."""
import json, os, re, xml.etree.ElementTree as ET
from functools import lru_cache
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ART = os.path.join(ROOT, 'art-source')
CONFIG = json.load(open(os.path.join(os.path.dirname(__file__), 'art.config.json')))
SHEETS = {'o': 'spring_outdoorsTileSheet', 't': 'spring_town', 'p': 'spring_outdoorsTileSheet2', 's': 'spring_Shadows', 'i': 'townInterior', 'j': 'townInterior_2'}
KEYS = {v: k for k, v in SHEETS.items()}

@lru_cache(None)
def sheet(name):
    return Image.open(os.path.join(ART, name + '.png')).convert('RGBA')

@lru_cache(None)
def tile(key):
    if key[0] == 'x': # a tile from the first sheet with its grass taken out
        im = tile('o' + key[1:]).copy(); im.putdata([(0, 0, 0, 0) if q[1] > q[0] * 1.25 and q[1] > q[2] * 1.05 else q for q in im.get_flattened_data()]); return im
    im = sheet('Maps/' + SHEETS[key[0]]); i = int(key[1:]); c = im.width // 16
    return im.crop((i % c * 16, i // c * 16, i % c * 16 + 16, i // c * 16 + 16))

class GameMap:
    def __init__(self, name):
        root = ET.parse(os.path.join(ART, 'Maps', name + '.tmx')).getroot(); w = int(root.get('width'))
        sets = sorted((int(t.get('firstgid')), re.split(r'[\\/]', t.find('image').get('source'))[-1].removesuffix('.png')) for t in root.findall('tileset'))
        self.layers = {}
        for layer in root.findall('layer'):
            ids = [int(n) & 0x1fffffff for n in layer.find('data').text.replace('\n', '').split(',') if n.strip()]
            self.layers[layer.get('name')] = [[self._key(sets, g) for g in ids[i:i + w]] for i in range(0, len(ids), w)]
    @staticmethod
    def _key(sets, g):
        if not g: return None
        first, name = [s for s in sets if s[0] <= g][-1]
        return KEYS.get(name, '?') + str(g - first)

@lru_cache(None)
def game_map(name): return GameMap(name)

def sprite(spec):
    """Returns the picture and the solid boxes in its own pixels."""
    if 'map' in spec:
        m = game_map(spec['map']); x0, y0, x1, y1 = spec['cells']; drop = set(spec.get('without', '').split())
        im = Image.new('RGBA', ((x1 - x0) * 16, (y1 - y0) * 16)); solid = []
        for name in spec.get('layers') or ('Buildings', 'Buildings2', 'Front', 'Front2', 'Front3', 'AlwaysFront'):
            for y in range(y0, y1):
                for x in range(x0, x1):
                    k = m.layers[name][y][x] if name in m.layers else None
                    if not k or k[0] not in spec['from'] or k in drop: continue
                    im.alpha_composite(tile(k), ((x - x0) * 16, (y - y0) * 16))
                    if name.startswith('Buildings'): solid.append([(x - x0) * 16, (y - y0) * 16, 16, 16])
        return im, solid
    if 'tiles' in spec: # rows of single tiles, the last row stands on the ground
        rows = [r.split() for r in spec['tiles']]; im = Image.new('RGBA', (len(rows[0]) * 16, len(rows) * 16)); first = 0 if spec.get('allSolid') else len(rows) - 1
        for y, r in enumerate(rows):
            for x, k in enumerate(r): im.alpha_composite(tile(k), (x * 16, y * 16))
        return im, [[0, first * 16, im.width, (len(rows) - first) * 16]]
    sh = sheet(spec['sheet']); parts = spec.get('parts') or [spec['rect'] + [0, 0]]
    im = Image.new('RGBA', (max(p[4] + p[2] for p in parts), max(p[5] + p[3] for p in parts)))
    for x, y, w, h, dx, dy in parts: im.alpha_composite(sh.crop((x, y, x + w, y + h)), (dx, dy))
    return im, [spec['solid']] if 'solid' in spec else []
