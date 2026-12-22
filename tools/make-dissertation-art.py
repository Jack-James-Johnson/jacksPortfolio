"""Pixel art for the dissertation project: an old printed page where Early Modern English
spellings are normalised to modern ones. The examples come from the dissertation (section 2.2).

Writes a still PNG (every pair shown) and a looping animated WebP where each modern form
prints in through a dither, row by row.

usage (needs Pillow): python3 tools/make-dissertation-art.py assets/projects
"""
import random
import sys
from pathlib import Path

from PIL import Image

W = H = 140          # art pixels
SCALE = 4            # 560 x 560 output
PAIRS = [("shalbe", "shall be"), ("to morrow", "tomorrow"), ("seyd", "said"), ("then", "than")]

PAGE = (234, 223, 194)
SPECK = (221, 207, 174)
OLD_INK = (150, 118, 80)
NEW_INK = (36, 24, 18)
ARROW = (184, 153, 110)
BLACK = (0, 0, 0)

GLYPHS = {
    "a": [".....", ".....", ".###.", "....#", ".####", "#...#", ".####", ".....", "....."],
    "b": ["#....", "#....", "####.", "#...#", "#...#", "#...#", "####.", ".....", "....."],
    "d": ["....#", "....#", ".####", "#...#", "#...#", "#...#", ".####", ".....", "....."],
    "e": [".....", ".....", ".###.", "#...#", "#####", "#....", ".###.", ".....", "....."],
    "h": ["#....", "#....", "####.", "#...#", "#...#", "#...#", "#...#", ".....", "....."],
    "i": [".#.", "...", "##.", ".#.", ".#.", ".#.", "###", "...", "..."],
    "l": ["##.", ".#.", ".#.", ".#.", ".#.", ".#.", "###", "...", "..."],
    "m": [".....", ".....", "##.#.", "#.#.#", "#.#.#", "#.#.#", "#.#.#", ".....", "....."],
    "n": [".....", ".....", "####.", "#...#", "#...#", "#...#", "#...#", ".....", "....."],
    "o": [".....", ".....", ".###.", "#...#", "#...#", "#...#", ".###.", ".....", "....."],
    "r": [".....", ".....", "#.##.", "##..#", "#....", "#....", "#....", ".....", "....."],
    "s": [".....", ".....", ".####", "#....", ".###.", "....#", "####.", ".....", "....."],
    "t": [".#..", ".#..", "####", ".#..", ".#..", ".#..", "..##", "....", "...."],
    "w": [".....", ".....", "#...#", "#...#", "#.#.#", "#.#.#", ".#.#.", ".....", "....."],
    "y": [".....", ".....", "#...#", "#...#", "#...#", "#...#", ".####", "....#", ".###."],
    " ": ["...", "...", "...", "...", "...", "...", "...", "...", "..."],
    ">": [".......", ".......", "....#..", ".....#.", "#######", ".....#.", "....#..", ".......", "......."],
}

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def text_pixels(text, x0, y0):
    """The art pixels a word covers, in reading order."""
    out, x = [], x0
    for ch in text:
        rows = GLYPHS[ch]
        for dy, row in enumerate(rows):
            for dx, c in enumerate(row):
                if c == "#":
                    out.append((x + dx, y0 + dy))
        x += len(rows[0]) + 1
    return out


def width(text):
    return sum(len(GLYPHS[c][0]) + 1 for c in text) - 1


def page():
    """Parchment with a little foxing, breaking into halftone dots at the bottom."""
    rnd = random.Random(7)
    img = Image.new("RGB", (W, H), PAGE)
    px = img.load()
    for _ in range(260):
        x, y = rnd.randrange(W), rnd.randrange(H)
        px[x, y] = SPECK
    # darker edges, like an old page
    for x in range(W):
        for y in range(H):
            edge = min(x, W - 1 - x, y)
            if edge < 3 and rnd.random() < 0.55 - edge * 0.15:
                px[x, y] = SPECK
    # halftone fade: from fade_top down, the page breaks into dots on a staggered grid that
    # shrink to nothing at the bottom edge. Each pixel keeps the page colour while it is
    # closer to its nearest dot centre than the dot radius at that height.
    fade_top, cell = 96, 5
    r_full = cell * 0.75                                # at this radius neighbouring dots merge
    for y in range(fade_top, H):
        t = (y - fade_top) / (H - 1 - fade_top)         # 0 at the top of the fade, 1 at the bottom
        r = r_full * (1 - t) ** 1.25
        for x in range(W):
            best = 99.0
            for gy in range(y // cell - 1, y // cell + 2):
                off = cell / 2 if gy % 2 else 0
                cy = gy * cell + cell / 2
                for gx in range(int((x - off) // cell) - 1, int((x - off) // cell) + 2):
                    cx = gx * cell + cell / 2 + off
                    best = min(best, ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) ** 0.5)
            if best > r:
                px[x, y] = BLACK
    return img


def layout():
    left = 12
    arrow_x = left + max(width(o) for o, _ in PAIRS) + 6
    right = arrow_x + width(">") + 6
    rows = []
    for i, (old, new) in enumerate(PAIRS):
        y = 17 + i * 21
        rows.append({
            "old": text_pixels(old, left, y),
            "arrow": text_pixels(">", arrow_x, y),
            "new": text_pixels(new, right, y),
        })
    assert right + max(width(n) for _, n in PAIRS) <= W - 10, "art is too narrow for the words"
    return rows


def frame(base, rows, shown):
    """shown[i] = (arrow level, new-word level), each 0..16 on the dither scale."""
    img = base.copy()
    px = img.load()
    for row, (a_lvl, n_lvl) in zip(rows, shown):
        for x, y in row["old"]:
            px[x, y] = OLD_INK
        for x, y in row["arrow"]:
            if BAYER[y % 4][x % 4] < a_lvl:
                px[x, y] = ARROW
        for x, y in row["new"]:
            if BAYER[y % 4][x % 4] < n_lvl:
                px[x, y] = NEW_INK
    return img.resize((W * SCALE, H * SCALE), Image.NEAREST)


def main(out_dir):
    out = Path(out_dir)
    base, rows = page(), layout()
    full = [(16, 16)] * len(rows)
    frame(base, rows, full).save(out / "dissertation.png", optimize=True)

    STEP = 70  # ms per dither frame
    frames, durations = [], []

    def add(shown, ms):
        frames.append(frame(base, rows, shown))
        durations.append(ms)

    shown = [(0, 0)] * len(rows)
    add(shown, 900)
    for i in range(len(rows)):
        for lvl in (6, 12, 16):
            shown = shown[:i] + [(lvl, 0)] + shown[i + 1:]
            add(shown, STEP)
        for lvl in (2, 5, 8, 11, 14, 16):
            shown = shown[:i] + [(16, lvl)] + shown[i + 1:]
            add(shown, STEP)
        durations[-1] = 420
    durations[-1] = 2600
    for lvl in (12, 8, 4, 0):
        add([(lvl, lvl)] * len(rows), STEP + 20)
    durations[-1] = 500

    frames[0].save(out / "dissertation.webp", save_all=True, append_images=frames[1:],
                   duration=durations, loop=0, lossless=True, method=6)
    print(len(frames), "frames,", sum(durations) / 1000, "s")


if __name__ == "__main__":
    main(sys.argv[1])
