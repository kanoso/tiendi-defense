"""Cut every frame of a sheet to a box centred on what it draws, and repack them under a new name.

    python tools/fx-center.py in.png in.json out.png out.json NAME W H [--solid A]

For effects that wander round their frame (pixelfx's critters fly loops in place): each frame is cut
to a W x H box round the middle of its solid pixels (opacity A or more, 200 by default), so the
creature stays still in the middle of every frame and the game moves it instead. The pivot is the
middle of the box. Frames are laid out in rows of up to 8, the same atlas format pixelfx exports.
"""
import json, sys
import numpy as np
from PIL import Image

args = sys.argv[1:]
solid = 200
if '--solid' in args:
    i = args.index('--solid')
    solid = int(args[i + 1])
    del args[i:i + 2]
png, sheet_json, out_png, out_json, name = args[:5]
bw, bh = int(args[5]), int(args[6])
img = np.array(Image.open(png).convert('RGBA'))
meta = json.load(open(sheet_json))
count = len(meta['frames'])
columns = min(8, count)
rows = -(-count // columns)
out = np.zeros((rows * bh, columns * bw, 4), np.uint8)
frames = []
for k, f in enumerate(meta['frames']):
    r = f['frame']
    tile = img[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']]
    ys, xs = np.nonzero(tile[:, :, 3] >= solid)
    cx = int(round(xs.mean())) if len(xs) else r['w'] // 2
    cy = int(round(ys.mean())) if len(ys) else r['h'] // 2
    # The box, kept inside the frame; whatever it reaches past the edge stays transparent.
    left, top = cx - bw // 2, cy - bh // 2
    cut = np.zeros((bh, bw, 4), np.uint8)
    sx0, sy0 = max(0, left), max(0, top)
    sx1, sy1 = min(r['w'], left + bw), min(r['h'], top + bh)
    cut[sy0 - top:sy1 - top, sx0 - left:sx1 - left] = tile[sy0:sy1, sx0:sx1]
    x, y = (k % columns) * bw, (k // columns) * bh
    out[y:y + bh, x:x + bw] = cut
    frames.append({
        'filename': f'{name} {k}',
        'frame': {'x': x, 'y': y, 'w': bw, 'h': bh},
        'rotated': False,
        'trimmed': False,
        'spriteSourceSize': {'x': 0, 'y': 0, 'w': bw, 'h': bh},
        'sourceSize': {'w': bw, 'h': bh},
        'duration': f.get('duration', 66),
    })
meta['frames'] = frames
meta['meta']['image'] = out_png.replace('\\', '/').split('/')[-1]
meta['meta']['size'] = {'w': columns * bw, 'h': rows * bh}
meta['meta']['frameTags'] = [{'name': name, 'from': 0, 'to': count - 1, 'direction': 'forward'}]
pixelfx = meta['meta']['pixelfx']
pixelfx['frames'] = count
pixelfx['frameSize'] = [bw, bh]
pixelfx['pivot'] = [bw // 2, bh // 2]
pixelfx['columns'] = columns
Image.fromarray(out).save(out_png, optimize=True)
json.dump(meta, open(out_json, 'w'), indent=1)
