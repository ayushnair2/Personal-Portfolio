"""Menu frames, cursor and lettering. Frames become small 9-slice images; the lettering becomes a font."""
import os
from PIL import Image
from game import CONFIG, sheet

DARK, GOLD = (86, 22, 12), (219, 116, 57)

def frame(u):
    sh = sheet(u['sheet'])
    if 'grid9' in u: # four times too big in the sheet
        c, t = u['cell'], u['trim']; sh = sh.crop((0, 0, 256, 256)).resize((64, 64), Image.NEAREST); im = Image.new('RGBA', (c * 3, c * 3))
        im.paste(sh.getpixel((24, 40)), (t + 4, t + 4, c * 3 - t - 4, c * 3 - t - 4))
        for i, (x, y) in enumerate(u['grid9']):
            if i != 4: im.alpha_composite(sh.crop((x, y, x + c, y + c)), (i % 3 * c, i // 3 * c))
        return im.crop((t, t, c * 3 - t, c * 3 - t))
    if 'corner' in u: # only the wooden rim, without the notes pinned to the game's board
        c, (w, h), (ex, ey) = u['corner'], u['size'], u['edgeAt']; im = Image.new('RGBA', (c * 3, c * 3)); xs, ys = (0, ex, w - c), (0, ey, h - c)
        for j in range(3):
            for i in range(3):
                if (i, j) != (1, 1): im.paste(sh.crop((xs[i], ys[j], xs[i] + c, ys[j] + c)), (i * c, j * c))
        return im
    x, y, w, h = u['rect']; im = sh.crop((x, y, x + w, y + h))
    if 'blank' in u: # paint over the game's own words
        bx, by, bw, bh = u['blank']; im.paste(im.getpixel((bx, by + bh - 1)), (bx, by, bx + bw, by + bh))
    return im

def glyph(ch):
    n = ord(ch) - 32; g = sheet('LooseSprites/font_bold').crop((n % 16 * 8, n // 16 * 16, n % 16 * 8 + 8, n // 16 * 16 + 16))
    box = g.getbbox()
    if not box: return Image.new('RGBA', (4, 16))
    g = g.crop((box[0], 0, box[2], 16)); up = 2 if ch.isupper() else 0 # capitals sit low in the sheet; the game lifts them too
    out = Image.new('RGBA', g.size); out.paste(g.crop((0, up, g.width, 16)), (0, 0)); return out
def words(text):
    gs = [glyph(c) for c in text]; im = Image.new('RGBA', (sum(g.width for g in gs), 16)); x = 0
    for g in gs: im.alpha_composite(g, (x, 0)); x += g.width
    return im
def label(text):
    """A name on the game's little paper scroll."""
    w = words(text); s = frame(CONFIG['ui']['scroll']); im = Image.new('RGBA', (w.width + 24, 18))
    im.paste(s.crop((0, 0, 12, 18)), (0, 0)); im.paste(s.crop((s.width - 12, 0, s.width, 18)), (w.width + 12, 0))
    for x in range(12, w.width + 12): im.paste(s.crop((12, 0, 13, 18)), (x, 0))
    im.alpha_composite(w, (12, 0)); return im

def icon():
    """My initials on the game's paper, for the browser tab."""
    a, n = glyph('A'), glyph('N'); w = a.width + n.width; side = w + 6; im = Image.new('RGBA', (side, side), DARK + (255,)); im.paste((255, 214, 137, 255), (1, 1, side - 1, side - 1))
    text = Image.new('RGBA', (w, 16)); text.alpha_composite(a, (0, 0)); text.alpha_composite(n, (a.width, 0)); text = text.crop(text.getbbox())
    im.alpha_composite(text, ((side - text.width) // 2, (side - text.height) // 2)); return im.resize((side * 10, side * 10), Image.NEAREST)

def make_font(path):
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    U = 64; chars = [chr(c) for c in range(32, 127) if c not in (36, 43, 60, 61, 62, 64, 92, 94, 96)]
    order, cmap, glyphs, metrics, layers = ['.notdef'], {}, {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (512, 0)}, {}
    def draw(im, want):
        pen = TTGlyphPen(None); done = set(); px = im.load(); on = lambda x, y: x < im.width and y < 16 and px[x, y][3] > 128 and want(px[x, y])
        for y in range(16):
            for x in range(im.width):
                if (x, y) in done or not on(x, y): continue
                w = 1
                while on(x + w, y) and (x + w, y) not in done: w += 1
                h = 1
                while all(on(x + i, y + h) and (x + i, y + h) not in done for i in range(w)): h += 1
                done |= {(x + i, y + j) for i in range(w) for j in range(h)}
                a, b, c, d = x * U, (13 - y) * U, (x + w) * U, (13 - y - h) * U
                pen.moveTo((a, b)); pen.lineTo((c, b)); pen.lineTo((c, d)); pen.lineTo((a, d)); pen.closePath()
        return pen.glyph()
    near = lambda p, q: sum((a - b) ** 2 for a, b in zip(p, q))
    for ch in chars:
        im = glyph(ch); n = f'u{ord(ch)}'; cmap[ord(ch)] = n
        for name, want in ((n, lambda p: near(p, DARK) < near(p, GOLD)), (n + '.g', lambda p: near(p, DARK) >= near(p, GOLD))):
            order.append(name); glyphs[name] = draw(im, want); metrics[name] = (im.width * U, 0)
        layers[n] = [(n + '.g', 0), (n, 1)]
    for g in glyphs.values(): g.recalcBounds(None) if g.numberOfContours else None
    metrics = {n: (a, getattr(glyphs[n], 'xMin', 0) or 0) for n, (a, _) in metrics.items()} # the left edge must be stated or the two colours slip apart
    fb = FontBuilder(16 * U, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=13 * U, descent=-3 * U); fb.setupNameTable({'familyName': 'Valley Letters', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=13 * U, sTypoDescender=-3 * U, usWinAscent=13 * U, usWinDescent=3 * U); fb.setupPost()
    fb.setupCOLR(layers); fb.setupCPAL([[tuple(v / 255 for v in c) + (1,) for c in (GOLD, DARK)]])
    fb.font.flavor = 'woff2'; fb.save(path)

def build(out):
    for name, u in CONFIG['ui'].items():
        if name == 'comment': continue
        im = frame(u)
        if name in ('cursor', 'hand'): im = im.crop(im.getbbox()); im = im.resize((im.width * 3, im.height * 3), Image.NEAREST)
        im.save(os.path.join(out, f'ui-{name}.png'), optimize=True)
    icon().save(os.path.join(out, 'favicon.png'), optimize=True)
    make_font(os.path.join(out, '..', 'fonts', 'valley-letters.woff2'))
