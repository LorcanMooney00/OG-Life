"""What all the textures are made with. Every tile is an array of rows from the top, and
goes on without a seam: noise and blur wrap round at its edges."""
import subprocess
import numpy as np
import OpenImageIO as oiio

LEVEL = 128 / 255  # A slope of nothing, and the mean of everything else.


def waves(h, w):
    """How many times each wave fits in a pixel: down, across, and either way."""
    down, across = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    return down, across, np.hypot(down, across)


def noise(h, w, seed, spectrum):
    """Noise of mean 0 and spread 1. `spectrum` says how strong each wave is."""
    r = np.random.default_rng(seed).normal(size=(h, w))
    a = np.fft.irfft2(np.fft.rfft2(r) * spectrum(*waves(h, w)), (h, w))
    a -= a.mean()
    return a / a.std()


def band(wide, spread=0.6):
    """Bumps of about so many pixels."""
    return lambda y, x, f: np.exp(-(np.log(np.maximum(f, 1e-9) * wide) ** 2) / (2 * spread**2))


def cloud(largest, slope=1.5, smallest=2):
    """Bumps of all sizes, the larger the higher, up to so many pixels."""
    return lambda y, x, f: np.where(f > 0, np.maximum(f, 1 / largest) ** -slope, 0) * np.exp(-((f * smallest) ** 2)) * (1 - np.exp(-((f * largest) ** 4)))


def drawn(long, wide, spread=0.6):
    """Lines that lie across the tile, so long and so wide."""
    return lambda y, x, f: np.exp(-((x * long) ** 2) * 2) * np.exp(-(np.log(np.maximum(abs(y), 1e-9) * wide) ** 2) / (2 * spread**2))


def blur(a, size, along=None):
    """Softens by so many pixels, or by another number of them along the rows."""
    y, x, _ = waves(*a.shape[:2])
    k = np.exp(-2 * np.pi**2 * ((y * size) ** 2 + (x * (size if along is None else along)) ** 2))
    if a.ndim == 3:
        return np.dstack([blur(a[..., i], size, along) for i in range(a.shape[2])])
    return np.fft.irfft2(np.fft.rfft2(a) * k, a.shape)


def slopes(height):
    """How fast a height rises to the right and downwards, for heights in pixels."""
    right = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    down = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    return right, down


def store(slope, most):
    """A slope as the shader reads it: 128 is level, 1 or 255 is as steep as `most`."""
    return (np.clip(slope / most, -1, 1) * 127 + 128) / 255


def evened(a, size, most):
    """The same strength everywhere, and nothing that sticks out, so that no spot of it is
    known again where the tile repeats."""
    a = np.tanh(a / np.sqrt(blur(a * a, size)) / most)
    return a / a.std()


def calmed(a, sizes, most):
    """The same for one size of bump after the other, as a strong one between many faint
    ones is seen at once. Each size keeps the strength it had."""
    out, rest = 0, a - blur(a, sizes[-1])
    for size in sizes[:-1]:
        fine = rest - blur(rest, size)
        out, rest = out + evened(fine, 5 * size, most) * fine.std(), rest - fine
    return out + evened(rest, 3 * sizes[-1], most) * rest.std()


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def read(path):
    b = oiio.ImageBuf(str(path))
    a = b.get_pixels(oiio.FLOAT)
    if b.has_error:
        raise OSError(b.geterror())
    return np.asarray(a, np.float32)


def write(path, a):
    a = np.asarray(a, np.float32)
    if a.ndim == 2:
        a = np.dstack([a] * 3)
    o = oiio.ImageBuf(oiio.ImageSpec(a.shape[1], a.shape[0], 3, oiio.UINT8))
    o.set_pixels(oiio.ROI(), np.ascontiguousarray(np.clip(a, 0, 1)))
    if not o.write(str(path)):
        raise OSError(o.geterror())


def resized(a, h, w):
    b = oiio.ImageBuf(np.ascontiguousarray(a, np.float32))
    return oiio.ImageBufAlgo.resize(b, filtername='lanczos3', roi=oiio.ROI(0, w, 0, h, 0, 1, 0, b.nchannels)).get_pixels(oiio.FLOAT)


def webp(path, a, quality, *more, mean=None, tries=4):
    """Packs a tile, and corrects it until its mean is right in the finished file as well."""
    a, off = np.asarray(a, np.float64), 0
    raw = str(path) + '.png'
    want = a.mean((0, 1)) if mean is None else np.broadcast_to(np.asarray(mean, float), 3)
    a = a + want - a.mean((0, 1))
    for _ in range(tries):
        write(raw, a + off)
        subprocess.run(['cwebp', '-quiet', '-q', str(quality), '-m', '6', '-sharp_yuv', *map(str, more), raw, '-o', str(path)], check=True)
        got = unpacked(path)
        miss = want - got.mean((0, 1))
        if abs(miss).max() < 0.1 / 255:
            break
        off = off + miss
    subprocess.run(['rm', raw], check=True)
    return got


def unpacked(path):
    raw = str(path) + '.out.png'
    subprocess.run(['dwebp', '-quiet', str(path), '-o', raw], check=True)
    a = np.asarray(read(raw), np.float64)
    subprocess.run(['rm', raw], check=True)
    return a[..., :3]
