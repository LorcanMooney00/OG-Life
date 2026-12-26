"""Takes one picture of the whiteboard. make.sh runs this for each of them:
Blender --background --python shoot.py -- <which> <light|dark> <samples> <scale> <folder>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stuff import *
import board as B
import pens as P
import mathutils

what, mode, samples, scale, OUT = sys.argv[sys.argv.index('--') + 1:]
samples, scale, dark = int(samples), float(scale), mode == 'dark'
s = start(samples)
M = B.materials(dark, 0.42 if dark and what in ('front', 'angle') else 1)

DAY = dict(sky=((0.70, 0.68, 0.64), (0.27, 0.23, 0.18), (0.40, 0.38, 0.35)), lamps=[(-50, 30, 20, 20, 3, 5.0, (1, 0.97, 0.92)), (55, 38, 12, 9, 3, 3.0, (1, 0.86, 0.68))])
NIGHT = dict(sky=((0.034, 0.037, 0.043), (0.013, 0.013, 0.014), (0.018, 0.019, 0.021)), lamps=[(-42, 36, 11, 11, 3, 4.4, (1, 0.90, 0.78)), (50, 15, 9, 22, 3, 0.5, (0.72, 0.84, 1))])
WINDOW = [(-7.5, 12, 2.6, 20, 0.8, 1.5, (1, 0.97, 0.92)), (-1.2, 12, 2.6, 20, 0.8, 1.3, (1, 0.97, 0.92))]
LAMP = [(-6.5, 14, 2.2, 5, 1.8, 0.85, (1, 0.90, 0.76)), (4.6, 5, 2.0, 15, 0.7, 0.13, (0.62, 0.76, 1)), (9.6, 5, 2.0, 15, 0.7, 0.11, (0.62, 0.76, 1))]
if what == 'front' and not dark:
    WINDOW = [(a, e, w, h, soft, 2.0, c) for a, e, w, h, soft, _, c in WINDOW]
if what == 'angle':  # What the surface shows of the room to somebody on its right.
    WINDOW = [(a, 10, 2.2, 22, 0.9, 4.5, (1, 0.97, 0.92)) for a in (31, 37)]
    LAMP = [(33, 8, 2.4, 5, 1.8, 1.4, (1, 0.90, 0.76)), (44, 5, 2, 15, 0.8, 0.3, (0.62, 0.76, 1))]
look = NIGHT if dark else DAY
light(look['lamps'] + (LAMP if dark else WINDOW), look['sky'])


CLIP = 68  # how far the clips are from the ends of the board


def whole(w, h, floor, depth):
    B.frame(M, w, h)
    for sx in (-1, 1):
        for sz in (-1, 1):
            B.corner(M, sx * w / 2, sz * h / 2, -sx, -sz)
        B.clip(M, sx * (w / 2 - CLIP), h / 2)
    z = -h / 2 - 1
    B.tray(M, w - 8, z)
    # As they lie on a phone, where the columns are 358 from each other.
    lay(z, 'middle')
    lay(z, 'blue', -358)
    lay(z, 'black', 358)
    B.room(M, floor, depth)


def lay(z, which, x=0):
    """Puts something down on a tray at `z`, as somebody does who has just used it."""
    if which == 'middle':
        P.pen(M, 'green', (x - 88, -20.5, z - 3.4), 6.5, 'right', up=20, clip=66)
        P.pen(M, 'red', (x - 8, -16.5, z - 3.3), -4.5, 'left', up=27, clip=38)
        P.eraser(M, (x + 84, -18.8, z - 3.4), 2)
    elif which == 'black':
        P.pen(M, 'ink', (x, -18.5, z - 3.3), -5.5, 'right', up=16, clip=84)
    else:
        P.pen(M, 'blue', (x, -17.5, z - 3.3), 7.5, 'left', up=30, clip=55)


def flat(x, up, tilt, scale):
    """Looks at x[0]..x[1] and up[0]..up[1] with no perspective, from `tilt` degrees above."""
    a, (w, h) = math.radians(tilt), (x[1] - x[0], up[1] - up[0])
    u = (up[0] + up[1]) / 2
    far = 3000
    camera(((x[0] + x[1]) / 2, u * math.sin(a) - far * math.cos(a), u * math.cos(a) + far * math.sin(a)), (90 - tilt, 0, 0), ortho=max(w, h))
    return round(w * scale), round(h * scale)


def catches(*names):
    for o in bpy.data.objects:
        if o.name.split('.')[0] in names:
            o.is_shadow_catcher = True


W, H, TILT = 300, 400, 24
FOOT = -H / 2 * math.cos(math.radians(TILT))  # the lower edge of the frame, as seen from above
# For each part: from where to where across, and from where to where up.
PARTS = {
    'top': ((-W / 2 - 4, W / 2 + 4), (H / 2 - 36, H / 2 + 16), 0),
    'foot': ((-W / 2 - 4, W / 2 + 4), (FOOT - 26, FOOT + 30), TILT),
    'left': ((-W / 2 - 4, -W / 2 + 22), (-5, 5), 0),
    'right': ((W / 2 - 22, W / 2 + 4), (-5, 5), 0),
}


def part(name):
    s.view_settings.exposure = 0.6 if dark else 0
    B.frame(M, W, H)
    catches('surface')
    if name in ('top', 'foot'):
        for sx in (-1, 1):
            for sz in (-1, 1):
                B.corner(M, sx * W / 2, sz * H / 2, -sx, -sz)
        B.tray(M, W, -H / 2 - 1)
    if name == 'top':
        for sx in (-1, 1):
            B.clip(M, sx * (W / 2 - CLIP), H / 2)
        mesh('plaster', [(-900, B.BACK, -900), (900, B.BACK, -900), (900, B.BACK, 900), (-900, B.BACK, 900)], [(0, 1, 2, 3)], M['wall'], smooth=False)
        catches('plaster')
    x, up, tilt = PARTS[name]
    path = f'{OUT}/{name}-{mode}.png'
    shoot(path, *flat(x, up, tilt, scale))
    # The shadow on the surface goes on a little further than the picture.
    fade(path, 8 * scale, {'top': 'bottom', 'foot': 'top', 'left': 'right', 'right': 'left'}[name])
    if name in ('left', 'right'):
        # It is repeated all the way down, so no two rows of it may differ.
        a = pixels(path)
        a[..., :3] *= a[..., 3:]
        a[:] = a.mean(0)
        a[..., :3] /= np.maximum(a[..., 3:], 1e-6)
        save(path, a)
    if name == 'top':
        # Of the shadow on the wall only what the clips cast. The board's own is not in here,
        # as it goes on around the whole board.
        a = pixels(path)
        y = np.arange(a.shape[0])[:, None] / scale + up[0]
        x_ = (np.arange(a.shape[1])[None] + 0.5) / scale + x[0]
        near = np.clip((30 - abs(abs(x_ + 2) - (W / 2 - CLIP))) / 14, 0, 1)
        beyond = (abs(x_) > W / 2 + 1.4) | (y > H / 2 + 1.4)
        a[..., 3] *= np.where(beyond, 1.5 * near * np.clip((H / 2 + 16 - y) / 2, 0, 1), 1)
        a[..., 3] = np.minimum(a[..., 3], 1)
        save(path, a)
    if name == 'top' and dark:
        # Where the lamp shines on it. This part stretches, so that is always as far along the board.
        a = pixels(path)
        end = round(100 * scale)
        x = (np.arange(a.shape[1]) - end) / (a.shape[1] - 2 * end)
        a[..., :3] *= (1 + 0.75 * np.exp(-(((x - 0.38) / 0.14) ** 2)))[None, :, None]
        save(path, a)


def things(name):
    """What lies on the tray, on a piece of that tray: metal shows a pen in more ways than
    a shadow. Its ends fade, so that it goes over into the tray that it is laid on."""
    z = -H / 2 - 1
    s.view_settings.exposure = 0.6 if dark else 0
    B.frame(M, 900, H)
    B.tray(M, 900, z)
    catches('surface')
    lay(z, name)
    x = (-142, 142) if name == 'middle' else (-55, 55)
    path = f'{OUT}/{name}-{mode}.png'
    shoot(path, *flat(x, PARTS['foot'][1], TILT, scale))
    a = pixels(path)
    a[..., :3] *= (1 - 0.5 * contact(path, x))[..., None]
    save(path, a)
    fade(path, 14 * scale, 'left', 'right')
    # Nothing on the tray reaches over the frame behind it.
    a = pixels(path)
    a[-round(17.5 * scale):, :, 3] = 0
    save(path, a)


def contact(path, x):
    """The soft shadow right under them. Metal has hardly any, but this tray is matt."""
    dull = material('dull', '#808080', 0.9)
    for o in bpy.data.objects:
        if o.name.split('.')[0] in ('frame', 'tray'):
            o.data.materials.clear()
            o.data.materials.append(dull)
            o.is_shadow_catcher = True
        elif o.type == 'MESH' and o.name != 'surface':
            o.is_holdout = True
    shoot(path + '.shade.png', *flat(x, PARTS['foot'][1], TILT, scale))
    return pixels(path + '.shade.png')[..., 3]


def pixels(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    return np.array(img.pixels[:], np.float32).reshape(h, w, 4)


def save(path, a):
    h, w = a.shape[:2]
    img = bpy.data.images.new('out', w, h, alpha=True)
    img.pixels.foreach_set(a.astype(np.float32).ravel())
    img.filepath_raw, img.file_format = path, 'PNG'
    img.save()


def grain(a):
    """Or so faint a fall of light would show in steps."""
    a[..., :3] += np.random.default_rng(3).normal(0, 0.8 / 255, a.shape[:2])[..., None]
    return a


def fade(path, n, *ends):
    """Lets a picture go to nothing at some of its ends, over `n` pixels."""
    a = pixels(path)
    for end in ends:
        across = end in ('left', 'right')
        x = np.arange(a.shape[1 if across else 0]) + 0.5
        k = np.clip((x if end in ('left', 'bottom') else x[::-1]) / n, 0, 1)
        k = k * k * (3 - 2 * k)
        a[..., 3] *= k[None, :] if across else k[:, None]
    save(path, a)


def enamel():
    """The surface with the light of the room in it, as a reader sees it from 2 m."""
    mesh('surface', [(-2000, 0, -2000), (2000, 0, -2000), (2000, 0, 2000), (-2000, 0, 2000)], [(0, 1, 2, 3)], M['enamel'], smooth=False)
    camera((0, -1000, 0), (90, 0, 0), lens=48)
    path = f'{OUT}/enamel-{mode}.png'
    s.view_settings.exposure = 1.0 if dark else 0.13
    shoot(path, round(480 * scale), round(640 * scale), False)
    # The light comes from the left and from above, and falls off from there.
    a = pixels(path)
    y, x = np.mgrid[0:1:a.shape[0] * 1j, 0:1:a.shape[1] * 1j]
    far = np.clip(np.hypot(x - 0.32, 0.72 - y) / 0.95, 0, 1) ** 2
    a[..., :3] *= (1 - (0.3 if dark else 0.075) * far)[..., None]
    if dark:  # The smallest words are to be read on the lightest spot as well.
        least = a[..., :3].min((0, 1))
        a[..., :3] = least + 0.8 * (a[..., :3] - least)
    save(path, grain(a))


def traces(w=1900, h=1300, by=4):
    """What was wiped off: a few strokes of a felt eraser, no two alike, on a picture so
    wide that it hardly ever comes round again. It joins itself at its ends."""
    strokes = [(250, 560, 430, -0.5, 70, 74), (700, 905, 300, 0.18, -40, 60), (1010, 420, 260, 1.15, 34, 66), (1420, 700, 480, -0.22, -80, 78), (1700, 210, 280, 0.7, 40, 58), (420, 1180, 360, 0.32, 60, 70), (1230, 1130, 250, -0.9, -26, 56)]
    r = np.random.default_rng(29)
    y, x = np.mgrid[by / 2:h:by, by / 2:w:by]
    left = np.ones(x.shape)  # What each line leaves of the light.
    for (at, down, long, way, bow, wide) in strokes:
        dx, dy = (x - at + w / 2) % w - w / 2, (y - down + h / 2) % h - h / 2
        along = dx * np.cos(way) + dy * np.sin(way)
        for i in range(24):
            start, end = -long / 2 + r.random() * long * 0.3, long / 2 - r.random() * long * 0.4
            u = (along - start) / (end - start)
            across = dy * np.cos(way) - dx * np.sin(way) - (i / 23 - 0.5) * wide - r.normal(0, 1) - 2 * bow * u * (1 - u)
            ends = np.clip(np.minimum(u, 1 - u) / 0.3, 0, 1)
            left *= 1 - (0.012 + r.random() ** 2 * 0.075) * ends * np.exp(-(across / (1.4 + r.random() * 1.6)) ** 2)
    color = np.array((205, 214, 228) if dark else (84, 92, 108)) / 255
    a = np.dstack([np.broadcast_to(color, x.shape + (3,)), (1 - left) * (0.5 if dark else 0.62)])
    save(f'{OUT}/traces-{mode}.png', a[::-1])


def wall(size=480, over=120):
    """A tile of plaster. Its ends are laid over each other, so that it goes on for ever."""
    B.room(M, -3000, 0, 4000, 6000)
    s.view_settings.exposure = -1.95 if dark else 0.1
    path = f'{OUT}/wall-{mode}.png'
    shoot(path, *flat((0, size + over), (0, size + over), 0, scale), False)
    a, n = pixels(path), round(over * scale)
    k = np.linspace(0, 1, n)
    a[:, :n] = a[:, :n] * k[None, :, None] + a[:, -n:] * (1 - k)[None, :, None]
    a = a[:, :-n]
    a[:n] = a[:n] * k[:, None, None] + a[-n:] * (1 - k)[:, None, None]
    a = a[:-n]
    if dark:  # So little light leaves hardly anything of the grain.
        light = a[..., :3].mean(2, keepdims=True)
        a[..., :3] = a[..., :3].mean((0, 1)) * (1 + 2.4 * (light / light.mean() - 1))
    save(path, a)


def skirting():
    B.room(M, 0, 0, 4000, 3000)
    s.view_settings.exposure = -1.95 if dark else -0.22
    path = f'{OUT}/skirting-{mode}.png'
    shoot(path, *flat((0, 120), (0, 120), 8, scale), False)
    # Its shadow on the plaster over it goes to nothing, as that is another picture.
    fade(path, 8 * scale, 'top')
    if not dark:  # It is not to be lighter than the board over it.
        a = pixels(path)
        paint = a[round(40 * scale), 0, :3]
        a[..., :3] = np.where(a[..., :3] > paint, paint + 0.45 * (a[..., :3] - paint), a[..., :3])
        save(path, a)


def floor(w=1800, plank=62, rows=8, over=160):
    """A tile of the floor from above, for the reader who turns to the board. Every row
    begins somewhere else, and across it joins itself like the plaster."""
    B.box('gap', (w * 3, plank * rows * 2, 2), (w / 2, plank * rows / 2, -3), M['gap'], 0)
    for i in range(-1, rows + 1):
        for k in range(-1, 4):
            B.box('plank', (899, plank - 1, 4), (k * 900 + (i % rows * 733) % 900 + 450, plank * (i + 0.5), -2), M['floor'], 0.6, 2)
    camera(((w + over) / 2, plank * rows / 2, 3000), (0, 0, 0), ortho=w + over)
    path = f'{OUT}/floor-{mode}.png'
    shoot(path, round((w + over) * scale), round(plank * rows * scale), False)
    a, n = pixels(path), round(over * scale)
    k = np.linspace(0, 1, n)[None, :, None]
    a[:, :n] = a[:, :n] * k + a[:, -n:] * (1 - k)
    save(path, a[:, :-n])


def castor():
    """The front end of a foot on its castor, without the rest of the tube behind it."""
    B.feet(M, 0, 0)
    for o in list(bpy.data.objects):
        if o.name.split('.')[0] in ('crossbar', 'foot'):
            bpy.data.objects.remove(o)
    tube('foot', (0, -150, 34), (0, -147, 34), 6.5, M['white'])
    shoot(f'{OUT}/castor-{mode}.png', *flat((-16, 16), (-28, 20), 10, scale))


if what in PARTS:
    part(what)
elif what in ('middle', 'blue', 'black'):
    things(what)
elif what in ('enamel', 'traces', 'wall', 'skirting', 'floor', 'castor'):
    globals()[what]()
elif what in ('front', 'angle'):
    w, h = 1060, 690
    floor = -h / 2 - 400
    whole(w, h, floor, 175)
    s.view_settings.exposure = -0.65 if dark else -0.38
    # A lamp over the reader's shoulder, so that the corners of the room are darker.
    lamp = bpy.data.lights.new('lamp', 'SPOT')
    lamp.energy, lamp.color = (1.1e8 if dark else 0.75e8), (1, 0.87, 0.72) if dark else (1, 0.9, 0.74)
    lamp.spot_size, lamp.spot_blend, lamp.shadow_soft_size = math.radians(62), 1, 160
    o = bpy.data.objects.new('lamp', lamp)
    bpy.context.collection.objects.link(o)
    o.location = (-900, -1900, 1300)
    o.rotation_euler = (mathutils.Vector((-60, 0, -40)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    if what == 'front':
        camera((0, -2600, -40), (90, 0, 0), lens=54, shift=(0, 0))
        path = f'{OUT}/front-{mode}.png'
        shoot(path, round(1500 * scale), round(1500 * scale), False)
        save(path, grain(pixels(path)))
    else:
        camera((1060, -1420, 170), (81, 0, 36.5), lens=33)
        shoot(f'{OUT}/angle-{mode}.png', round(1200 * scale), round(1300 * scale), False)
