"""Add a 1px dark outline around the solid pixels of every frame of a pixelfx sheet."""
import json, sys
import numpy as np
from PIL import Image

src_png, src_json, out_png = sys.argv[1:4]
OUTLINE = np.array([26, 12, 46], dtype=np.uint8)  # deep violet-black
SOLID = 150      # alpha a pixel needs to count as part of the shape
STRENGTH = 210   # alpha of the outline

img = np.array(Image.open(src_png).convert('RGBA'))
meta = json.load(open(src_json))
out = img.copy()
for f in meta['frames']:
    r = f['frame']; x, y, w, h = r['x'], r['y'], r['w'], r['h']
    tile = img[y:y+h, x:x+w]
    solid = tile[:, :, 3] >= SOLID
    near = np.zeros_like(solid)
    # 4-neighbourhood, kept inside the frame so no frame bleeds into the next
    near[1:, :] |= solid[:-1, :]; near[:-1, :] |= solid[1:, :]
    near[:, 1:] |= solid[:, :-1]; near[:, :-1] |= solid[:, 1:]
    ring = near & ~solid
    o = out[y:y+h, x:x+w]
    # blend the outline under whatever faint glow is already there
    a = o[:, :, 3].astype(np.float32) / 255
    oa = STRENGTH / 255
    na = oa + a * (1 - oa)
    for c in range(3):
        mixed = (OUTLINE[c] * oa + o[:, :, c] * a * (1 - oa)) / np.maximum(na, 1e-6)
        o[:, :, c] = np.where(ring, mixed, o[:, :, c])
    o[:, :, 3] = np.where(ring, (na * 255).astype(np.uint8), o[:, :, 3])
Image.fromarray(out).save(out_png, optimize=True)
