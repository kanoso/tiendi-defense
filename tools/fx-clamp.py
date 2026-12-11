"""Fade every frame of a sheet out between two radii around a centre, so it never reaches past `outer`."""
import json, sys
import numpy as np
from PIL import Image

png, sheet_json, out_png, cx, cy, inner, outer = sys.argv[1], sys.argv[2], sys.argv[3], *map(float, sys.argv[4:8])
img = np.array(Image.open(png).convert('RGBA'))
meta = json.load(open(sheet_json))
for f in meta['frames']:
    r = f['frame']; x, y, w, h = r['x'], r['y'], r['w'], r['h']
    ys, xs = np.mgrid[0:h, 0:w]
    d = np.hypot(xs - cx, ys - cy)
    keep = np.clip((outer - d) / (outer - inner), 0, 1)
    tile = img[y:y+h, x:x+w]
    tile[:, :, 3] = (tile[:, :, 3] * keep).astype(np.uint8)
Image.fromarray(img).save(out_png, optimize=True)
