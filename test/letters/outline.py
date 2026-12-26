"""Which way the points of a letter go for it to be thicker."""
from math import hypot

from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

# Points closer to each other than this say nothing about the way that an outline takes.
NEAR = 4
# A corner goes out so many times as far as a side, as a stroke cuts off what is sharper.
SHARPEST = 1.6


def side(ring, at, step):
    """The way that an outline takes before a point (step -1) or after it (step 1), and
    how far it goes there."""
    x, y = ring[at]
    for n in range(1, len(ring)):
        u, v = ring[(at + n * step) % len(ring)]
        far = hypot(u - x, v - y)
        if far >= NEAR:
            return (u - x) / far * step, (v - y) / far * step, far
    return 0, 0, 0


def outward(ring, thick):
    """Which way each point of an outline goes for the letter to be so much thicker all
    around.

    Some of them are not on the outline and only bend it. But all together are the corners
    of a shape, and when the sides of that move out, so do the curves.
    """
    moves = []
    for at in range(len(ring)):
        ax, ay, before = side(ring, at, -1)
        bx, by, after = side(ring, at, 1)
        # The ink is on the right of the way that an outline takes.
        x, y = -ay - by, ax + bx
        both = hypot(x, y)
        if not both:
            moves.append((0, 0))
            continue
        far = 2 / both
        if ax * by - ay * bx > 0:
            # Between two strokes the ink fills the gap from its end on, but no further
            # than the gap goes.
            far = min(far, max(1, min(before, after) / thick))
        else:
            far = min(far, SHARPEST)
        moves.append((x / both * far * thick, y / both * far * thick))
    return moves


def thicker(glyph, thick):
    """The same for all outlines of a letter."""
    moves, start = [], 0
    for end in glyph.endPtsOfContours:
        ring = glyph.coordinates[start : end + 1]
        moves += outward(ring, thick) if thick else [(0, 0)] * len(ring)
        start = end + 1
    moves = GlyphCoordinates(moves)
    moves.toInt()
    return moves
