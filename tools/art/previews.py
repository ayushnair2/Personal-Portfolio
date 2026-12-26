"""Link previews for the project pages, 1200 by 630: a screenshot on the notice board, with the name in the game's letters. Run by hand after changing a lead screenshot."""
import os
from PIL import Image
from game import ROOT
import ui

SHOTS, OUT = os.path.join(ROOT, 'src', 'assets', 'shots'), os.path.join(ROOT, 'public', 'art')
for page, shot, name in (('trade', 'trade-map', 'Trade Superstars'), ('gridiron', 'gridiron-game', 'Gridiron Warehouse'), ('teachly', 'teachly-loop', 'Teachly')):
    im = Image.new('RGB', (1200, 630)); wood = Image.open(os.path.join(OUT, 'ui-wood.png')).convert('RGB'); wood = wood.resize((wood.width * 4, wood.height * 4), Image.NEAREST)
    for y in range(0, 630, wood.height):
        for x in range(0, 1200, wood.width): im.paste(wood, (x, y))
    pic = Image.open(os.path.join(SHOTS, shot + '.png')).convert('RGB'); pic = pic.resize((1000, round(pic.height * 1000 / pic.width)), Image.LANCZOS).crop((0, 0, 1000, 480))
    im.paste('#3a1a08', (92, 32, 1108, 528)); im.paste(pic, (100, 40))
    label = ui.label(name); label = label.resize((label.width * 6, label.height * 6), Image.NEAREST); im.paste(label, ((1200 - label.width) // 2, 500), label)
    im.quantize(128).save(os.path.join(OUT, f'preview-{page}.png'), optimize=True)
