"""The room behind the reader, as things see it that shine: around.py <day|evening> <out.webp>

A few large soft lights on a plain ground, which is all that a surface needs to look
polished. The numbers in here are those that day.webp and evening.webp were made with.
They are the first ones of the brass, which has been fitted once more since: the ones of
the app now are in src/scene/whiteboard/behind.ts. Paint, pens and enamel show these so
softly that the two need not agree. The two tones of the enamel and the evening tone of
the panelling were measured with these pictures, and would change with new ones.

One picture holds it four times, one under the other: as a surface of roughness 0, 1/3,
2/3 and 1 sees it. Across is the way round, with the reader in the middle and the right of
the wall on the right, and down is from the ceiling to the floor. A number c stands for
12 c^3 of light."""
import sys
from tile import *

H, W = 128, 256
MOST = 12
ROUGH = [0, 1 / 3, 2 / 3, 1]

# As baked, not as the app has them now, see above. What is above, below and behind the
# wall, then each light: how far to the right and up it is from straight to the reader, in
# degrees, how large to each side, how soft, and its colour.
ROOMS = {
    'day': dict(
        plain=[(0.74, 0.73, 0.71), (0.30, 0.23, 0.16), (0.3, 0.3, 0.3)],
        lights=[
            ((-57, 17), (26, 15), 1.5, (2.0, 1.94, 1.84)),  # A window on the left,
            ((60, 21), (21, 19), 1.5, (2.6, 2.7, 2.8)),  # a wider one on the right,
            ((0, 76), (60, 9), 5, (0.5, 0.48, 0.46)),  # the ceiling,
            ((-15, -40), (60, 16), 8, (0.1, 0.07, 0.045)),  # and the floor.
        ],
    ),
    'evening': dict(
        plain=[(0.025, 0.026, 0.028), (0.015, 0.012, 0.010), (0.03, 0.03, 0.03)],
        lights=[
            ((-21, 28), (9, 6.5), 2, (11, 8.4, 5.1)),  # The lamp,
            ((60, 18), (20, 16), 2, (2.0, 1.44, 0.88)),  # another one on the right,
            ((0, 71), (50, 6), 2, (1.6, 1.28, 0.96)),  # the ceiling,
            ((-20, -26), (28, 8), 3, (0.24, 0.16, 0.10)),  # and the floor.
        ],
    ),
}


def ways(h, w):
    """Which way each spot of the picture is, to the right and up, in degrees."""
    return np.meshgrid(((np.arange(w) + 0.5) / w - 0.5) * 360, 90 - (np.arange(h) + 0.5) / h * 180)


def step(x):
    """From 0 far below nothing to 1 far above it."""
    return 1 / (1 + np.exp(-np.clip(x, -60, 60)))


def room(look, h, w):
    side, up = ways(h, w)
    above, below, behind = (np.array(c) for c in ROOMS[look]['plain'])
    high, front = step(up / 9)[..., None], step((100 - abs(side)) / 12)[..., None]
    light = (above * high + below * (1 - high)) * front + behind * (1 - front)
    for (at, over), (wide, tall), soft, color in ROOMS[look]['lights']:
        part = step((wide - abs(side - at)) / soft) * step((tall - abs(up - over)) / soft)
        light = light + part[..., None] * np.array(color)
    return light


def rays(h, w):
    side, up = (np.radians(a) for a in ways(h, w))
    return np.dstack([np.sin(side) * np.cos(up), np.sin(up), np.cos(side) * np.cos(up)]).reshape(-1, 3).astype(np.float32), np.cos(up).ravel().astype(np.float32)


def seen(light, rough, to=None):
    """What a surface sees along each ray that spreads it by so much (GGX, looked at from
    straight in front, so the ray, the reader and the way it faces are all one)."""
    way, size = rays(*light.shape[:2])
    to = rays(H, W)[0] if to is None else to
    c, a2, out = (light.reshape(-1, 3) * size[:, None]).astype(np.float32), np.float32(rough**4), []
    for i in range(0, len(to), 1024):
        cos = to[i : i + 1024] @ way.T
        k = np.maximum(cos, 0) / ((1 + cos) / 2 * (a2 - 1) + 1) ** 2
        out.append((k @ c) / (k @ size)[:, None])
    return np.concatenate(out)


if __name__ == '__main__':
    look, out = sys.argv[1:]
    # Finely enough for each: a rough surface sees no edges.
    parts = [room(look, H * 8, W * 8).reshape(H, 8, W, 8, 3).mean((1, 3))]
    parts += [seen(room(look, H * 2, W * 2), rough).reshape(H, W, 3) for rough in ROUGH[1:]]
    a = (np.vstack(parts) / MOST) ** (1 / 3)
    write(str(out) + '.png', a)
    subprocess.run(['cwebp', '-quiet', '-lossless', '-z', '9', str(out) + '.png', '-o', str(out)], check=True)
    subprocess.run(['rm', str(out) + '.png'], check=True)
    b = unpacked(out)
    print('off by', abs(b - a).mean() * 255, 'at most', abs(b - a).max() * 255)
    for rough, part in zip(ROUGH, parts):
        print(f'at {rough:.2f}: most', np.round(part.max((0, 1)), 3), 'towards the reader', np.round(part[H // 2 - 1 : H // 2 + 1, W // 2 - 1 : W // 2 + 1].mean((0, 1)), 3))
