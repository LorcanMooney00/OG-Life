"""What else there is to know of the floor: wear.py <relief.npy from oak.py> <out.webp>

Green is how dull the varnish has become. Where people walk it is duller, in long soft
patches, with fine scratches from their shoes. It is laid at another size than the boards,
so that the two never repeat together. Red is how the boards slope across, and that lies
just like them. A lossy picture would mix these two up, so this one is not."""
import sys
from tile import *

N = 512
METRES = 3.3


def scratched(seed=14, many=520):
    r = np.random.default_rng(seed)
    a = np.zeros((N, N))
    for _ in range(many):
        long, way, bow = r.uniform(8, 60), r.normal(0.25, 0.9), r.normal(0, 0.006)
        n = int(long * 2)
        s = np.linspace(-long / 2, long / 2, n)
        turn = way + bow * s
        x, y = r.uniform(0, N) + np.cumsum(np.cos(turn)) / 2, r.uniform(0, N) + np.cumsum(np.sin(turn)) / 2
        much = r.random() ** 2 * np.sin(np.linspace(0, np.pi, n))
        i, j = np.floor(y).astype(int), np.floor(x).astype(int)
        for di in (0, 1):
            for dj in (0, 1):
                k = (1 - abs(y - i - di)) * (1 - abs(x - j - dj))
                np.add.at(a, ((i + di) % N, (j + dj) % N), k * much / 2)
    return a


if __name__ == '__main__':
    relief, out = sys.argv[1:]
    walked = noise(N, N, 2, lambda y, x, f: cloud(170, 1.6, 14)(y, x * 1.7, np.hypot(y, x * 1.7)))
    lines = np.minimum(scratched(), 0.8)
    a = np.clip(walked, -2.2, 2.2) + 0.9 * (lines / lines.std() * 0.4) * smooth(walked, -1.2, 1)
    a = a - blur(a, 150)
    a = LEVEL + 0.12 * a / a.std()
    # In steps of 4, which nobody sees in a gloss and which pack far better.
    a = (np.round((a * 255 - 128) / 4) * 4 + 128) / 255
    red = np.load(relief)
    red = red.reshape(N, red.shape[0] // N, N, red.shape[1] // N).mean((1, 3))
    write(out + '.png', np.dstack([red, a, np.full_like(a, LEVEL)]))
    subprocess.run(['cwebp', '-quiet', '-lossless', '-z', '9', out + '.png', '-o', out], check=True)
    subprocess.run(['rm', out + '.png'], check=True)
    got = unpacked(out)
    print('mean', got.mean((0, 1)) * 255, 'spread', got.std((0, 1)) * 255)
