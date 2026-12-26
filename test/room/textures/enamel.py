"""What is left on a whiteboard after wiping: enamel.py <out.webp>

A felt eraser leaves the board in broad arcs, with fine lines in them where dry ink was
dragged along. That haze is in green. The sheet of steel under the enamel is never quite
flat either, which only shows in what it reflects: how it slopes to the right is red less
green, and downwards blue less green. A lossy picture keeps differences like these only
half as sharp, and they are soft anyway."""
import sys
from tile import *

H, W = 512, 1024
METRES = (1.6, 0.8)
SWEEPS = 34


def wiped(seed=8):
    """The haze: how much each sweep left, laid over what was there before."""
    r = np.random.default_rng(seed)
    y, x = np.mgrid[0:H, 0:W].astype(float)
    haze = np.zeros((H, W))
    grid = [(i, j) for i in range(9) for j in range(4)]
    for i, j in [grid[k] for k in r.permutation(len(grid))[:SWEEPS]]:
        # The arm turns about the elbow, so most arcs are open to the lower right.
        round_, way = r.uniform(170, 420), np.radians(r.normal(-52, 34))
        long, wide = r.uniform(110, 230), r.uniform(20, 34)
        at = (np.array([i, j]) + r.random(2)) * [W / 9, H / 4]
        dx, dy = (x - at[0] + W / 2) % W - W / 2, (y - at[1] + H / 2) % H - H / 2
        a, b = dx * np.cos(way) + dy * np.sin(way), dy * np.cos(way) - dx * np.sin(way)
        s, t = round_ * np.arctan2(a, round_ - b) / long, (round_ - np.hypot(a, b - round_)) / wide
        inside = smooth(1 - abs(t), 0, 0.35) * smooth(1 - abs(s), 0, 0.75)
        many = 26
        line = r.random((4, many + 1)) ** 3
        u, v = np.clip((t + 1) / 2, 0, 0.9999) * many, np.clip((s + 1) / 2, 0, 0.9999) * 3
        p, q = u.astype(int), v.astype(int)
        u, v = smooth(u - p, 0, 1), smooth(v - q, 0, 1)
        line = (line[q, p] * (1 - u) + line[q, p + 1] * u) * (1 - v) + (line[q + 1, p] * (1 - u) + line[q + 1, p + 1] * u) * v
        much = r.uniform(0.35, 1)
        # Some of what was there is rubbed away, and its own lines stay.
        haze += (much * (0.2 + 1.2 * line) - haze) * inside * 0.7
    return haze


if __name__ == '__main__':
    out = sys.argv[1]
    haze = wiped()
    haze = haze / haze.std() + 0.55 * noise(H, W, 3, cloud(170, 1.5, 9))
    haze -= blur(haze, 140)
    haze = LEVEL + 0.1 * np.clip(haze / haze.std(), -2, 3.6)
    bent = [0.075 * noise(H, W, 6 + i, band(120, 0.45)) for i in range(2)]
    got = webp(out, np.dstack([haze + bent[0], haze, haze + bent[1]]), 72, '-sns', 0, mean=LEVEL)
    print('mean', got.mean((0, 1)) * 255, 'spread', got.std((0, 1)) * 255)
