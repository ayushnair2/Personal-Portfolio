"""Menu frames, cursor and lettering. Frames become small 9-slice images; the lettering becomes two fonts."""
import json, os
from PIL import Image
from game import ART, CONFIG, sheet

DARK, LIGHT, SHADE = (86, 22, 12), (224, 150, 80), (193, 124, 60) # the only colours in the bold lettering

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
    if 'shrink' in u: n = u['shrink']; im = im.resize((w // n, h // n), Image.NEAREST) # drawn at screen size in the sheet
    if 'blank' in u: # paint over the game's own words
        bx, by, bw, bh = u['blank']; im.paste(im.getpixel((bx, by + bh - 1)), (bx, by, bx + bw, by + bh))
    return im

# The game places its bold letters in cells 8 wide and pulls these narrow ones in on both sides.
PULL = {',': -2, '.': -2, '!': -1, 'j': -1, 'l': -1, 'i': -1}
def cell(ch): n = ord(ch) - 32; return sheet('LooseSprites/font_bold').crop((n % 16 * 8, n // 16 * 16, n % 16 * 8 + 8, n // 16 * 16 + 16))
def lift(ch): return 3 if ch.isupper() else 0 # the game draws capitals 3 pixels higher than they sit in the sheet
def words(text):
    im = Image.new('RGBA', (sum(8 + 2 * PULL.get(c, 0) for c in text), 16)); x = 0
    for c in text:
        g = cell(c); g = g.crop((0, lift(c), 8, 16)); at = x + PULL.get(c, 0); box = g.getbbox()
        if box: im.alpha_composite(g.crop(box), (at + box[0], box[1]))
        x += 8 + 2 * PULL.get(c, 0)
    return im
def label(text):
    """A name on the game's little paper scroll."""
    w = words(text); s = frame(CONFIG['ui']['scroll']); im = Image.new('RGBA', (w.width + 24, 18))
    im.paste(s.crop((0, 0, 12, 18)), (0, 0)); im.paste(s.crop((s.width - 12, 0, s.width, 18)), (w.width + 12, 0))
    for x in range(12, w.width + 12): im.paste(s.crop((12, 0, 13, 18)), (x, 0))
    im.alpha_composite(w, (12, 1)); return im

def icon():
    """My initials on the game's paper, for the browser tab."""
    a, n = (words(c) for c in 'AN'); a, n = (g.crop((g.getbbox()[0], 0, g.getbbox()[2], 16)) for g in (a, n)); w = a.width + n.width; side = w + 6; im = Image.new('RGBA', (side, side), DARK + (255,)); im.paste((255, 214, 137, 255), (1, 1, side - 1, side - 1))
    text = Image.new('RGBA', (w, 16)); text.alpha_composite(a, (0, 0)); text.alpha_composite(n, (a.width, 0)); text = text.crop(text.getbbox())
    im.alpha_composite(text, ((side - text.width) // 2, (side - text.height) // 2)); return im.resize((side * 10, side * 10), Image.NEAREST)

U = 64 # font units in one pixel of a letter
def outline(on, w, h, x0, top):
    """Pixels become as few rectangles as possible. x0 and top place the picture, in pixels from the pen and above the baseline."""
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    pen, done = TTGlyphPen(None), set(); free = lambda x, y: x < w and y < h and (x, y) not in done and on(x, y)
    for y in range(h):
        for x in range(w):
            if not free(x, y): continue
            i = j = 1
            while free(x + i, y): i += 1
            while all(free(x + k, y + j) for k in range(i)): j += 1
            done |= {(x + k, y + l) for k in range(i) for l in range(j)}
            a, b, c, d = (x + x0) * U, (top - y) * U, (x + x0 + i) * U, (top - y - j) * U
            pen.moveTo((a, b)); pen.lineTo((c, b)); pen.lineTo((c, d)); pen.lineTo((a, d)); pen.closePath()
    return pen.glyph()
def save_font(path, name, glyphs, widths, cmap, ascent, descent, layers=None, palette=None):
    from fontTools.fontBuilder import FontBuilder
    for g in glyphs.values(): g.recalcBounds(None) if g.numberOfContours else None
    metrics = {n: (widths[n] * U, getattr(g, 'xMin', 0) or 0) for n, g in glyphs.items()} # the left edge must be stated or the colours slip apart
    fb = FontBuilder(16 * U, isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=ascent * U, descent=-descent * U); fb.setupNameTable({'familyName': name, 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=ascent * U, sTypoDescender=-descent * U, usWinAscent=ascent * U, usWinDescent=descent * U); fb.setupPost()
    if layers: fb.setupCOLR(layers); fb.setupCPAL([[tuple(v / 255 for v in c) + (1,) for c in palette]])
    fb.font['head'].created = fb.font['head'].modified = 3850000000; fb.font.recalcTimestamp = False; fb.font.flavor = 'woff2'; fb.save(path) # no dates, so the same art always gives the same file

def letters_font(path):
    """The bold lettering of titles, signs and dialogue, in its own three colours. The sheet has icons in place of nine characters; those fall back to the text font."""
    near = lambda p, q: sum((a - b) ** 2 for a, b in zip(p, q))
    glyphs, widths, cmap, layers = {'.notdef': outline(lambda x, y: False, 0, 0, 0, 0)}, {'.notdef': 8}, {}, {}
    for ch in (chr(c) for c in range(32, 127) if chr(c) not in '$+<=>@\\^`'):
        px = cell(ch).load(); n = f'u{ord(ch)}'; cmap[ord(ch)] = n; tones = (DARK, LIGHT, SHADE); layers[n] = [(n + '.l', 1), (n + '.s', 2), (n, 0)]
        for name, tone in zip((n, n + '.l', n + '.s'), tones):
            glyphs[name] = outline(lambda x, y: px[x, y][3] > 128 and min(tones, key=lambda c: near(px[x, y], c)) == tone, 8, 16, PULL.get(ch, 0), 13 + lift(ch)); widths[name] = 8 + 2 * PULL.get(ch, 0)
    save_font(path, 'Valley Letters', glyphs, widths, cmap, 13, 3, layers, (DARK, LIGHT, SHADE))

# The game's small font has little pictures in place of these, or lacks them. Drawn from its own strokes: rows down from `top` pixels above the baseline.
DRAWN = {
    '$': (10, ['..#..', '.###.', '#.#.#', '#.#..', '.#...', '..#..', '...#.', '..#.#', '#.#.#', '.###.', '..#..']),
    '*': (9, ['..#..', '#.#.#', '.###.', '#.#.#', '..#..']),
    '<': (8, ['...#', '..#.', '.#..', '#...', '.#..', '..#.', '...#']),
    '>': (8, ['#...', '.#..', '..#.', '...#', '..#.', '.#..', '#...']),
    '=': (6, ['####', '....', '....', '####']),
    '@': (9, ['..####..', '.#....#.', '#..##..#', '#.#.#..#', '#.#.#..#', '#..####.', '.#......', '..####..']),
}
def text_font(path):
    """The game's small font for reading text. Its sheet draws every letter pixel two by two."""
    data = json.load(open(os.path.join(ART, 'Fonts', 'SmallFont.json'))); sh = sheet('Fonts/SmallFont').getchannel('A'); found = data['Glyphs']
    glyphs, widths, cmap = {'.notdef': outline(lambda x, y: False, 0, 0, 0, 0)}, {'.notdef': 6}, {}
    def add(ch, rows, top, left=0, width=None):
        n = f'u{ord(ch)}'; w = max(map(len, rows)) if rows else 0; cmap[ord(ch)] = n
        glyphs[n] = outline(lambda x, y: x < len(rows[y]) and rows[y][x] == '#', w, len(rows), left, top); widths[n] = w + 1 + left if width is None else width
    def rows_of(ch):
        g = found[ch]; b = g['BoundsInTexture']; cut = sh.crop((b['X'], b['Y'], b['X'] + b['Width'], b['Y'] + b['Height'])); drop = g['Cropping']['Y']
        small = cut.resize((b['Width'] // 2, b['Height'] // 2), Image.NEAREST)
        if small.resize(cut.size, Image.NEAREST).tobytes() != cut.tobytes() or drop % 2: return None # smooth letters, not drawn on the grid
        return [''.join('#' if small.getpixel((x, y)) > 128 else '.' for x in range(small.width)) for y in range(small.height)], 12 - drop // 2
    add(' ', [], 0, 0, 4) # with the spacing between letters this is the game's 4.5
    skipped = []
    for ch in [chr(c) for c in range(33, 127) if chr(c) not in DRAWN] + [chr(c) for c in range(192, 256) if c not in (215, 247)]: # accents, for names people type
        got = rows_of(ch) if ch in found else None
        if got: g = found[ch]; add(ch, *got, round(g['LeftSideBearing'] / 2) - 1, round(g['WidthIncludingBearings'] / 2) - 1) # the page's letter-spacing adds the last half pixel
        else: skipped.append(ch)
    for ch, (top, rows) in DRAWN.items(): add(ch, rows, top)
    (c, ct), (e, et) = rows_of('c'), rows_of('é'); accent = e[:et - ct]; add('ć', [r.ljust(len(c[0]), '.') for r in accent] + c, et) # c, with the accent from e
    assert not [c for c in skipped if ord(c) < 127], skipped
    save_font(path, 'Valley Text', glyphs, widths, cmap, 12, 4); print('text font:', len(cmap), 'letters; not on the grid:', ''.join(skipped))

def dialogue():
    """The frame of the game's dialogue box as a 9-slice, put together from the pieces its code draws around a box."""
    cur = sheet('LooseSprites/Cursors'); w = h = 24; im = Image.new('RGBA', (w + 21, h + 17)) # 11 left, 10 right, 7 above and 10 below
    def put(rect, x, y, size=None):
        a, b, c, d = rect; p = cur.crop((a, b, a + c, b + d)); im.alpha_composite(p.resize(size, Image.NEAREST) if size else p, (x + 11, y + 7))
    put((275, 313, 1, 6), 0, -5, (w, 6)); put((275, 328, 1, 8), 3, h, (w - 5, 8)); put((264, 325, 8, 1), -8, 6, (8, h - 7)); put((293, 324, 7, 1), w, 0, (7, h))
    put((261, 311, 14, 13), -11, -7); put((291, 311, 12, 11), w - 2, -7); put((291, 326, 12, 12), w - 2, h - 2); put((261, 327, 14, 11), -11, h - 1)
    return im
def divider():
    """The post between the words and the portrait: its top, one row that repeats, and its foot."""
    cur = sheet('LooseSprites/Cursors'); im = Image.new('RGBA', (10, 16)); im.paste(cur.crop((278, 313, 288, 320)), (0, 0)); im.paste(cur.crop((278, 324, 287, 325)), (0, 7)); im.paste(cur.crop((278, 328, 288, 336)), (0, 8)); return im

def planks():
    """More of the wood beside the portrait, for boxes taller than the game's: the strips left and right of the portrait, repeated across."""
    p = frame(CONFIG['ui']['portrait']); im = Image.new('RGBA', (115, 56))
    for x in range(0, 115, 18): im.paste(p.crop((1, 12, 19, 68)), (x, 0))
    im.paste(p.crop((0, 12, 19, 68)), (0, 0)); im.paste(p.crop((96, 12, 115, 68)), (96, 0)); return im

def torn(paper):
    """The paper without the part of its side edges that wanders, which showed a step wherever it was cut to fit. The 16 rows that repeat have both edges flat."""
    im = Image.new('RGBA', (paper.width, 80)); im.paste(paper.crop((0, 0, paper.width, 50)), (0, 0)); im.paste(paper.crop((0, 132, paper.width, 162)), (0, 50)); return im

def narrow(paper):
    """The torn paper for phones: cut and joined where both its edges run flat, so the tear has no step in it."""
    im = Image.new('RGBA', (144, paper.height)); im.paste(paper.crop((0, 0, 92, paper.height)), (0, 0)); im.paste(paper.crop((152, 0, 204, paper.height)), (92, 0)); return im

def wide(paper):
    """The torn paper for wider notes, in two parts. The left part ends in 75 columns that repeat without a step. The right part starts flat, to fill what is left over."""
    return paper.crop((0, 0, 172, paper.height)), paper.crop((152, 0, 204, paper.height))

def build(out):
    paper = torn(frame(CONFIG['ui']['paper'])); left, right = wide(paper); left.save(os.path.join(out, 'ui-paper-left.png'), optimize=True); right.save(os.path.join(out, 'ui-paper-right.png'), optimize=True)
    narrow(paper).save(os.path.join(out, 'ui-paper-narrow.png'), optimize=True)
    planks().save(os.path.join(out, 'ui-planks.png'), optimize=True)
    dialogue().save(os.path.join(out, 'ui-talk.png'), optimize=True); divider().save(os.path.join(out, 'ui-post.png'), optimize=True)
    for name, u in CONFIG['ui'].items():
        if name == 'comment': continue
        im = frame(u)
        if name == 'paper': im = torn(im)
        if name in ('cursor', 'hand'): im = im.crop(im.getbbox()); im = im.resize((im.width * 3, im.height * 3), Image.NEAREST)
        im.save(os.path.join(out, f'ui-{name}.png'), optimize=True)
    icon().save(os.path.join(out, 'favicon.png'), optimize=True)
    fonts = os.path.join(out, '..', 'fonts'); letters_font(os.path.join(fonts, 'valley-letters.woff2')); text_font(os.path.join(fonts, 'valley-text.woff2'))
