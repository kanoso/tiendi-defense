"""Keep `count` frames of a sheet from `first` on, cut each frame to a box and repack them under a new name.

    python tools/fx-cut.py in.png in.json out.png out.json NAME FIRST COUNT [BOX_X BOX_Y BOX_W BOX_H] [--fade N]

The pivot moves with the box. `--fade N` fades the last N frames out, so a cut-short effect does not
stop dead. Frames are laid out in rows of up to 8, the same atlas format pixelfx exports.
"""
import json, sys
import numpy as np
from PIL import Image

args = sys.argv[1:]
fade = 0
if '--fade' in args:
    i = args.index('--fade')
    fade = int(args[i + 1])
    del args[i:i + 2]
png, sheet_json, out_png, out_json, name = args[:5]
first, count = int(args[5]), int(args[6])
img = np.array(Image.open(png).convert('RGBA'))
meta = json.load(open(sheet_json))
fw, fh = meta['meta']['pixelfx']['frameSize']
bx, by, bw, bh = map(int, args[7:11]) if len(args) >= 11 else (0, 0, fw, fh)
columns = min(8, count)
rows = -(-count // columns)
out = np.zeros((rows * bh, columns * bw, 4), np.uint8)
frames = []
for k in range(count):
    r = meta['frames'][first + k]['frame']
    tile = img[r['y'] + by:r['y'] + by + bh, r['x'] + bx:r['x'] + bx + bw].copy()
    left = count - k
    if left <= fade:
        tile[:, :, 3] = (tile[:, :, 3] * (left / (fade + 1))).astype(np.uint8)
    x, y = (k % columns) * bw, (k // columns) * bh
    out[y:y + bh, x:x + bw] = tile
    frames.append({
        'filename': f'{name} {k}',
        'frame': {'x': x, 'y': y, 'w': bw, 'h': bh},
        'rotated': False,
        'trimmed': False,
        'spriteSourceSize': {'x': 0, 'y': 0, 'w': bw, 'h': bh},
        'sourceSize': {'w': bw, 'h': bh},
        'duration': meta['frames'][first + k].get('duration', 33),
    })
Image.fromarray(out).save(out_png, optimize=True)
px = meta['meta']['pixelfx']
px_out = {**px, 'frames': count, 'frameSize': [bw, bh], 'pivot': [px['pivot'][0] - bx, px['pivot'][1] - by], 'columns': columns}
info = {
    **meta['meta'],
    'image': out_png.replace('\\', '/').split('/')[-1],
    'size': {'w': columns * bw, 'h': rows * bh},
    'frameTags': [{'name': name, 'from': 0, 'to': count - 1, 'direction': 'forward'}],
    'pixelfx': px_out,
}
json.dump({'frames': frames, 'meta': info}, open(out_json, 'w'), indent=1)
