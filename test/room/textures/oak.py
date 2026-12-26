"""The floor: oak.py <scan of wood_floor> <scan of oak_wood_planks> <out.webp> <relief.npy>

Sixteen real boards of oak, cut out of two scans and laid anew, each of them only once.
The picture is their colour, half as sharp along the grain as across it. How the boards
slope across goes into wear.webp: every one is bent a little, and rounded at its edges."""
import sys
from tile import *

H, W = 1024, 2048  # For 1.5 m across the boards and 4.14 m along them.
ROWS = 8
WIDE = H // ROWS
STEEP = 0.12  # The steepest slope there is room for.
COLOUR = np.array([190, 157, 121]) / 255  # The mean of all of it.
# How much each colour changes where the wood is darker, or lighter: dark grain is browner.
BROWN = np.array([0.76, 1, 1.32])

# Where the boards are in each scan: the row that each begins and ends at, and what part of
# its length is free of knots, from one place to another. Those of the second scan are half
# as wide, so only a short part is needed of each, or their grain would lie in curls.
FLOOR = [(i * 455.1 + 11, i * 455.1 + 445, end + 12, end + 4085) for i, end in enumerate([3741, 2890, 1517, 3753, 2838, 1528, 554, 3952, 1617])]
PLANKS = [
    (1272, 1574, 900, 3700),
    (1596, 1892, 2150, 4950),
    (1918, 2240, 1750, 4550),
    (2596, 2858, 150, 2950),
    (2878, 3136, 480, 3280),
    (3466, 3802, 1200, 4000),
    (3826, 4076, 1050, 3850),
]
CONTRAST = (0.62, 0.72)  # Of each scan, so that both are as calm.


def boards(paths):
    """Every board as wide as it is laid, how light it is in each spot, and its scan."""
    all_ = []
    for path, places, contrast in zip(paths, (FLOOR, PLANKS), CONTRAST):
        a = np.maximum(read(path)[..., :3], 0.02) ** 2.2
        if places is FLOOR:
            a = a.transpose(1, 0, 2)
        light = a @ np.array([0.3, 0.59, 0.11])
        for top, foot, left, right in places:
            part = light.take(np.arange(round(top), round(foot)), 0, mode='wrap').take(np.arange(left, right), 1, mode='wrap')
            # As long as it has to be, which draws the grain out by about a half.
            part = np.maximum(resized(part[..., None], WIDE + 8, 1290)[..., 0], 1e-3)
            all_.append(calm(part, contrast))
    return all_


def calm(board, contrast):
    """The grain, for a mean of 1. Slow changes of tone along it stay, but only partly, as
    a pale end would catch the eye every time the tile comes round."""
    slow = blur(np.pad(board, 90, 'reflect'), 34)[90:-90, 90:-90]
    fine = np.clip(board / slow, 0.25, 1.8) ** contrast
    return fine * (slow / board.mean()) ** 0.5


def ends(r):
    """Where the two boards of each row begin. Neighbours never end close to each other, and
    src/scene/room/boards.ts moves the rows along so that they never do: these must stay."""
    begins = []
    while len(begins) < ROWS:
        at = r.integers(0, W)
        new = [at, (at + r.integers(790, 1258)) % W]
        beside = begins[-1:] + (begins[:1] if len(begins) == ROWS - 1 else [])
        if all(abs((a - b + W / 2) % W - W / 2) > 230 for a in new for row in beside for b in row):
            begins.append(new)
    return begins


def lay(library, seed=4):
    """The colour of the floor, and how it slopes down the picture."""
    r = np.random.default_rng(seed)
    begins = ends(np.random.default_rng(9))
    colour, slope, gap = np.zeros((H, W, 3)), np.zeros((H, W)), np.zeros((H, W))
    # Each has a tone of its own, and no two neighbours the same.
    tones = np.array([0.93, 1.05, 1.0, 0.95, 1.08, 0.97, 1.03, 0.91, 1.07, 0.96, 1.01, 0.93, 1.05, 0.98, 1.09, 0.94])
    order = r.permutation(len(library))
    y = np.arange(WIDE) + 0.5
    t = y / WIDE * 2 - 1  # From -1 at the upper edge to 1 at the lower one.
    side = np.minimum(y, y[::-1])
    for k, pick in enumerate(order):
        row, second = k // 2, k % 2
        begin = begins[row][second]
        long = (begins[row][1 - second] - begin) % W
        board = library[pick]
        along = r.integers(0, board.shape[1] - long + 1)
        part = board[4:-4, along : along + long][:: r.choice([-1, 1]), :: r.choice([-1, 1])]
        part, warm = part[..., None] ** BROWN, r.normal(0, 0.014)
        part *= tones[k] * COLOUR**2.2 * np.array([1 + warm, 1, 1 - warm]) / part.mean((0, 1))
        spot = np.ix_(np.arange(row * WIDE, (row + 1) * WIDE), (begin + np.arange(long)) % W)
        colour[spot] = part
        bent = r.normal(0.006, 0.005) * -t + r.normal(0, 0.0035)
        edge = 0.11 * (np.exp(-(((t + 1) * WIDE / 2 / 2.6) ** 2)) - np.exp(-(((1 - t) * WIDE / 2 / 2.6) ** 2)))
        slope[spot] = np.repeat(np.clip(bent + edge, -STEEP, STEEP)[:, None], long, 1)
        # The gap: how far each spot is from the nearest edge of its board.
        x = np.minimum(np.arange(long), np.arange(long)[::-1]) + 0.5
        shut = np.maximum(np.exp(-((side / 0.95) ** 2))[:, None], 0.85 * np.exp(-((x / 0.9) ** 2))[None])
        worn = np.maximum(np.exp(-((side / 5) ** 2))[:, None], np.exp(-((x / 4) ** 2))[None])
        gap[spot] = np.maximum(shut, 0.16 * worn)
    return colour * (1 - gap[..., None]) + np.array([0.05, 0.027, 0.014]) * gap[..., None], slope


if __name__ == '__main__':
    *scans, out, relief = sys.argv[1:]
    colour, slope = lay(boards(scans))
    np.save(relief, store(slope - slope.mean(), STEEP))
    colour = np.clip((colour[:, ::2] + colour[:, 1::2]) / 2, 0, 1)
    got = webp(out, colour ** (1 / 2.2), 80, '-sns', 30, mean=COLOUR)
    print('mean', np.round(got.mean((0, 1)) * 255, 2), 'spread', np.round(got.std((0, 1)) * 255, 1))
    print('dark', np.round(np.percentile(got, 4, (0, 1)) * 255), 'light', np.round(np.percentile(got, 96, (0, 1)) * 255))
