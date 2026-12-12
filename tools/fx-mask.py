"""Clear a box out of every frame of a sheet, and drop its dim pixels, keeping the rest.

    python tools/fx-mask.py in.png in.json out.png X0 Y0 X1 Y1 [--keep-below Y] [--min-light L]

Pixels inside the box from (X0, Y0) to (X1, Y1), both included, are made transparent, except those at
row Y or lower (`--keep-below`). `--min-light L` also clears every pixel darker than L (0 to 255, the
mean of its red, green and blue): the soft dark glow pixelfx draws round some effects, which would
otherwise show as a grey smudge with the figure it surrounded taken out.

Used to keep what a status effect draws round its character (the frost at its feet, the snow round
it) without the character itself, which pixelfx draws even with `--no-actor`.
"""
import json, sys
import numpy as np
from PIL import Image

args = sys.argv[1:]


def option(name, default):
    if name not in args:
        return default
    i = args.index(name)
    value = int(args[i + 1])
    del args[i:i + 2]
    return value


keep_below = option('--keep-below', 10**9)
min_light = option('--min-light', 0)
png, sheet_json, out_png = args[:3]
x0, y0, x1, y1 = map(int, args[3:7])
img = np.array(Image.open(png).convert('RGBA'))
meta = json.load(open(sheet_json))
for f in meta['frames']:
    r = f['frame']
    tile = img[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']]
    box = tile[y0:min(y1 + 1, keep_below), x0:x1 + 1]
    box[:, :, 3] = 0
    light = tile[:, :, :3].astype(np.int32).mean(axis=2)
    tile[light < min_light, 3] = 0
Image.fromarray(img).save(out_png, optimize=True)
