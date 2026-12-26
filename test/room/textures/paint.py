"""Painted wood, for the rail, the panelling and the skirting: paint.py <out.webp>

Satin paint that was put on with a good brush and has run almost smooth. What is left are
faint lines along the board, no two of them as long, and a little of the wood under it."""
import sys
from tile import *

N = 512
METRES = (1.2, 0.3)
STEEP = 0.12


def brushed(seed=21):
    """The height of the paint in millimetres, on a grid of 2.3 by 0.6 mm."""
    lines = (
        1.00 * noise(N, N, seed, drawn(90, 9, 0.5))
        + 0.55 * noise(N, N, seed + 1, drawn(60, 4.2, 0.4))
        + 1.50 * noise(N, N, seed + 2, drawn(130, 26, 0.5))
    )
    # The brush comes and goes: where it was full, the paint ran out smooth.
    full = smooth(noise(N, N, seed + 3, drawn(70, 90, 0.6)), -1.3, 1.6)
    lines *= 0.45 + 0.75 * full
    wood = noise(N, N, seed + 4, drawn(200, 60, 0.7))
    return 0.0042 * lines + 0.022 * wood


if __name__ == '__main__':
    out = sys.argv[1]
    height = brushed()
    right, down = slopes(height)
    right, down = right / (METRES[0] * 1000 / N), down / (METRES[1] * 1000 / N)
    print('slopes', right.std(), down.std(), abs(down).max())
    # Paint is never quite even: the finest roughness of all, as a spray leaves it.
    right += 0.0022 * noise(N, N, 31, lambda y, x, f: band(7, 0.5)(y, x / 4, np.hypot(y, x / 4)))
    down += 0.0022 * noise(N, N, 32, lambda y, x, f: band(7, 0.5)(y, x / 4, np.hypot(y, x / 4)))
    # Thick paint shines more, and thin paint is a little darker.
    tone = 0.8 * height / height.std() + 0.6 * noise(N, N, 33, drawn(110, 70, 0.7))
    a = np.dstack([store(right, STEEP), store(down, STEEP), LEVEL + 0.1 * tone / tone.std()])
    got = webp(out, a, 86, '-sns', 0, '-f', 0, mean=LEVEL)
    print('mean', got.mean((0, 1)) * 255, 'spread', got.std((0, 1)) * 255)
