"""The plaster of the wall: plaster.py <scan of the grain> <out.webp>

It is trowelled here, stroke over stroke. Each one draws what lies under the blade flat,
drags the sand along in fine lines, and leaves a soft edge. The grain comes from a scan."""
import sys
from tile import *

N = 1024
METRES = 0.75
PIXEL = METRES * 1000 / N  # One pixel in millimetres, which heights are in as well.
GRID = 15  # So many strokes each way, one in every part, or some spots would stand out.
STEEP = 0.25  # The steepest slope there is room for.


class Stroke:
    """One sweep of the trowel, over a part of the tile that wraps round."""

    def __init__(self, r, at):
        # Mostly a sweep upwards to the right, as an arm does it, with the odd one across.
        way = np.radians(r.normal(-30, 22) + (90 if r.random() < 0.14 else 0))
        bow = r.uniform(420, 1300) * r.choice([-1, 1], p=[0.75, 0.25])
        self.long, self.wide = r.uniform(120, 230), r.uniform(48, 88)
        y, x = np.mgrid[0:N, 0:N].astype(float)
        dx = (x - at[0] + N / 2) % N - N / 2
        dy = (y - at[1] + N / 2) % N - N / 2
        a, b = dx * np.cos(way) + dy * np.sin(way), dy * np.cos(way) - dx * np.sin(way)
        side = np.sign(bow)
        self.s = abs(bow) * np.arctan2(a, abs(bow) - side * b)  # How far along it a spot is,
        self.t = side * (abs(bow) - np.hypot(a, side * b - abs(bow)))  # and how far aside.

    def along(self, r, points, n):
        """Something that changes on the way, given at so many points of it."""
        return np.interp(self.s, np.linspace(-self.long, self.long, n), points(n))

    def lines(self, r, many, changes):
        """Fine lines that go along with the blade, and come and go."""
        line = r.normal(size=(changes + 1, many + 1)) * r.random((changes + 1, many + 1)) ** 1.5
        u = np.clip((self.t / self.wide / 1.15 + 1) / 2, 0, 0.9999) * many
        v = np.clip((self.s / self.long + 1) / 2, 0, 0.9999) * changes
        i, j = u.astype(int), v.astype(int)
        u, v = smooth(u - i, 0, 1), smooth(v - j, 0, 1)
        return (line[j, i] * (1 - u) + line[j, i + 1] * u) * (1 - v) + (line[j + 1, i] * (1 - u) + line[j + 1, i + 1] * u) * v


def trowelled(seed=11):
    """The height of the wall in millimetres, and how much each spot was polished."""
    r = np.random.default_rng(seed)
    height = 0.5 * noise(N, N, seed, cloud(260, 1.7, 14))
    polish = np.zeros((N, N))
    for i in r.permutation(GRID * GRID):
        k = Stroke(r, (np.array(divmod(i, GRID)) + r.random(2)) * N / GRID)
        edge = k.wide + 4 * k.along(r, lambda n: r.normal(size=n), 12)
        inside = smooth(edge - abs(k.t), -r.uniform(4, 16), r.uniform(8, 26))
        inside *= smooth(k.long - abs(k.s), 0, r.uniform(50, 150)) * r.uniform(0.45, 0.85)
        # The blade is flat, but nobody holds it quite level.
        flat = 0.72 * blur(height, 40) + r.normal(0, 0.008) * k.t + r.normal(0, 0.003) * k.s
        flat += 0.03 * k.lines(r, 20, 4) + 0.016 * k.lines(r, 70, 7)
        height += (flat - height) * inside
        polish += (r.normal(0, 1) - polish) * inside
        # What it pushes aside stays along one edge, here and there.
        t = k.t * r.choice([-1, 1]) - edge
        ridge = np.exp(-((t / np.where(t > 0, r.uniform(2, 4), r.uniform(5, 11))) ** 2)) * smooth(k.long - abs(k.s), 0, 60)
        height += ridge * np.clip(k.along(r, lambda n: r.normal(0.1, 0.8, n), 16), 0, 1.5) * r.uniform(0.02, 0.07)
    return height, polish


def grain(path, size):
    """What is finest in the scan, evened out so that no spot of it stands out."""
    a = read(path)[..., :3] * 2 - 1
    n = round(3000 / PIXEL)  # The scan is of 3 metres.
    a = resized(a, n, n)
    right, down = -a[..., 0] / np.maximum(a[..., 2], 0.2), a[..., 1] / np.maximum(a[..., 2], 0.2)
    over, top, left = 220, 1500, 260
    k = np.linspace(0, np.pi / 2, over)
    out = []
    for s in (right, down):
        s = s[top : top + N + over, left : left + N + over]
        s = s - blur(s, 14)
        s = np.clip(s / np.sqrt(blur(s * s, 60)), -3, 3)
        # Laid over itself at its ends. Noise keeps its strength like this.
        s = np.hstack([s[:, :over] * np.sin(k) + s[:, N:] * np.cos(k), s[:, over:N]])
        s = np.vstack([s[:over] * np.sin(k)[:, None] + s[N:] * np.cos(k)[:, None], s[over:N]])
        out.append(s * size / s.std())
    return out


if __name__ == '__main__':
    scan, out = sys.argv[1:]
    height, polish = trowelled()
    height -= blur(height, 90)
    right, down = slopes(height / PIXEL)
    print('trowelled', right.std(), down.std(), abs(right).max(), abs(down).max())
    fine = grain(scan, 0.026)
    rough = 1 + 0.25 * np.clip(polish - blur(polish, 90), -1.5, 1.5)  # Polished spots have less of it.
    right, down = right + fine[0] * rough, down + fine[1] * rough
    tone = (polish - blur(polish, 90)) + 0.9 * height / height.std() + 0.35 * noise(N, N, 5, band(9))
    a = np.dstack([store(right, STEEP), store(down, STEEP), LEVEL + 0.07 * tone / tone.std()])
    got = webp(out, a, 74, '-sns', 0, '-f', 0, mean=LEVEL)
    print('mean', got.mean((0, 1)) * 255, 'spread', got.std((0, 1)) * 255)
