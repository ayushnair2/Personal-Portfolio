"""Ground for an outdoor map, one letter for each tile corner: L light grass, D dark grass, S soil, C cobble. The village and the trail both use it."""
import math, random
from game import CONFIG, tile

TILES = CONFIG['ground']

def sandy(key):
    """Does this water tile show any bank?"""
    return any(p[0] > 150 and p[0] > p[2] + 70 for p in tile(key).get_flattened_data())
def is_wet(k): return bool(k) and ((k[0] == 'o' and 1227 <= int(k[1:]) <= 1305) or (k[0] == 'p' and int(k[1:]) >= 820))

def noise(x, y, seed):
    def v(i, j):
        n = math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return n - math.floor(n)
    i, j = math.floor(x), math.floor(y); fx, fy = x - i, y - j; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    return (v(i, j) * (1 - fx) + v(i + 1, j) * fx) * (1 - fy) + (v(i, j + 1) * (1 - fx) + v(i + 1, j + 1) * fx) * fy

def pick(spec, rnd):
    names, odds = zip(*((s.split('*') + ['1'])[:2] for s in spec.split())); return rnd.choices(names, [int(o) for o in odds])[0]

class Terrain:
    def __init__(self, w, h, rnd): self.w, self.h, self.rnd = w, h, rnd; self.land = [['L'] * (w + 1) for _ in range(h + 1)]

    def fill(self, x0, y0, x1, y1, t):
        for y in range(max(0, y0), min(self.h, y1) + 1):
            for x in range(max(0, x0), min(self.w, x1) + 1): self.land[y][x] = t
    def path(self, points, r=1.0):
        """A dirt path through the points, a little uneven like the game's."""
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            n = int(max(abs(bx - ax), abs(by - ay)) * 4) + 1
            for i in range(n + 1):
                x, y = ax + (bx - ax) * i / n, ay + (by - ay) * i / n; rr = r + 0.75 * (noise(x / 2.3, y / 2.3, 3) - 0.35)
                for cy in range(int(y - 4), int(y + 5)):
                    for cx in range(int(x - 4), int(x + 5)):
                        if 0 <= cx <= self.w and 0 <= cy <= self.h and math.hypot(cx - x, cy - y) <= rr + 0.35: self.land[cy][cx] = 'S'
    def blob(self, cx, cy, rx, ry, t='S', wob=0.5):
        for y in range(self.h + 1):
            for x in range(self.w + 1):
                if math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x / 2.5, y / 2.5, 11) - 0.5) * wob < 1: self.land[y][x] = t
    def shade(self, cx, cy, rx, ry):
        """Darker grass gathers under trees and walls."""
        for y in range(self.h + 1):
            for x in range(self.w + 1):
                if self.land[y][x] == 'L' and math.hypot((x - cx) / rx, (y - cy) / ry) + (noise(x / 2.2, y / 2.2, 21) - 0.5) * 0.5 < 1: self.land[y][x] = 'D'
    def part(self):
        """Long grass never touches dirt or paving."""
        land = self.land
        for y in range(1, self.h):
            for x in range(1, self.w):
                if land[y][x] == 'D' and any(land[b][a] in 'SC' for b in (y - 1, y, y + 1) for a in (x - 1, x, x + 1)): land[y][x] = 'L'
    def tidy(self, kind, other, least):
        """Small lone patches go."""
        land, seen = self.land, set()
        for y in range(self.h + 1):
            for x in range(self.w + 1):
                if land[y][x] != kind or (x, y) in seen: continue
                patch, todo = [], [(x, y)]; seen.add((x, y))
                while todo:
                    a, b = todo.pop(); patch.append((a, b))
                    for q in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                        if 0 <= q[0] <= self.w and 0 <= q[1] <= self.h and q not in seen and land[q[1]][q[0]] == kind: seen.add(q); todo.append(q)
                if len(patch) < least:
                    for a, b in patch: land[b][a] = other

    def corners(self, x, y): land = self.land; return land[y][x] + land[y][x + 1] + land[y + 1][x] + land[y + 1][x + 1]
    def settle(self):
        """Rounds off any corner the game has no tile for."""
        land, rnd = self.land, self.rnd
        for _ in range(60):
            bad = [(x, y) for y in range(self.h) for x in range(self.w) if self.corners(x, y) not in TILES]
            if not bad: return
            for x, y in bad:
                q = self.corners(x, y)
                if q in TILES: continue
                kinds, four = set(q), ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1))
                if {'S', 'C'} <= kinds: # soil may only meet the kerb head on
                    for a, b in four:
                        if land[b][a] == 'S': land[b][a] = 'L'
                elif 'D' in kinds and kinds & {'S', 'C'}:
                    for a, b in four:
                        if land[b][a] == 'D': land[b][a] = 'L'
                else: # two corners touching only at a point
                    odd = next(t for t in q if t != 'L')
                    a, b = rnd.choice([(x + i, y + j) for i in (0, 1) for j in (0, 1) if land[y + j][x + i] == 'L']); land[b][a] = odd
        raise AssertionError('no tile for some corners')

    def ground(self, loose):
        """A tile for every cell. `loose` scatters pebbles and dark spots."""
        W, H, rnd, corners = self.w, self.h, self.rnd, self.corners
        ground = [[pick(TILES[corners(x, y)], rnd) for x in range(W)] for y in range(H)]
        # the cobbles come in pairs, so lay them the way the game does
        for y in range(H):
            for x in range(W):
                if corners(x, y) == 'CCCC' and rnd.random() < 0.86: ground[y][x] = ('t736', 't737', 't768', 't769')[(y % 2) * 2 + x % 2]
        # longer stretches of edge use the game's three-tile waves
        for y in range(H):
            x = 0
            while x < W - 2:
                q = [corners(x + i, y) for i in range(3)]
                if q == ['LLSS'] * 3 and rnd.random() < 0.6: ground[y][x:x + 3] = ['o179', 'o180', 'o205']; x += 3
                elif q == ['SSLL'] * 3 and rnd.random() < 0.6: ground[y][x:x + 3] = ['o229', 'o230', 'o204']; x += 3
                elif q == ['DDLL'] * 3 and rnd.random() < 0.75: ground[y][x:x + 3] = ['o276', 'o277', 'o278']; x += 3
                elif q == ['LLDD'] * 3 and rnd.random() < 0.6: ground[y][x:x + 3] = ['o301', 'o302', 'o303']; x += 3
                else: x += 1
        # pebbles, sprigs and hoof marks on open dirt, as on the game's own trails
        for y in range(H):
            for x in range(W):
                if corners(x, y) == 'SSSS' and loose.random() < 0.16: ground[y][x] = loose.choice(['o560', 'o560', 'o488', 'o231', 'o585', 'o598', 'o599', 'o610', 'o623'])
        return ground
    def spots(self, ground, loose):
        """Deep dark spots, two or three together, in the long grass."""
        W, H = self.w, self.h
        for y in range(8, H - 1):
            for x in range(1, W - 3):
                n = 2 + loose.randrange(2)
                if loose.random() < 0.05 and all(self.corners(x + i, y) == 'DDDD' for i in range(n)) and not any('o329' in ground[b][max(0, x - 2):x + n + 2] for b in (y - 1, y)): ground[y][x:x + n] = ['o329'] * n
