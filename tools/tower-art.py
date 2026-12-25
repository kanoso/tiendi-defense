"""Draw each kind of tower at each level, and the banner each branch hangs on it, as 1x pixel art.

    python tools/tower-art.py public/assets/sprites

Drawn by hand here (no source art), in the palette of the Kenney Tiny Town tiles and the dark outline
of the Tiny Town and Tiny Dungeon icons, so they sit with the rest of the art. Every image is 24 px wide
with the floor on its bottom row, so the game stands them all on the same spot (see `towerArt` in
src/entities/styles.ts) and draws them at 2x like the units. Each image is cropped to its own height:
a taller tower simply rises higher above the same footprint.

Each kind has a silhouette and material of its own, so it reads at a glance:

- archery: a wooden archers' hut under a red roof; from level 2 on a stone base.
- cannon: squat and wide, thick dark stone, a cannon on top and gun ports in the wall.
- ice: bluish stone with frost and icicles, crowned with ice crystals.
- arcane: violet stone under a pointed spire, an orb floating on top.
- fire: a red brick furnace with a glowing mouth, an iron bowl of flames on top.
- seismic: ochre stone under a wooden gantry, a great iron weight hanging from it.

Each level is a clear step: level 1 is small and humble (wood, rough stone, a pedestal), level 2 is
bigger and of better material with a new feature, level 3 is the full fortified version with extra
parts. Levels 1 to 3 hang a small cloth on the front with the level in Roman numerals (I, II, III).

Levels 4 and 5 are the branch levels: tower-<kind>-4 and tower-<kind>-5 are bigger again (level 5 with
gold trim), and the branch's banner is drawn over them:

- banner-<branch>.png: over tower-<kind>-4, a banner hanging on the front in the branch's colour with
  its emblem, and the branch's colour on the tower's trim.
- banner5-<branch>.png: over tower-<kind>-5, a bigger banner edged in gold, the trim, and the windows
  glowing in the branch's colour.
"""
import sys
from pathlib import Path
from PIL import Image

OUT = Path(sys.argv[1])
W = 24
# Every tower is drawn on a canvas this tall, standing on its bottom rows, and cropped afterwards.
CANVAS = 48
# The bottom row of the art; the row under it holds the outline.
B = CANVAS - 2

OUTLINE = (63, 38, 49, 255)
DARK = (44, 30, 40, 255)  # openings: windows, slits, the inside of a gun port

# (light, mid, dark) palettes, lit from the left like the Tiny Town tiles.
STONE = ((192, 203, 220, 255), (139, 155, 180, 255), (82, 96, 124, 255))
HEAVY = ((140, 140, 156, 255), (102, 102, 122, 255), (68, 68, 88, 255))  # the cannon's dark stone
ICE_STONE = ((216, 240, 250, 255), (152, 200, 228, 255), (94, 140, 188, 255))
VIOLET = ((164, 128, 210, 255), (118, 86, 170, 255), (78, 54, 126, 255))
WOOD = ((222, 158, 104, 255), (189, 108, 74, 255), (118, 59, 54, 255))
ROOF = ((232, 118, 84, 255), (186, 74, 62, 255), (122, 44, 52, 255))
SPIRE = ((122, 86, 176, 255), (86, 58, 134, 255), (56, 38, 96, 255))
IRON = ((150, 156, 172, 255), (92, 96, 112, 255), (48, 48, 62, 255))
BRICK = ((214, 112, 78, 255), (168, 72, 58, 255), (104, 42, 46, 255))  # the furnace
OCHRE = ((224, 200, 146, 255), (182, 152, 104, 255), (118, 92, 64, 255))  # the seismic tower's stone
GOLD = ((255, 232, 140, 255), (255, 214, 92, 255), (196, 132, 44, 255))
FROST = (240, 252, 255, 255)
# (white highlight, light, mid, dark)
CRYSTAL = ((255, 255, 255, 255), (186, 236, 255, 255), (110, 186, 240, 255), (64, 120, 200, 255))
ORB = ((255, 240, 255, 255), (248, 160, 255, 255), (204, 92, 236, 255), (124, 48, 176, 255))
# From the heart of the fire outwards.
FLAME = ((255, 250, 200, 255), (255, 216, 92, 255), (255, 140, 40, 255), (216, 64, 42, 255))
# The cloth with the level in Roman numerals.
CLOTH = ((70, 104, 176, 255), (46, 70, 132, 255))


def blank():
    return [[None] * W for _ in range(CANVAS)]


def lay(px, over):
    """Draws every pixel of `over` onto `px`."""
    for y, row in enumerate(over):
        for x, c in enumerate(row):
            if c is not None:
                px[y][x] = c


def outline(px):
    """A 1 px dark outline round everything drawn, like the icons'."""
    solid = [[c is not None for c in row] for row in px]
    for y in range(CANVAS):
        for x in range(W):
            if solid[y][x]:
                continue
            if any(
                0 <= y + dy < CANVAS and 0 <= x + dx < W and solid[y + dy][x + dx]
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
            ):
                px[y][x] = OUTLINE


def part(px, draw):
    """Draws a part on its own, outlines it, and lays it over `px`: parts stay apart, like the icons'."""
    layer = blank()
    draw(layer)
    outline(layer)
    lay(px, layer)


def fill(px, left, top, right, bottom, c):
    for y in range(top, bottom + 1):
        for x in range(left, right + 1):
            px[y][x] = c


def bricks(px, left, top, right, bottom, pal, course=3, brick=5):
    """Bricks from `left` to `right` and `top` to `bottom` (inclusive), lit from the left."""
    light, mid, dark = pal
    for y in range(top, bottom + 1):
        row = (y - top) // course
        for x in range(left, right + 1):
            if (y - top) % course == course - 1 or (x - left + (brick // 2 if row % 2 else 0)) % brick == brick - 1:
                c = mid  # mortar
            else:
                c = light
            if x >= right - 1:
                c = dark if c == mid else mid  # the shaded side
            px[y][x] = c


def planks(px, left, top, right, bottom, pal=WOOD):
    """Upright wooden planks, 3 px wide, lit from the left."""
    light, mid, dark = pal
    for y in range(top, bottom + 1):
        for x in range(left, right + 1):
            c = dark if (x - left) % 3 == 2 else mid
            if y == top and c == mid:
                c = light
            if x == right:
                c = dark
            px[y][x] = c


def merlons(px, left, right, top, pal, height=2, step=4):
    """A battlement: 2 px merlons with 2 px gaps, starting and ending on a merlon."""
    for x in range(left, right + 1):
        if (x - left) % step < 2:
            for y in range(top, top + height):
                px[y][x] = pal[2] if x >= right - 1 else pal[0]


def peak(px, left, right, top, bottom, pal, shingles=False):
    """A pointed roof or spire: 2 px wide at `top`, as wide as `left` to `right` at `bottom`."""
    light, mid, dark = pal
    rows = bottom - top
    half = (right - left + 1) / 2
    centre = (left + right + 1) / 2
    for y in range(top, bottom + 1):
        k = (y - top) / rows if rows else 1
        reach = 1 + (half - 1) * k
        for x in range(left, right + 1):
            if abs(x + 0.5 - centre) <= reach:
                c = light if x + 0.5 < centre else mid
                if x + 0.5 > centre + reach - 1.5:
                    c = dark
                if shingles and (bottom - y) % 2 == 1 and y != top:
                    c = mid if c == light else dark
                if y == bottom:
                    c = dark
                px[y][x] = c


def shard(px, left, right, top, bottom, pal=CRYSTAL):
    """An ice crystal pointing up: a point that widens to its full width, then straight down."""
    white, light, mid, dark = pal
    width = right - left + 1
    centre = (left + right) / 2
    for y in range(top, bottom + 1):
        reach = min(width / 2, 0.5 + (y - top))
        for x in range(left, right + 1):
            d = x - centre
            if abs(d) > reach:
                continue
            if abs(d) <= 0.5:
                c = white if d <= 0 else light
            elif d < 0:
                c = light
            else:
                c = dark if x == right or abs(d) >= reach - 0.5 else mid
            px[y][x] = c


def orb(px, left, top, size, pal=ORB):
    """A glowing orb `size` px across, lit from the top left."""
    white, light, mid, dark = pal
    r = size / 2
    cx, cy = left + r, top + r
    for y in range(top, top + size):
        for x in range(left, left + size):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            if dx * dx + dy * dy > r * r:
                continue
            c = mid
            if dx + dy > r * 0.7:
                c = dark
            elif dx + dy < -r * 0.5:
                c = light
            px[y][x] = c
    px[top + 1][left + 1 + (size > 5)] = white


def ball(px, x, y):
    """A 3 x 3 cannonball."""
    for dy in range(3):
        for dx in range(3):
            if (dx, dy) not in ((0, 0), (2, 0), (0, 2), (2, 2)):
                px[y + dy][x + dx] = IRON[2]
    px[y + 1][x + 1] = IRON[1]
    px[y][x + 1] = IRON[0]


def numeral(px, centre, top, level):
    """The level in Roman numerals on a small cloth: I, II or III gold bars, a notch at the bottom."""
    width = 2 * level + 1
    left = centre - level

    def draw(layer):
        for y in range(top, top + 5):
            for x in range(left, left + width):
                if y == top + 4 and x == centre:
                    continue  # the swallowtail
                layer[y][x] = CLOTH[1] if x == left + width - 1 else CLOTH[0]
        for i in range(level):
            for y in range(top + 1, top + 4):
                layer[y][left + 1 + 2 * i] = GOLD[1]

    part(px, draw)


def gold_band(px, left, right, y):
    for x in range(left, right + 1):
        px[y][x] = GOLD[2] if x >= right - 1 else GOLD[1]


def foot(px, left, right, pal):
    """The bottom row of a wall, darker where it meets the floor."""
    for x in range(left, right + 1):
        if px[B][x] is not None:
            px[B][x] = pal[2]


class Tower:
    """A tower drawing, with the spots its branch banner uses: where the banner hangs, the trim the
    branch's colour goes on, and the windows that glow at level 5."""

    def __init__(self):
        self.px = blank()
        self.banner_at = None  # (centre column, top row)
        self.trim = []
        self.windows = []

    def trim_row(self, left, right, y):
        self.trim += [(x, y) for x in range(left, right + 1)]

    def window(self, x, top, height=3):
        for y in range(top, top + height):
            self.px[y][x] = DARK
            self.windows.append((x, y))


# --- archery: wood and a red roof -----------------------------------------------------------------


def archery(level):
    t = Tower()
    px = t.px
    if level == 1:
        # A small wooden hut up on two tall stilts joined by a crossbar, under a small roof.
        def stilts(p):
            for x in (7, 15):
                fill(p, x, B - 9, x, B, WOOD[1])
                fill(p, x + 1, B - 9, x + 1, B, WOOD[2])
            fill(p, 9, B - 5, 14, B - 5, WOOD[2])

        part(px, stilts)
        part(px, lambda p: planks(p, 6, B - 16, 17, B - 10))
        part(px, lambda p: peak(p, 5, 18, B - 22, B - 17, ROOF, shingles=True))
        numeral(px, 11, B - 15, 1)
    elif level == 2:
        # On a stone base with a door now, a bigger hut with two windows and a bigger roof.
        def base(p):
            bricks(p, 5, B - 7, 18, B, STONE)
            fill(p, 10, B - 4, 13, B, WOOD[1])
            fill(p, 10, B - 4, 10, B, WOOD[2])
            fill(p, 13, B - 4, 13, B, WOOD[2])

        part(px, base)

        def hut(p):
            planks(p, 3, B - 17, 20, B - 8)
            for wl in (5, 16):
                fill(p, wl, B - 15, wl + 2, B - 12, DARK)

        part(px, hut)
        part(px, lambda p: peak(p, 2, 21, B - 25, B - 18, ROOF, shingles=True))
        numeral(px, 11, B - 15, 2)
    else:
        # Levels 3 to 5: a stone tower with arrow slits and a door, the archers' hut on top.
        grand = level >= 4
        top_wall = {3: B - 13, 4: B - 15, 5: B - 16}[level]
        left, right = (5, 18) if level == 3 else (4, 19)

        def tower(p):
            bricks(p, left, top_wall, right, B, STONE)
            for x in (left + 1, right - 2):
                fill(p, x, top_wall + 2, x, top_wall + 4, DARK)
            fill(p, 10, B - 4, 13, B, WOOD[1])
            fill(p, 10, B - 4, 10, B, WOOD[2])
            fill(p, 13, B - 4, 13, B, WOOD[2])
            if level == 5:
                gold_band(p, left, right, top_wall)

        part(px, tower)
        hut_top = top_wall - 8 if level < 5 else top_wall - 11
        hut_bottom = top_wall - 1 if level < 5 else top_wall - 5
        hl, hr = (3, 20) if level == 3 else (2, 21) if level == 4 else (5, 18)
        if level == 5:
            # A skirt roof round the top of the keep, the hut rising from it.
            part(px, lambda p: peak(p, 1, 22, top_wall - 6, top_wall - 1, ROOF, shingles=True))

        def hut(p):
            planks(p, hl, hut_top, hr, hut_bottom)
            for wl in (hl + 3, hr - 6):
                fill(p, wl, hut_top + 2, wl + 3, hut_top + 4, DARK)
            if grand:
                t.trim_row(hl, hr, hut_bottom if level == 4 else hut_top)
            if level == 5:
                t.windows += [(x, y) for wl in (hl + 3, hr - 6) for x in range(wl, wl + 4) for y in range(hut_top + 2, hut_top + 5)]

        part(px, hut)
        roof_top = hut_top - (9 if level == 4 else 8)
        rl, rr = (2, 21) if level == 3 else (1, 22) if level == 4 else (3, 20)
        part(px, lambda p: peak(p, rl, rr, roof_top, hut_top - 1, ROOF, shingles=True))
        # The finial at the roof's peak: wood, gold at level 5.
        px[roof_top - 1][11] = px[roof_top - 1][12] = GOLD[1] if level == 5 else WOOD[2]
        if level == 5:
            px[roof_top - 2][11] = GOLD[0]
            px[roof_top - 2][12] = GOLD[2]
        if level == 3:
            numeral(px, 11, top_wall + 2, 3)
        else:
            t.banner_at = (11, top_wall + (1 if level == 5 else 2))
            t.trim_row(rl, rr, hut_top - 1)
    foot(px, 0, W - 1, STONE)
    outline(px)
    return t


# --- cannon: thick dark stone and iron ------------------------------------------------------------


def cannon(level):
    t = Tower()
    px = t.px

    def gun(muzzle, breech, y, gold=False):
        """A cannon pointing left on a wooden carriage: its barrel from `muzzle` to `breech`, its axis on row `y`."""
        def carriage(p):
            for x in range(muzzle + 3, breech + 1):
                for yy in range(y + 2, y + 4 + (x > muzzle + 4)):
                    p[yy][x] = WOOD[2] if yy == y + 3 + (x > muzzle + 4) or x == breech else WOOD[1]

        part(px, carriage)

        def draw(p):
            light, mid, dark = IRON
            half = (muzzle + breech) // 2
            for x in range(muzzle + 1, breech + 1):
                # Aimed a little up: the front half one row higher, the back half a row thicker.
                lift = 1 if x <= half else 0
                below = 1 if x <= half else 2
                for yy in range(y - 1 - lift, y + below + 1 - lift):
                    p[yy][x] = light if yy == y - 1 - lift else dark if yy == y + below - lift else mid
                if x in (half - 1, breech - 2):
                    p[y - 1 - lift][x] = FROST  # a band shining round the barrel
            lip = GOLD if gold else IRON
            for yy in range(y - 3, y + 2):
                p[yy][muzzle] = lip[2] if yy in (y - 3, y + 1) else lip[1]
            p[y - 1][muzzle] = DARK  # the bore
            p[y][breech + 1] = dark  # the knob at the back

        part(px, draw)

    def port(p, left, top, size=4):
        """A gun port: an iron frame round a dark mouth."""
        fill(p, left, top, left + size - 1, top + size - 1, IRON[2])
        fill(p, left + 1, top + 1, left + size - 2, top + size - 2, DARK)
        p[top][left] = p[top][left + size - 1] = IRON[1]

    if level == 1:
        # A low wall of rough stone, a small cannon on its carriage on top.
        part(px, lambda p: bricks(p, 8, B - 5, 18, B, HEAVY, course=2, brick=4))
        gun(3, 15, B - 9)
        numeral(px, 11, B - 5, 1)
    elif level == 2:
        # A bastion of dark brick, a gun port in its wall and a bigger cannon.
        def bastion(p):
            bricks(p, 5, B - 11, 20, B, HEAVY)
            fill(p, 5, B - 11, 20, B - 11, HEAVY[0])
            port(p, 7, B - 7, 4)

        part(px, bastion)
        gun(1, 16, B - 15)
        numeral(px, 16, B - 8, 2)
    else:
        # Levels 3 to 5: a battlemented bastion with two gun ports, a big cannon, cannonballs.
        wall_top = {3: B - 13, 4: B - 14, 5: B - 12}[level]
        left, right = (2, 21) if level == 3 else (1, 22)

        def bastion(p):
            bricks(p, left, wall_top, right, B, HEAVY)
            if level == 4:
                for x in range(left, right + 1):
                    p[wall_top][x] = IRON[2] if x >= right - 1 else IRON[1]
            if level == 5:
                gold_band(p, left, right, wall_top)
            port(p, left + 1, wall_top + 3, 4)
            port(p, right - 4, wall_top + 3, 4)

        part(px, bastion)
        if level == 4:
            t.trim_row(left, right, wall_top)
        if level < 5:
            part(px, lambda p: merlons(p, left, left + 5, wall_top - 2, HEAVY))
            part(px, lambda p: merlons(p, right - 5, right, wall_top - 2, HEAVY))
            gun(1, 16, wall_top - 6)
            for bx, by in ((17, wall_top - 3), (19, wall_top - 3), (18, wall_top - 5)):
                part(px, lambda p, bx=bx, by=by: ball(p, bx, by))
            if level == 3:
                numeral(px, 11, wall_top + 3, 3)
            else:
                t.banner_at = (11, wall_top + 2)
        else:
            # Level 5: a round keep rising from the bastion, its own ports and battlement, the big gun.
            keep_top = wall_top - 10

            def keep(p):
                bricks(p, 5, keep_top, 18, wall_top - 1, HEAVY)
                gold_band(p, 5, 18, keep_top)
                for x in (7, 16):
                    t.window(x, keep_top + 3, 4)

            part(px, keep)
            t.trim_row(5, 18, keep_top)
            part(px, lambda p: merlons(p, 5, 18, keep_top - 2, HEAVY, step=4))
            gun(1, 15, keep_top - 5, gold=True)
            for bx, by in ((18, wall_top - 3), (20, wall_top - 3)):
                part(px, lambda p, bx=bx, by=by: ball(p, bx, by))
            t.banner_at = (11, wall_top + 1)
    foot(px, 0, W - 1, HEAVY)
    outline(px)
    return t


# --- ice: bluish stone, frost and crystals --------------------------------------------------------


def icicles(px, left, right, y, every=3):
    for x in range(left + 1, right, every):
        px[y][x] = CRYSTAL[1]
        if (x - left) % (2 * every) == 1:
            px[y + 1][x] = CRYSTAL[2]


def ice(level):
    t = Tower()
    px = t.px
    if level == 1:
        # A little pillar of ice-blue stone, one crystal on top.
        def pillar(p):
            bricks(p, 8, B - 9, 15, B, ICE_STONE, brick=4)
            fill(p, 7, B - 10, 16, B - 10, FROST)

        part(px, pillar)
        part(px, lambda p: shard(p, 9, 14, B - 19, B - 11))
        numeral(px, 11, B - 7, 1)
    elif level == 2:
        # A frosted tower with icicles under its rim, a cluster of three crystals.
        def tower(p):
            bricks(p, 6, B - 15, 17, B, ICE_STONE)
            fill(p, 5, B - 16, 18, B - 16, FROST)
            icicles(p, 5, 18, B - 15)

        part(px, tower)
        part(px, lambda p: shard(p, 5, 8, B - 21, B - 17))
        part(px, lambda p: shard(p, 15, 18, B - 21, B - 17))
        part(px, lambda p: shard(p, 9, 14, B - 26, B - 17))
        numeral(px, 12, B - 9, 2)
    else:
        # Levels 3 to 5: a battlemented frosty tower crowned with crystals.
        wall_top = {3: B - 17, 4: B - 18, 5: B - 19}[level]
        left, right = (4, 19) if level == 3 else (3, 20) if level == 4 else (2, 21)

        def tower(p):
            bricks(p, left, wall_top, right, B, ICE_STONE)
            fill(p, left, wall_top, right, wall_top, FROST)
            icicles(p, left, right, wall_top + 1)
            if level == 5:
                gold_band(p, left, right, wall_top)
            fill(p, 10, B - 4, 13, B, ICE_STONE[2])
            fill(p, 11, B - 3, 12, B, DARK)
            if level >= 4:
                for x in (left + 2, right - 2):
                    t.window(x, wall_top + 5)

        part(px, tower)
        if level >= 4:
            t.trim_row(left, right, wall_top)
        part(px, lambda p: merlons(p, left, right, wall_top - 2, (FROST, ICE_STONE[1], ICE_STONE[2]), step=5))
        crown = {3: 12, 4: 14, 5: 15}[level]
        side = {3: 5, 4: 6, 5: 8}[level]
        if level == 5:
            for x in (left, right - 3):
                part(px, lambda p, x=x: shard(p, x, x + 3, wall_top - 2 - side - 2, wall_top - 3))
        part(px, lambda p: shard(p, left + 3, left + 6, wall_top - 2 - side, wall_top - 3))
        part(px, lambda p: shard(p, right - 6, right - 3, wall_top - 2 - side, wall_top - 3))
        cl, cr = (8, 15)
        part(px, lambda p: shard(p, cl, cr, wall_top - 2 - crown, wall_top - 3))
        if level == 3:
            numeral(px, 11, wall_top + 4, 3)
        else:
            t.banner_at = (11, wall_top + 3)
    foot(px, 0, W - 1, ICE_STONE)
    outline(px)
    return t


# --- arcane: violet stone, a spire and an orb -----------------------------------------------------


def arcane(level):
    t = Tower()
    px = t.px
    if level == 1:
        # A violet pedestal, an orb floating over it.
        def pedestal(p):
            bricks(p, 8, B - 9, 15, B, VIOLET, brick=4)
            fill(p, 7, B - 10, 16, B - 10, VIOLET[0])

        part(px, pedestal)
        part(px, lambda p: orb(p, 9, B - 18, 6))
        px[B - 17][7] = px[B - 13][16] = ORB[1]  # sparks
        numeral(px, 11, B - 7, 1)
    else:
        # A violet tower under a pointed spire, the orb on its tip; side turrets from level 3.
        wall_top = {2: B - 13, 3: B - 15, 4: B - 17, 5: B - 18}[level]
        left, right = (7, 16) if level <= 3 else (6, 17)
        if level >= 3:
            t_top = {3: B - 9, 4: B - 11, 5: B - 14}[level]
            for tl, tr in ((2, 6), (17, 21)) if level >= 4 else ((3, 7), (16, 20)):
                def turret(p, tl=tl, tr=tr):
                    bricks(p, tl, t_top, tr, B, VIOLET, brick=4)
                    peak(p, tl - 1, tr + 1, t_top - 5, t_top - 1, SPIRE)
                    if level == 5:
                        p[t_top - 6][(tl + tr) // 2] = GOLD[1]
                part(px, turret)

        def tower(p):
            bricks(p, left, wall_top, right, B, VIOLET)
            fill(p, 10, B - 4, 13, B, SPIRE[2])
            fill(p, 11, B - 4, 12, B - 4, SPIRE[1])
            if level == 5:
                gold_band(p, left, right, wall_top)
            if level >= 4:
                for x in (left + 1, right - 1):
                    t.window(x, wall_top + 2)

        part(px, tower)
        spire = {2: 9, 3: 11, 4: 11, 5: 9}[level]
        sl, sr = left - 1, right + 1

        def roof(p):
            peak(p, sl, sr, wall_top - 1 - spire, wall_top - 1, SPIRE)
            if level == 5:
                gold_band(p, sl + 2, sr - 2, wall_top - 4)

        part(px, roof)
        size = 8 if level == 5 else 6
        orb_top = wall_top - 1 - spire - size
        part(px, lambda p: orb(p, 12 - size // 2, orb_top, size))
        if level == 5:
            # A gold ring round the orb.
            for x in (6, 7, 16, 17):
                px[orb_top + size // 2][x] = GOLD[1]
        if level >= 4:
            px[orb_top + 1][7 if level == 4 else 5] = ORB[1]
            px[orb_top + 3][16 if level == 4 else 18] = ORB[1]
            t.trim_row(sl, sr, wall_top - 1)
            t.banner_at = (11, wall_top + (1 if level == 5 else 3))
        else:
            numeral(px, 11 if level == 3 else 12, wall_top + 3, level)
    foot(px, 0, W - 1, VIOLET)
    outline(px)
    return t


# --- fire: red brick and an open flame ------------------------------------------------------------


def flame(px, left, right, top, bottom):
    """A tongue of fire: round at the bottom, licking up to a point that leans to the right."""
    height = bottom - top
    half = (right - left + 1) / 2
    for y in range(top, bottom + 1):
        k = (y - top) / height if height else 1  # 0 at the tip, 1 at the bottom
        reach = half * (min(1, k * 1.5) if k < 0.75 else 1 - (k - 0.75) * 0.9)
        centre = (left + right) / 2 + (1 - k) * half * 0.35 - (half * 0.25 if 0.2 < k < 0.5 else 0)
        for x in range(left, right + 1):
            d = abs(x - centre)
            if d > max(reach, 0.6):
                continue
            inner = d / max(reach, 0.6)
            if k > 0.65 and inner < 0.4:
                c = FLAME[0]
            elif k > 0.4 and inner < 0.65:
                c = FLAME[1]
            elif inner < 0.85 or k < 0.3:
                c = FLAME[2]
            else:
                c = FLAME[3]
            px[y][x] = c


def bowl(px, left, right, top, rim=IRON):
    """An iron bowl three rows deep, its rim wider than its foot."""
    for i, inset in enumerate((0, 1, 3)):
        for x in range(left + inset, right - inset + 1):
            pal = rim if i == 0 else IRON
            px[top + i][x] = pal[2] if x >= right - inset - 1 else pal[0] if i == 0 else pal[1]


def fire(level):
    t = Tower()
    px = t.px

    def mouth(p, left, top, right, bottom):
        """The furnace's mouth: an iron arch round the coals."""
        fill(p, left, top, right, bottom, IRON[2])
        fill(p, left + 1, top + 1, right - 1, bottom, FLAME[3])
        fill(p, left + 1, bottom - 1, right - 1, bottom, FLAME[2])
        for x in range(left + 2, right - 1, 2):
            p[bottom][x] = FLAME[1]

    if level == 1:
        # A low hearth of brick, a bowl of fire on top.
        part(px, lambda p: flame(p, 8, 15, B - 21, B - 12))
        part(px, lambda p: bowl(p, 5, 18, B - 12))
        part(px, lambda p: bricks(p, 8, B - 9, 15, B, BRICK, brick=4))
        numeral(px, 11, B - 7, 1)
    elif level == 2:
        # A furnace with a glowing mouth, a wider bowl and a taller fire.
        part(px, lambda p: flame(p, 6, 17, B - 28, B - 16))

        def furnace(p):
            bricks(p, 5, B - 13, 18, B, BRICK)
            mouth(p, 8, B - 4, 15, B)

        part(px, furnace)
        part(px, lambda p: bowl(p, 3, 20, B - 16))
        numeral(px, 12, B - 11, 2)
    else:
        # Levels 3 to 5: a great furnace, a chimney with a fire of its own on each side.
        wall_top = {3: B - 15, 4: B - 16, 5: B - 18}[level]
        left, right = (5, 18) if level == 3 else (4, 19)
        fire_top = {3: 15, 4: 17, 5: 19}[level]
        part(px, lambda p: flame(p, 6 if level < 5 else 5, 17 if level < 5 else 18, wall_top - fire_top, wall_top - 3))
        c_top = {3: B - 8, 4: B - 11, 5: B - 14}[level]
        for cl in (1, 19):
            part(px, lambda p, cl=cl: flame(p, cl, cl + 3, c_top - (5 if level == 3 else 7), c_top - 1))

            def chimney(p, cl=cl):
                bricks(p, cl, c_top, cl + 3, B, BRICK, brick=3)
                fill(p, cl, c_top, cl + 3, c_top, GOLD[1] if level == 5 else IRON[1])

            part(px, chimney)

        def furnace(p):
            bricks(p, left, wall_top, right, B, BRICK)
            if level == 5:
                gold_band(p, left, right, wall_top + 1)
            if level == 3:
                mouth(p, 8, B - 5, 15, B)
            else:
                for x in (left + 1, right - 1):
                    t.window(x, wall_top + 5, 4)

        part(px, furnace)
        part(px, lambda p: bowl(p, left - 1, right + 1, wall_top - 3, GOLD if level == 5 else IRON))
        if level == 3:
            numeral(px, 11, wall_top + 2, 3)
        else:
            t.trim_row(left, right, wall_top)
            t.banner_at = (11, wall_top + (3 if level == 5 else 2))
    foot(px, 0, W - 1, BRICK)
    outline(px)
    return t


# --- seismic: ochre stone, a gantry and a great weight ---------------------------------------------


def seismic(level):
    t = Tower()
    px = t.px

    def weight(p, left, right, top, bottom, gold=False):
        """The iron weight that falls on the ground: a block with a ring on top and a wider striking face."""
        light, mid, dark = IRON
        for y in range(top, bottom + 1):
            wide = 1 if y >= bottom - 1 else 0
            for x in range(left - wide, right + wide + 1):
                p[y][x] = light if x <= left + 1 - wide else dark if x >= right - 1 + wide else mid
        for x in range(left - 1, right + 2):
            p[bottom - 1][x] = (GOLD if gold else IRON)[0 if x < right - 1 else 2]
        fill(p, 11, top - 2, 12, top - 1, dark)

    def gantry(p, left, right, top, bottom):
        """Two posts and a beam, with braces in the corners."""
        for x in (left, right - 1):
            fill(p, x, top + 2, x, bottom, WOOD[1])
            fill(p, x + 1, top + 2, x + 1, bottom, WOOD[2])
        for x in range(left - 1, right + 2):
            p[top][x] = WOOD[0]
            p[top + 1][x] = WOOD[1]
            p[top + 2][x] = WOOD[2]
        for i in range(3):
            p[top + 3 + i][left + 4 - i] = WOOD[2]
            p[top + 3 + i][right - 4 + i] = WOOD[2]

    def rope(p, top, bottom):
        fill(p, 11, top, 11, bottom, OCHRE[0])
        fill(p, 12, top, 12, bottom, OCHRE[2])

    if level == 1:
        # A stone slab, two posts, and a small weight on a rope.
        part(px, lambda p: gantry(p, 5, 18, B - 20, B - 6))
        part(px, lambda p: rope(p, B - 17, B - 14))
        part(px, lambda p: weight(p, 9, 14, B - 13, B - 9))
        part(px, lambda p: bricks(p, 4, B - 7, 19, B, OCHRE))
        numeral(px, 11, B - 6, 1)
    elif level == 2:
        # A taller plinth with steps, a heavier weight.
        part(px, lambda p: gantry(p, 4, 19, B - 27, B - 9))
        part(px, lambda p: rope(p, B - 24, B - 20))
        part(px, lambda p: weight(p, 8, 15, B - 19, B - 13))

        def plinth(p):
            bricks(p, 4, B - 10, 19, B - 4, OCHRE)
            bricks(p, 2, B - 3, 21, B, OCHRE)

        part(px, plinth)
        numeral(px, 11, B - 8, 2)
    else:
        # Levels 3 to 5: a battlemented base, a gantry bound in iron, a weight as wide as a door.
        wall_top = {3: B - 12, 4: B - 13, 5: B - 14}[level]
        left, right = (2, 21) if level == 3 else (1, 22)
        beam = wall_top - {3: 19, 4: 21, 5: 23}[level]
        gl, gr = (4, 19) if level == 3 else (3, 20)
        part(px, lambda p: gantry(p, gl, gr, beam, wall_top))
        if level >= 4:
            # Straps round the beam's ends, in the branch's colour.
            t.trim_row(gl - 1, gr + 1, beam + 1)
        if level == 5:
            for x in (gl, gr - 1):
                part(px, lambda p, x=x: fill(p, x, beam - 3, x + 1, beam - 1, GOLD[1]))
        size = {3: 9, 4: 10, 5: 12}[level]
        drop = wall_top - 3
        part(px, lambda p: rope(p, beam + 3, drop - size))
        part(px, lambda p: weight(p, 8 if level == 3 else 7, 15 if level == 3 else 16, drop - size + 1, drop, gold=level == 5))

        def base(p):
            bricks(p, left, wall_top, right, B, OCHRE)
            if level == 5:
                gold_band(p, left, right, wall_top)
            if level >= 4:
                for x in (left + 2, right - 2):
                    t.window(x, wall_top + 4, 4)

        part(px, base)
        part(px, lambda p: merlons(p, left, left + 1, wall_top - 2, OCHRE))
        part(px, lambda p: merlons(p, right - 1, right, wall_top - 2, OCHRE))
        if level == 3:
            numeral(px, 11, wall_top + 3, 3)
        else:
            t.trim_row(left, right, wall_top)
            t.banner_at = (11, wall_top + 2)
    foot(px, 0, W - 1, OCHRE)
    outline(px)
    return t


KINDS = {'archery': archery, 'cannon': cannon, 'ice': ice, 'arcane': arcane, 'fire': fire, 'seismic': seismic}

# Each branch's tower kind, its colour (BRANCH_STYLE in src/entities/styles.ts) and a 5 x 5 emblem.
BRANCHES = {
    'ballesta': ('archery', (240, 192, 96), ['#####', '..#..', '.###.', '..#..', '..#..']),  # a crossbow
    'lluvia': ('archery', (155, 227, 107), ['#.#.#', '#.#.#', '#.#.#', '.....', '#.#.#']),  # a rain of arrows
    'mortero': ('cannon', (224, 138, 74), ['.###.', '#####', '#####', '#####', '.###.']),  # a big ball
    'bombarda': ('cannon', (255, 106, 77), ['##...', '##...', '..##.', '..##.', '.....']),  # two small balls
    'ventisca': ('ice', (216, 244, 255), ['#.#.#', '.###.', '#####', '.###.', '#.#.#']),  # a snowflake
    'escarcha': ('ice', (111, 211, 255), ['..#..', '.###.', '#####', '.###.', '..#..']),  # an ice crystal
    'rayo': ('arcane', (201, 166, 255), ['...##', '..##.', '.###.', '.##..', '##...']),  # a bolt
    'desintegrar': ('arcane', (255, 122, 217), ['.###.', '#...#', '#.#.#', '#...#', '.###.']),  # an eye
    'lanzallamas': ('fire', (255, 138, 31), ['..#..', '.##..', '.###.', '#####', '.###.']),  # a flame
    'brea': ('fire', (106, 85, 128), ['..#..', '..#..', '.###.', '.###.', '.....']),  # a drop of tar
    'terremoto': ('seismic', (176, 122, 64), ['#....', '.#..#', '..##.', '.#..#', '#....']),  # cracks in the ground
    'martillo': ('seismic', (143, 176, 200), ['#####', '#####', '..#..', '..#..', '..#..']),  # a hammer
}


def darker(c, k=0.55):
    return tuple(int(v * k) for v in c[:3]) + (255,)


def banner(tower, color, emblem, grand):
    """The branch over a level 4 (or, `grand`, level 5) tower: its banner on the front, its colour on
    the trim and, at level 5, in the windows."""
    px = blank()
    flag = color + (255,)
    edge = darker(color)
    # The trim in the branch's colour, shaded where the tower is.
    shaded = {pal[2] for pal in (STONE, HEAVY, ICE_STONE, VIOLET, WOOD, ROOF, SPIRE, IRON, BRICK, OCHRE, GOLD)}
    for x, y in tower.trim:
        px[y][x] = darker(color, 0.8) if tower.px[y][x] in shaded else flag
    if grand:
        glow = tuple(min(255, int(v * 0.6 + 255 * 0.4)) for v in color) + (255,)
        for x, y in tower.windows:
            px[y][x] = glow
    centre, top = tower.banner_at
    width, height = (9, 11) if grand else (7, 9)
    left = centre - width // 2
    # The emblem in white on a dark banner, in the dark edge colour on a light one, so it reads on both.
    mark = edge if sum(color) / 3 > 170 else (255, 248, 235, 255)

    def cloth(p):
        # The rod it hangs from, a little wider than the banner.
        for x in range(left - 1, left + width + 1):
            p[top][x] = GOLD[1] if grand else WOOD[2]
        for y in range(top + 1, top + height):
            for x in range(left, left + width):
                if y == top + height - 1 and abs(x - centre) <= 1:
                    continue  # the swallowtail
                border = x in (left, left + width - 1)
                p[y][x] = (GOLD[1] if grand else edge) if border else flag
        ox = centre - 2
        oy = top + (3 if grand else 2)
        for j, row in enumerate(emblem):
            for i, ch in enumerate(row):
                if ch == '#':
                    p[oy + j][ox + i] = mark

    part(px, cloth)
    return px


def crop_and_save(images, top):
    for name, px in images:
        img = Image.new('RGBA', (W, CANVAS - top), (0, 0, 0, 0))
        for y in range(top, CANVAS):
            for x in range(W):
                if px[y][x] is not None:
                    img.putpixel((x, y - top), px[y][x])
        img.save(OUT / f'{name}.png', optimize=True)


def first_row(px):
    return next(y for y, row in enumerate(px) if any(c is not None for c in row))


for kind, draw in KINDS.items():
    for level in (1, 2, 3, 4, 5):
        tower = draw(level)
        images = [(f'tower-{kind}-{level}', tower.px)]
        if level >= 4:
            for name, (branch_kind, color, emblem) in BRANCHES.items():
                if branch_kind == kind:
                    images.append((f'banner{"5" if level == 5 else ""}-{name}', banner(tower, color, emblem, level == 5)))
        # Every image of a tower is cropped alike, so a banner lies exactly over its tower.
        crop_and_save(images, min(first_row(px) for _, px in images))
