"""Lights a tile like the scene does (light/lamp.ts and light/tone.ts), for a quick look:
lit.py <tile.webp> <plaster|paint|enamel> <out.png> [light|dark]
On the left it is as close as it gets, on the right so far away that it repeats 5 x 3 times."""
import sys
from tile import *

LAMP = np.array([-0.5, 0.62, 0.86]) / np.linalg.norm([-0.5, 0.62, 0.86])
INPUT = np.array([[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]])
OUTPUT = np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]])
REACH, LUMA = np.array([1.36, 1.32, 1.12]), np.array([0.2126, 0.7152, 0.0722])


def grade(c):
    """From linear light to the screen, as film would keep it."""
    v = c @ (INPUT * 0.86 / REACH[:, None]).T
    v = v * (v + 0.25) / (v * (0.983729 * v + 0.432951) + 0.238081)
    grey = LUMA @ (OUTPUT * REACH)
    c = np.minimum(v @ (REACH * (grey + (OUTPUT - grey) * 1.1)).T, [1, 0.935, 0.84])
    return np.maximum(c, 0) ** (1 / 2.2)


def colour(hex_):
    return (np.array([int(hex_[i : i + 2], 16) for i in (1, 3, 5)]) / 255) ** 2.2


def lit(base, right, down, look='light', pool=None):
    """Light on something that faces the reader. Slopes go to the right and downwards."""
    n = np.dstack([-right, down, np.ones_like(right)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    fall = 1 if pool is None else pool[..., None]
    room, lamp = (0.34, 0.62) if look == 'light' else (0.12, 0.42)
    bulb = np.array([1, 0.8167, 0.5833]) if look == 'dark' else np.array([1, 0.9, 0.76])
    direct = np.maximum(n @ LAMP, 0)[..., None] * 0.72 / LAMP[2]
    sky = np.array([1, 0.8163, 0.6735]) if look == 'dark' else np.array([1, 0.95, 0.88])
    return base * (sky * room + 1.2 * lamp * fall * bulb * direct)


WALL = {'light': colour('#d6ccbc'), 'dark': colour('#8f8475')}
STEEP = {'plaster': 0.25, 'paint': 0.12, 'enamel': 0.02}
TONE = {'plaster': 0.3, 'paint': 0.16, 'enamel': 0.2}


def surface(a, kind, look, deep=1):
    right, down = ((a[..., i] * 255 - 128) / 127 * STEEP[kind] * deep for i in (0, 1))
    base = WALL[look] * (1 + TONE[kind] * (a[..., 2:3] - LEVEL))
    return base, right, down


def pooled(h, w):
    y, x = np.mgrid[0:h, 0:w].astype(float)
    return 0.45 + 0.75 * np.exp(-(((x / w - 0.34) / 0.6) ** 2) - ((y / h - 0.3) / 0.7) ** 2)


if __name__ == '__main__':
    tile, kind, out = sys.argv[1:4]
    look = sys.argv[4] if len(sys.argv) > 4 else 'light'
    a = unpacked(tile)
    h, w = a.shape[:2]
    close = np.tile(a, (2, 2, 1))[: 900, : 900]
    # From far, a mip level says what is left of it.
    small = a.reshape(h // 4, 4, w // 4, 4, -1).mean((1, 3))
    far = np.tile(small, (4, 6, 1))[: 900, : 1280]
    pics = []
    for part in (close, far):
        base, right, down = surface(part, kind, look)
        pics.append(grade(lit(base, right, down, look, pooled(*part.shape[:2]))))
    write(out, np.hstack([pics[0], np.ones((900, 8, 3)), pics[1]]))
