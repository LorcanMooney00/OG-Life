"""Painted wood, for the rail, the panelling and the skirting: paint.py <out.webp>

Satin paint that was put on with a good brush and has run almost smooth. What is left are
faint lines along the board, no two of them as long, that one only sees from close by."""
import sys
from tile import *

N = 512
METRES = (1.2, 0.3)
STEEP = 0.12


def brushed(seed=21):
    """The height of the paint in millimetres, on a grid of 2.3 by 0.6 mm. Nothing in it
    is wider than the hairs of a brush, or it would show as stripes from across the room."""
    lines = noise(N, N, seed, drawn(90, 7, 0.4)) + 0.6 * noise(N, N, seed + 1, drawn(60, 4, 0.35))
    # The brush comes and goes: where it was full, the paint ran out smooth.
    full = smooth(noise(N, N, seed + 3, drawn(70, 90, 0.6)), -1.3, 1.6)
    return 0.0032 * lines * (0.45 + 0.75 * full)


if __name__ == '__main__':
    out = sys.argv[1]
    height = brushed()
    right, down = slopes(height)
    right, down = right / (METRES[0] * 1000 / N), down / (METRES[1] * 1000 / N)
    # Paint is never quite even: the finest roughness of all, as a spray leaves it.
    right += 0.002 * noise(N, N, 31, lambda y, x, f: band(7, 0.5)(y, x / 4, np.hypot(y, x / 4)))
    down += 0.002 * noise(N, N, 32, lambda y, x, f: band(7, 0.5)(y, x / 4, np.hypot(y, x / 4)))
    print('slopes', right.std(), down.std(), abs(down).max())
    # Thick paint shines a little more.
    a = np.dstack([store(right, STEEP), store(down, STEEP), LEVEL + 0.1 * height / height.std()])
    got = webp(out, a, 86, '-sns', 0, '-f', 0, mean=LEVEL)
    print('mean', got.mean((0, 1)) * 255, 'spread', got.std((0, 1)) * 255)
