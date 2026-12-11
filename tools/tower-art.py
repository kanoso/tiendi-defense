"""Draw the towers at each level, and the banner each branch flies, as 1x pixel art.

    python tools/tower-art.py public/assets/sprites

Drawn by hand here (no source art), in the palette of the Kenney Tiny Town stone tile the towers stood
on and the dark outline of the Tiny Town and Tiny Dungeon icons, so they sit with the rest of the art.
Every image is 24 px wide with the floor on its bottom row, so the game places them all alike (see
`towerArt` in src/entities/styles.ts) and draws them at 2x like the units. Levels 1 to 4 are 34 px tall;
level 5 is taller (40 px) on the same footprint, so it stands on the same spot.

- tower-1.png: a squat stone tower.
- tower-2.png: taller and wider, with a battlement.
- tower-3.png: wider still, with two corner turrets and a door.
- banner-<branch>.png: over tower-3, the branch's colour on the turret tops and a flag with its emblem.
- tower-4.png: level 5, tower-3 grown taller, with a central keep and gold trim.
- banner5-<branch>.png: over tower-4, the branch's colour on the keep top, glowing windows and the flag
  flying from the keep.
"""
import sys
from pathlib import Path
from PIL import Image

OUT = Path(sys.argv[1])
W, H = 24, 34
GROUND = H - 1
# Level 5: the same footprint, six rows taller.
H5 = 40
GROUND5 = H5 - 1

OUTLINE = (63, 38, 49, 255)
STONE_LIGHT = (192, 203, 220, 255)
STONE = (139, 155, 180, 255)
STONE_DARK = (82, 96, 124, 255)
WOOD = (189, 108, 74, 255)
WOOD_DARK = (118, 59, 54, 255)
GOLD = (255, 214, 92, 255)
GOLD_DARK = (196, 132, 44, 255)


def blank(h=H):
    return [[None] * W for _ in range(h)]


def wall(px, left, right, top, bottom):
    """Stone bricks from `left` to `right` and `top` to `bottom` (inclusive), lit from the left."""
    for y in range(top, bottom + 1):
        row = (y - top) // 3
        for x in range(left, right + 1):
            if (y - top) % 3 == 2:
                c = STONE  # mortar between courses
            elif (x - left + (2 if row % 2 else 0)) % 5 == 4:
                c = STONE  # mortar between bricks
            else:
                c = STONE_LIGHT
            if x >= right - 1:
                c = STONE_DARK if c == STONE else STONE  # the shaded side
            px[y][x] = c


def merlons(px, left, right, top, height=2):
    """A battlement along the top of a wall: 2 px merlons, 2 px gaps, starting and ending on a merlon."""
    for x in range(left, right + 1):
        if (x - left) % 4 < 2:
            for y in range(top, top + height):
                px[y][x] = STONE_DARK if x >= right - 1 else STONE_LIGHT


def outline(px):
    """A 1 px dark outline round everything drawn, like the icons'."""
    solid = [[c is not None for c in row] for row in px]
    H = len(px)
    for y in range(H):
        for x in range(W):
            if solid[y][x]:
                continue
            near = any(
                0 <= y + dy < H and 0 <= x + dx < W and solid[y + dy][x + dx]
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
            )
            if near:
                px[y][x] = OUTLINE


def save(px, name):
    H = len(px)
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for y in range(H):
        for x in range(W):
            if px[y][x] is not None:
                img.putpixel((x, y), px[y][x])
    img.save(OUT / f'{name}.png', optimize=True)


def tower(level):
    px = blank()
    if level == 1:
        wall(px, 4, 19, GROUND - 14, GROUND - 1)
    elif level == 2:
        wall(px, 3, 20, GROUND - 17, GROUND - 1)
        merlons(px, 3, 20, GROUND - 19)
    else:
        wall(px, 3, 20, GROUND - 16, GROUND - 1)
        merlons(px, 7, 16, GROUND - 18)
        outline(px)
        # Corner turrets, taller than the wall, each with its own battlement and outline over the wall.
        for left in (1, 17):
            turret = blank()
            wall(turret, left, left + 5, GROUND - 21, GROUND - 1)
            merlons(turret, left, left + 5, GROUND - 23)
            outline(turret)
            for y in range(H):
                for x in range(W):
                    if turret[y][x] is not None:
                        px[y][x] = turret[y][x]
        # A wooden door at the foot.
        for y in range(GROUND - 5, GROUND):
            for x in range(10, 14):
                px[y][x] = WOOD_DARK if x in (10, 13) or y == GROUND - 5 else WOOD
    # The foot of the wall, darker where it meets the floor.
    for x in range(W):
        if px[GROUND - 1][x] is not None:
            px[GROUND - 1][x] = STONE_DARK
    outline(px)
    return px


def lay(px, over):
    """Draws every pixel of `over` onto `px`."""
    for y, row in enumerate(over):
        for x, c in enumerate(row):
            if c is not None:
                px[y][x] = c


def gold_band(px, left, right, y):
    """A row of gold trim, shaded on the right like the stone."""
    for x in range(left, right + 1):
        px[y][x] = GOLD_DARK if x >= right - 1 else GOLD


def tower5():
    """Level 5: the corner turrets two rows taller, a keep rising in the middle, gold trim."""
    g = GROUND5
    px = blank(H5)
    wall(px, 3, 20, g - 16, g - 1)
    gold_band(px, 3, 20, g - 16)
    outline(px)
    # The keep, behind the front wall and between the turrets, with its own battlement.
    keep = blank(H5)
    wall(keep, 8, 15, g - 27, g - 17)
    merlons(keep, 8, 15, g - 29)
    gold_band(keep, 8, 15, g - 27)
    outline(keep)
    lay(px, keep)
    for left in (1, 17):
        turret = blank(H5)
        wall(turret, left, left + 5, g - 23, g - 1)
        merlons(turret, left, left + 5, g - 25)
        gold_band(turret, left, left + 5, g - 23)
        outline(turret)
        lay(px, turret)
    # The door, framed in gold.
    for y in range(g - 6, g):
        for x in range(9, 15):
            if x in (9, 14) or y == g - 6:
                px[y][x] = GOLD_DARK if x == 14 else GOLD
            else:
                px[y][x] = WOOD_DARK if x in (10, 13) or y == g - 5 else WOOD
    for x in range(W):
        if px[g - 1][x] is not None and px[g - 1][x] not in (GOLD, GOLD_DARK):
            px[g - 1][x] = STONE_DARK
    outline(px)
    return px


# Each branch's colour (BRANCH_STYLE in src/entities/styles.ts), a darker edge, and a 5 x 5 emblem.
BRANCHES = {
    'ballesta': ((240, 192, 96), ['#####', '..#..', '.###.', '..#..', '..#..']),  # a crossbow
    'lluvia': ((155, 227, 107), ['#.#.#', '#.#.#', '#.#.#', '.....', '#.#.#']),  # a rain of arrows
    'mortero': ((224, 138, 74), ['.###.', '#####', '#####', '#####', '.###.']),  # a big ball
    'bombarda': ((255, 106, 77), ['##...', '##...', '..##.', '..##.', '.....']),  # two small balls, quick
    'ventisca': ((216, 244, 255), ['#.#.#', '.###.', '#####', '.###.', '#.#.#']),  # a snowflake
    'escarcha': ((111, 211, 255), ['..#..', '.###.', '#####', '.###.', '..#..']),  # an ice crystal
    'rayo': ((201, 166, 255), ['...##', '..##.', '.###.', '.##..', '##...']),  # a bolt
    'desintegrar': ((255, 122, 217), ['.###.', '#...#', '#.#.#', '#...#', '.###.']),  # an eye
}


def darker(c, k=0.55):
    return tuple(int(v * k) for v in c[:3]) + (255,)


def banner(color, emblem):
    px = blank()
    flag = color + (255,)
    edge = darker(color)
    # The turret battlements in the branch's colour.
    for left in (1, 17):
        for x in range(left, left + 6):
            if (x - left) % 4 < 2:
                for y in range(GROUND - 23, GROUND - 21):
                    px[y][x] = darker(color, 0.8) if x >= left + 4 else flag
    # A pole on the right turret and a flag hanging from it to the left, emblem in the edge colour.
    pole_x, pole_top, pole_bottom = 20, 1, GROUND - 24
    for y in range(pole_top, pole_bottom + 1):
        px[y][pole_x] = WOOD_DARK
    left, top = 13, 2
    for y in range(top, top + 7):
        for x in range(left, left + 7):
            px[y][x] = edge if x in (left, left + 6) or y in (top, top + 6) else flag
    # The emblem in white on a dark flag, in the dark edge colour on a light one, so it reads on both.
    light = sum(color) / 3 > 170
    mark = edge if light else (255, 248, 235, 255)
    for j, row in enumerate(emblem):
        for i, ch in enumerate(row):
            if ch == '#':
                px[top + 1 + j][left + 1 + i] = mark
    outline(px)
    return px


def banner5(color, emblem):
    """Over tower-4: the keep's battlement in the branch's colour, its windows glowing, the flag on the keep."""
    g = GROUND5
    px = blank(H5)
    flag = color + (255,)
    edge = darker(color)
    for x in range(8, 16):
        if (x - 8) % 4 < 2:
            for y in range(g - 29, g - 27):
                px[y][x] = darker(color, 0.8) if x >= 14 else flag
    # Two narrow windows in each turret and one in the keep, lit in the branch's colour.
    glow = tuple(min(255, int(v * 0.6 + 255 * 0.4)) for v in color) + (255,)
    for x, top in ((3, g - 19), (19, g - 19), (11, g - 24), (12, g - 24)):
        for y in range(top, top + 3):
            px[y][x] = glow
    # A pole from the middle of the keep and a flag flying to the right, emblem as on banner-<branch>.
    pole_x = 11
    for y in range(0, g - 29):
        px[y][pole_x] = WOOD_DARK
    left, top = 12, 1
    for y in range(top, top + 7):
        for x in range(left, left + 7):
            px[y][x] = edge if x in (left, left + 6) or y in (top, top + 6) else flag
    light = sum(color) / 3 > 170
    mark = edge if light else (255, 248, 235, 255)
    for j, row in enumerate(emblem):
        for i, ch in enumerate(row):
            if ch == '#':
                px[top + 1 + j][left + 1 + i] = mark
    outline(px)
    return px


for level in (1, 2, 3):
    save(tower(level), f'tower-{level}')
save(tower5(), 'tower-4')
for name, (color, emblem) in BRANCHES.items():
    save(banner(color, emblem), f'banner-{name}')
    save(banner5(color, emblem), f'banner5-{name}')
