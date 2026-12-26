"""Packs the room of around.py: around_pack.py <room.exr> <out.webp>

One picture holds it four times, one under the other: as a surface of roughness 0, 1/3,
2/3 and 1 sees it. The last one is all the soft light that falls on something matt, so the
lamp is not in it, as the shader works that out itself. Across is the way round, with the
reader in the middle and the right of the wall on the right, and down is from the ceiling
to the floor. A number c stands for 12 c^3 of light."""
import sys
from tile import *

H, W = 128, 256
MOST = 12
ROUGH = [0, 1 / 3, 2 / 3, 1]
LAMP = np.array([-0.5, 0.62, 0.86]) / np.linalg.norm([-0.5, 0.62, 0.86])


def ways(h, w):
    """Which way each spot of the picture is: right, up and to the reader."""
    round_ = ((np.arange(w) + 0.5) / w - 0.5) * 2 * np.pi
    down = (np.arange(h) + 0.5) / h * np.pi
    a, b = np.meshgrid(round_, down)
    return np.dstack([np.sin(a) * np.sin(b), np.cos(b), np.cos(a) * np.sin(b)]).astype(np.float32), np.sin(b).astype(np.float32)


def seen(light, rough):
    """What a surface sees that spreads its reflection by so much (GGX, looked at from
    straight in front)."""
    way, size = ways(*light.shape[:2])
    to, _ = ways(H, W)
    l, c = way.reshape(-1, 3), (light * size[..., None]).reshape(-1, 3).astype(np.float32)
    size = size.ravel()
    a2 = np.float32(rough**4)
    out = np.empty((H * W, 3), np.float32)
    for i in range(0, H * W, 1024):
        nl = to.reshape(-1, 3)[i : i + 1024] @ l.T
        nh2 = (1 + nl) / 2  # The normal, the reader and the way to look are all one here.
        k = np.maximum(nl, 0) / (nh2 * (a2 - 1) + 1) ** 2
        out[i : i + 1024] = (k @ c) / (k @ size)[:, None]
    return out.reshape(H, W, 3)


def without_lamp(light):
    """The ceiling and the walls keep the light that they have from it."""
    toward = ways(*light.shape[:2])[0] @ LAMP.astype(np.float32)
    there, near = toward > np.cos(np.radians(13)), (toward > np.cos(np.radians(20))) & (toward < np.cos(np.radians(14)))
    return np.where(there[..., None], np.median(light[near], 0), light)


if __name__ == '__main__':
    room, out = sys.argv[1:]
    light = np.maximum(read(room)[..., :3], 0)
    print('light at most', light.max(), 'mean', light.mean((0, 1)))
    smaller = lambda a: a.reshape(H, a.shape[0] // H, W, a.shape[1] // W, 3).mean((1, 3))
    parts = []
    for rough in ROUGH:
        a = seen(light, 0.14) if rough == 0 else seen(smaller(light if rough < 1 else without_lamp(light)), rough)
        print(f'at {rough:.2f}: most', a.max(), 'towards the reader', a[H // 2, W // 2], 'up', a[2, W // 2])
        parts.append(a)
    a = (np.clip(np.vstack(parts), 0, MOST) / MOST) ** (1 / 3)
    write(str(out) + '.png', a)
    subprocess.run(['cwebp', '-quiet', '-q', '99', '-m', '6', '-sharp_yuv', '-sns', '0', '-f', '0', str(out) + '.png', '-o', str(out)], check=True)
    subprocess.run(['rm', str(out) + '.png'], check=True)
    b = unpacked(out)
    print('off by', abs(b - a).mean() * 255, 'at most', abs(b - a).max() * 255)
