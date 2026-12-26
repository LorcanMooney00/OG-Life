"""The floor: oak.py <scan of wood_floor> <scan of laminate_floor_02> <out.webp> <relief.npy>

Real oak boards, cut out of two scans and laid anew, each of them only once. The picture
is their colour, half as sharp along the grain as across it. How the boards slope across
goes into wear.webp: every one of them is bent a little, and rounded at its edges."""
import sys
from tile import *

H, W = 1024, 2048
METRES = (2.4, 1.2)
ROWS = 8
WIDE = H // ROWS  # One board is 15 cm wide.
MM = METRES[0] * 1000 / W
STEEP = 0.12  # The steepest slope there is room for.
COLOUR = np.array([142, 101, 66]) / 255  # The mean of all of it.

# Where the boards are in each scan: the first gap, how far apart they are, where each
# of them ends, and whether they stand upright. Both scans are 1.7 m wide, and wrap round.
SCANS = [
    dict(first=0, apart=455.1, ends=[3741, 2890, 1517, 3753, 2838, 1528, 554, 3952, 1617], upright=True),
    dict(first=267, apart=512.1, ends=[242, 3719, 3084, 2387, 3689, 3077, 2465, 840], upright=False),
]


def boards(paths):
    """Every board of the scans as long and as wide as it is, in light instead of sRGB."""
    all_ = []
    for path, scan in zip(paths, SCANS):
        a = read(path)[..., :3] ** 2.2
        if scan['upright']:
            a = a.transpose(1, 0, 2)
        size = 1700 / a.shape[0] / MM
        for i, end in enumerate(scan['ends']):
            top = scan['first'] + i * scan['apart']
            rows = np.arange(round(top) + 11, round(top + scan['apart']) - 10)
            cols = np.arange(end + 12, end + a.shape[1] - 11)
            part = a.take(rows, 0, mode='wrap').take(cols, 1, mode='wrap')
            all_.append(resized(part, round(len(rows) * size), round(len(cols) * size)))
    return all_


def evened(board, light, warm, contrast):
    """The same grain in a colour of our own. Slow changes of tone along it stay, but
    only partly, as a pale end would catch the eye every time the tile comes round."""
    mean = board.mean((0, 1))
    slow = np.dstack([blur(np.pad(board[..., i], 90, 'reflect'), 34)[90:-90, 90:-90] for i in range(3)])
    ratio = (board / slow) ** contrast * (slow / mean) ** 0.55
    tint = COLOUR**2.2 * light * np.array([1 + warm, 1, 1 - warm])
    ratio *= 1 / ratio.mean((0, 1))
    return ratio * tint


def lay(library, seed=4):
    r = np.random.default_rng(seed)
    colour, slope = np.zeros((H, W, 3)), np.zeros((H, W))
    gap = np.zeros((H, W))
    # Where the boards of each row begin. Two neighbours never end close to each other.
    begins, lengths = [], []
    while len(begins) < ROWS:
        at, long = r.integers(0, W), r.integers(850, 1199)
        ends = [at, (at + long) % W]
        near = [abs((a - b + W / 2) % W - W / 2) for a in ends for b in (begins[-1] + (begins[0] if len(begins) == ROWS - 1 else []) if begins else [])]
        if not near or min(near) > 215:
            begins.append(ends)
            lengths.append([long, W - long])
    order = list(r.permutation(len(library)))
    lights = np.array([0.88, 1.1, 0.97, 1.05, 0.92, 1.13, 1.0, 0.9, 1.07, 0.95, 1.12, 0.89, 1.03, 0.98, 1.08, 0.93])
    y = np.arange(WIDE) + 0.5
    for row in range(ROWS):
        for k in range(2):
            long = lengths[row][k]
            # The longest ones need a board that is long enough.
            pick = next(i for i in order if library[i].shape[1] >= long)
            order.remove(pick)
            board = library[pick]
            down = r.integers(2, board.shape[0] - WIDE - 1)
            along = r.integers(0, board.shape[1] - long + 1)
            part = board[down : down + WIDE, along : along + long]
            part = part[:: r.choice([-1, 1]), :: r.choice([-1, 1])]
            part = evened(part, lights[row * 2 + k], r.normal(0, 0.035), 0.92 if pick < 9 else 1.25)
            cols = (begins[row][k] + np.arange(long)) % W
            rows = slice(row * WIDE, (row + 1) * WIDE)
            colour[rows, cols] = part
            t = y / WIDE * 2 - 1  # From -1 at the upper edge to 1 at the lower one.
            bent = r.normal(0.006, 0.005) * -t + r.normal(0, 0.0035)
            edge = 0.11 * (np.exp(-(((t + 1) * WIDE / 2 / 2.6) ** 2)) - np.exp(-(((1 - t) * WIDE / 2 / 2.6) ** 2)))
            slope[rows, cols] = np.clip(bent + edge, -STEEP, STEEP)[:, None]
            # The gap: how far each spot is from the nearest edge of its board.
            x = np.minimum(np.arange(long), np.arange(long)[::-1]) + 0.5
            side = np.minimum(y, y[::-1])
            shut = np.maximum(np.exp(-((side / 1.25) ** 2))[:, None], 0.9 * np.exp(-((x / 1.15) ** 2))[None])
            worn = np.maximum(np.exp(-((side / 5) ** 2))[:, None], np.exp(-((x / 4) ** 2))[None])
            gap[rows, cols] = np.maximum(shut, 0.2 * worn)
    colour = colour * (1 - gap[..., None]) + np.array([0.022, 0.011, 0.006]) * gap[..., None]
    return colour, slope


if __name__ == '__main__':
    *scans, out, relief = sys.argv[1:]
    colour, slope = lay(boards(scans))
    np.save(relief, store(slope - slope.mean(), STEEP))
    colour = np.clip((colour[:, ::2] + colour[:, 1::2]) / 2, 0, 1)
    got = webp(out, colour ** (1 / 2.2), 80, '-sns', 30, mean=COLOUR)
    print('mean', np.round(got.mean((0, 1)) * 255, 2), 'spread', np.round(got.std((0, 1)) * 255, 1))
