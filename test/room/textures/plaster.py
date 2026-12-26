"""The plaster of the wall: plaster.py <scan of the grain> <out.webp>

Red and green are what one sees from close by: the grain, which comes from a scan, and the
traces of a trowel, stroke over stroke. All of it is small and even, for it repeats often.
Blue is soft clouds, for how light the wall is. They are read far larger than the rest."""
import sys
from tile import *

N = 1024
METRES = 0.75
PIXEL = METRES * 1000 / N  # One pixel in millimetres, which heights are in as well.
GRID = 26  # So many strokes each way, one in every part, or some spots would stand out,
LAYERS = 5  # and so often all over again, until none of them is left whole.
STEEP = 0.25  # The steepest slope there is room for.


class Stroke:
    """One sweep of the trowel, over a part of the tile that wraps round."""

    def __init__(self, r, at):
        # Mostly a sweep upwards to the right, as an arm does it, with the odd one across.
        way = np.radians(r.normal(-30, 30) + (90 if r.random() < 0.2 else 0))
        bow = r.uniform(260, 900) * r.choice([-1, 1], p=[0.7, 0.3])
        self.long, self.wide = r.uniform(60, 120), r.uniform(22, 42)
        far = int(self.long + 40)
        y, x = np.mgrid[-far : far + 1, -far : far + 1].astype(float)
        self.spot = np.ix_((int(at[1]) + y[:, 0].astype(int)) % N, (int(at[0]) + x[0].astype(int)) % N)
        a, b = x * np.cos(way) + y * np.sin(way), y * np.cos(way) - x * np.sin(way)
        side = np.sign(bow)
        self.s = abs(bow) * np.arctan2(a, abs(bow) - side * b)  # How far along it a spot is,
        self.t = side * (abs(bow) - np.hypot(a, side * b - abs(bow)))  # and how far aside.

    def along(self, points):
        """Something that changes on the way, given at some points of it."""
        return np.interp(self.s, np.linspace(-self.long, self.long, len(points)), points)

    def lines(self, r, many, changes):
        """Fine lines that go along with the blade, and come and go."""
        line = r.normal(size=(changes + 1, many + 1)) * r.random((changes + 1, many + 1)) ** 1.5
        u = np.clip((self.t / self.wide / 1.15 + 1) / 2, 0, 0.9999) * many
        v = np.clip((self.s / self.long + 1) / 2, 0, 0.9999) * changes
        i, j = u.astype(int), v.astype(int)
        u, v = smooth(u - i, 0, 1), smooth(v - j, 0, 1)
        return (line[j, i] * (1 - u) + line[j, i + 1] * u) * (1 - v) + (line[j + 1, i] * (1 - u) + line[j + 1, i + 1] * u) * v

    def plane(self, height, part):
        """How the blade lies on what is under it."""
        on = np.stack([np.ones_like(self.s), self.s, self.t], -1).reshape(-1, 3)
        w = part.reshape(-1, 1)
        fit = np.linalg.solve(on.T @ (on * w) + np.eye(3) * 1e-6, on.T @ (height.reshape(-1, 1) * w))
        return (on @ fit).reshape(height.shape)


def trowelled(seed=11):
    """The height of the wall in millimetres."""
    r = np.random.default_rng(seed)
    height = 0.3 * noise(N, N, seed, cloud(170, 1.7, 14))
    for i in np.concatenate([r.permutation(GRID * GRID) for _ in range(LAYERS)]):
        k = Stroke(r, (np.array(divmod(i, GRID)) + r.random(2)) * N / GRID)
        h = height[k.spot]
        edge = k.wide + 3 * k.along(r.normal(size=12))
        inside = smooth(edge - abs(k.t), -r.uniform(3, 12), r.uniform(6, 20))
        inside *= smooth(k.long - abs(k.s), 0, r.uniform(30, 70)) * r.uniform(0.45, 0.85)
        # The blade is flat, but nobody holds it quite level.
        flat = k.plane(h, inside) + r.normal(0, 0.0035) * k.t
        flat += 0.012 * k.lines(r, 14, 4) + 0.008 * k.lines(r, 44, 7)
        h = h + (flat - h) * inside
        # What it pushes aside stays along one edge, here and there.
        t = k.t * r.choice([-1, 1]) - edge
        ridge = np.exp(-((t / np.where(t > 0, r.uniform(2, 4), r.uniform(4, 9))) ** 2)) * smooth(k.long - abs(k.s), 0, 50)
        height[k.spot] = h + ridge * np.clip(k.along(r.normal(0.1, 0.8, 16)), 0, 1.2) * r.uniform(0.008, 0.03)
    return height


def grain(path):
    """What is finest in the scan: how it slopes to the right and downwards."""
    a = read(path)[..., :3] * 2 - 1
    n = round(3000 / PIXEL)  # The scan is of 3 metres.
    a = resized(a, n, n)
    over, top, left = 220, 1500, 260
    k = np.linspace(0, np.pi / 2, over)
    for s in (-a[..., 0], a[..., 1]):
        s = (s / np.maximum(a[..., 2], 0.2))[top : top + N + over, left : left + N + over]
        s = evened(s - blur(s, 14), 60, 2.4)
        # Laid over itself at its ends. Noise keeps its strength like this.
        s = np.hstack([s[:, :over] * np.sin(k) + s[:, N:] * np.cos(k), s[:, over:N]])
        yield np.vstack([s[:over] * np.sin(k)[:, None] + s[N:] * np.cos(k)[:, None], s[over:N]])


def clouds(seed=5):
    """Wider than they are high, and as light at one end of the tile as at the other."""
    return noise(N, N, seed, lambda y, x, f: cloud(N / 4, 2, 6)(y, x * 1.35, np.hypot(y, x * 1.35)))


if __name__ == '__main__':
    scan, out = sys.argv[1:]
    a = []
    for trowel, fine in zip(slopes(trowelled()), grain(scan)):
        trowel = calmed(trowel, (1.5, 3, 6, 12, 26), 1.1)
        a.append(store(0.011 * trowel / trowel.std() + 0.026 * fine, STEEP))
    a.append(LEVEL + 0.11 * np.clip(clouds(), -2.4, 2.4))
    got = webp(out, np.dstack(a), 68, '-sns', 0, '-f', 0, mean=LEVEL)
    print('mean', got.mean((0, 1)) * 255, 'spread', got.std((0, 1)) * 255)
