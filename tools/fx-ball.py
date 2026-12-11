"""Draw the iron ball of pixelfx's `projectiles/cannonball` alone, as a one-frame sheet.

    python tools/fx-ball.py cannonball.png cannonball.json [SCALE]

pixelfx draws the ball in the middle of its muzzle flash and smoke, which cannot be cut away from it, so
this repeats its recipe (src/fx/projectiles/cannonball.js, `draw`, once the flash is gone): circles of
radius 3.2, 2.6 and 1.8 in its `iron` palette and three lit pixels, filled the way pixelfx's painter
fills them (every pixel whose centre falls inside). SCALE (1.5 by default) draws it that much bigger,
still at one pixel per pixel: pixelfx's 7 px ball reads as a speck next to the 2x units.
"""
import json, sys
import numpy as np
from PIL import Image

out_png, out_json = sys.argv[1], sys.argv[2]
K = float(sys.argv[3]) if len(sys.argv) > 3 else 1.5
IRON = ['#141218', '#2c2a34', '#4c4a58', '#8a8898']
SIZE = 2 * int(np.ceil(3.2 * K)) + 2
CX = CY = SIZE / 2


def rgba(color):
    return [int(color[i:i + 2], 16) for i in (1, 3, 5)] + [255]


img = np.zeros((SIZE, SIZE, 4), np.uint8)


def circle(cx, cy, r, color):
    for y in range(SIZE):
        for x in range(SIZE):
            if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r:
                img[y, x] = rgba(color)


def px(x, y, color):
    img[int(np.floor(y)), int(np.floor(x))] = rgba(color)


circle(CX, CY, 3.2 * K, IRON[0])
circle(CX, CY, 2.6 * K, IRON[1])
circle(CX - 0.7 * K, CY - 0.7 * K, 1.8 * K, IRON[2])
px(CX - 1 * K, CY - 1.5 * K, IRON[3])
px(CX - 2 * K, CY - 1 * K, IRON[3])
px(CX + 1.5 * K, CY + 1 * K, IRON[2])
Image.fromarray(img).save(out_png, optimize=True)

frame = {'x': 0, 'y': 0, 'w': SIZE, 'h': SIZE}
json.dump({
    'frames': [{
        'filename': 'cannonball 0',
        'frame': frame,
        'rotated': False,
        'trimmed': False,
        'spriteSourceSize': frame,
        'sourceSize': {'w': SIZE, 'h': SIZE},
        'duration': 33,
    }],
    'meta': {
        'app': 'https://github.com/patch-gg/pixelfx',
        'version': '1',
        'image': out_png.replace('\\', '/').split('/')[-1],
        'format': 'RGBA8888',
        'size': {'w': SIZE, 'h': SIZE},
        'scale': '1',
        'frameTags': [{'name': 'cannonball', 'from': 0, 'to': 0, 'direction': 'forward'}],
        'pixelfx': {'id': 'projectiles/cannonball', 'name': 'Cannon shot (ball only)', 'fps': 30, 'loop': False,
                    'frames': 1, 'frameSize': [SIZE, SIZE], 'pivot': [int(CX), int(CY)], 'columns': 1},
    },
}, open(out_json, 'w'), indent=1)
