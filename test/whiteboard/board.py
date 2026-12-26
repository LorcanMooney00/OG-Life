"""The whiteboard, in parts. Its middle is at 0, 0, 0 and its surface faces -y."""
import bpy, math
from stuff import *
import pens

F = 13  # how wide the frame is
# The frame from its outer edge in: how far in, and how far to the front.
PROFILE = [(1.5, -9), (0, -8), (0, 2.6), (0.5, 3.9), (1.7, 4.6), (4.2, 5.0), (7.4, 5.0), (8.1, 4.5), (8.5, 3.7), (8.9, 3.7), (9.3, 4.5), (10.1, 4.6), (11.4, 4.0), (12.5, 2.4), (13, 0.8), (13, -0.5)]


def materials(dark, paint=1.0):
    """`paint` darkens the walls only, for a room that is lit by one lamp."""
    wall = lambda c: tuple(x * paint for x in (srgb(c) if isinstance(c, str) else c)[:3]) + (1,)
    M = {}
    for way, scale in (('across', (0.012, 2.2, 2.2)), ('upright', (2.2, 2.2, 0.012))):
        m = M[way] = material('aluminium ' + way, '#e2e3e3', 0.34, 1.0)
        n = noise(m, scale, 4)
        between(m, n, 0.30, 0.42, 'Roughness')
        tint(m, n, '#dcdede', '#e8e8e7')
        bump(m, n, 0.03, 0.4)
    m = M['caps'] = material('cap', '#868a8d', 0.36)
    bump(m, noise(m, (3, 3, 3), 2), 0.05, 0.4)
    M['screw'] = material('screw', '#c9c9c7', 0.25, 1.0)
    M['slot'] = material('slot', '#2a2b2c', 0.6)
    m = M['enamel'] = material('enamel', '#1d1f23' if dark else (0.895, 0.93, 0.975, 1), 0.1, Coat_Weight=0.4, Coat_Roughness=0.03)
    bump(m, noise(m, (0.013, 0.013, 0.010), 1.5), 0.55, 1)
    m = M['white'] = material('powder coat', '#e9e8e4', 0.33, Coat_Weight=0.3)
    bump(m, noise(m, (0.9, 0.9, 0.9), 2), 0.06, 0.5)
    m = M['black'] = material('black plastic', '#17181a', 0.38)
    bump(m, noise(m, (2, 2, 2), 2), 0.05, 0.4)
    m = M['tray'] = material('tray', '#e6e7e6', 0.36, 0.92)
    n = noise(m, (0.010, 1.9, 1.9), 4)
    between(m, n, 0.30, 0.45, 'Roughness')
    tint(m, n, '#e0e1e0', '#ececea')
    bump(m, n, 0.03, 0.4)
    pens.materials(M)
    m = M['wall'] = material('plaster', '#d8d3ca', 0.85)
    tint(m, noise(m, (0.009, 0.013, 0.013), 6), wall('#d5cfc6'), wall('#dad5cc'))
    # Where the trowel went, the grain of the sand in it, and the paint over that.
    bump(m, noise(m, (0.02, 0.034, 0.034), 4), 4, 0.4)
    bump(m, noise(m, (0.5, 0.5, 0.5), 3), 0.5, 0.5)
    bump(m, noise(m, (1.7, 1.7, 1.7), 2), 0.3, 0.6)
    m = M['skirting'] = material('paint', wall((0.94, 0.96, 0.92)), 0.4, Coat_Weight=0.15)
    M['floor'] = wood('floor', (0.0012, 0.0024, 0.0024), 1.2, 0.3, True)
    M['gap'] = material('gap', '#0d0805', 0.9)
    return M


def frame(M, w, h):
    rings = [ring(w, h, u, 8) for u, _ in PROFILE]
    n = len(rings[0])
    verts = [(x, -d, z) for (_, d), r in zip(PROFILE, rings) for x, z in r]
    faces, way = [], []
    for k in range(len(PROFILE) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
            a, b = rings[k][i], rings[k][j]
            way.append(0 if abs(b[0] - a[0]) > abs(b[1] - a[1]) else 1)
    o = mesh('frame', verts, faces, [M['across'], M['upright']], pick=lambda i: way[i])
    fix(o)
    box('surface', (w - 20, 6, h - 20), (0, 3, 0), M['enamel'], 0)


def corner(M, x, z, sx, sz, size=27):
    """A moulded cap over a corner of the frame, with its screw. sx and sz are the way in."""
    a, r, t = 0.9, 9.5, F + 1.6
    arc = [(-a + r - r * math.cos(math.radians(90 * i / 10)), -a + r - r * math.sin(math.radians(90 * i / 10))) for i in range(11)]
    hollow = [(t + 3 - 3 * math.sin(math.radians(90 * i / 5)), t + 3 - 3 * math.cos(math.radians(90 * i / 5))) for i in range(6)]
    line = [(-a, size)] + arc + [(size, -a), (size, t)] + hollow + [(t, size)]
    n = len(line)
    at = lambda p, y: (x + sx * p[0], y, z + sz * p[1])
    verts = [at(p, -6.6) for p in line] + [at(p, 9) for p in line]
    faces = [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh('cap', verts, faces, M['caps'], smooth=False)
    fix(o)
    v = o.modifiers.new('round', 'BEVEL')
    v.width, v.segments, v.limit_method, v.angle_limit = 1.5, 5, 'ANGLE', math.radians(40)
    o.data.shade_smooth()
    o.modifiers.new('normals', 'WEIGHTED_NORMAL')
    c = 6.9
    s = lathe('screw', [(0, 3.0), (0.7, 3.0), (1.3, 2.3), (1.4, 0)], M['screw'], n=24)
    s.rotation_euler = (0, 0, -math.pi / 2)
    s.location = at((c, c), -6.2)
    for turn in (0.5, 0.5 + math.pi / 2):
        b = box('slot', (3.4, 0.5, 0.7), at((c, c), -7.6), M['slot'], 0)
        b.rotation_euler = (0, turn, 0)


def tray(M, w, z):
    line = [(6, -1), (0, -1), (-1, -2.6), (-29, -3.8), (-33, -3.6), (-34.6, -1.5), (-35.2, 1.6), (-36.0, 2.6), (-37.2, 2.5), (-38, 1.4), (-38.2, -6.4), (-37.5, -7.6), (-36, -8), (6, -7)]
    o = extrude('tray', [(y, z + d) for y, d in line], -w / 2 + 3, w / 2 - 3, 'x', M['tray'])
    for s in (-1, 1):
        box('tray end', (3.6, 40.5, 12.6), (s * (w / 2 - 1.8), -18.4, z - 2.4), M['caps'], 1.3)
    return o


BACK = 11.5  # how far the wall is behind the surface


def clip(M, x, z):
    """What the board hangs by: a strip of metal on the wall, with a screw in it, that
    comes over the edge of the frame at `z` and holds that from the front."""
    line = [(BACK, 13.5), (BACK, 0.2), (-6.4, 0.2), (-6.4, -3.6), (-7.7, -3.6), (-7.7, 1.0), (-7.2, 1.5), (BACK - 2, 1.5), (BACK - 1.5, 2), (BACK - 1.5, 13.5)]
    o = extrude('clip', [(y, z + d) for y, d in line], x - 8.5, x + 8.5, 'x', M['across'])
    v = o.modifiers.new('round', 'BEVEL')
    v.width, v.segments, v.limit_method, v.angle_limit = 0.5, 3, 'ANGLE', math.radians(50)
    s = lathe('screw', [(0, 2.7), (0.6, 2.7), (1.1, 2.1), (1.2, 0)], M['screw'], n=24)
    s.rotation_euler = (0, 0, -math.pi / 2)
    s.location = (x, BACK - 1.4, z + 7.8)
    for turn in (0.3, 0.3 + math.pi / 2):
        b = box('slot', (3.0, 0.5, 0.6), (x, BACK - 2.55, z + 7.8), M['slot'], 0)
        b.rotation_euler = (0, turn, 0)


def feet(M, x, floor):
    for s in (-1, 1):
        z = floor + 34
        tube('foot', (s * x, -150, z), (s * x, 150, z), 6.5, M['white'])
        for y in (-140, 140):
            tube('stem', (s * x, y, z - 5), (s * x, y, z - 12), 3, M['screw'])
            box('fork', (13, 17, 6), (s * x, y + 3, z - 13), M['black'], 2)
            for d in (-4.6, 4.6):
                tube('wheel', (s * x + d - 2.6, y + 5, floor + 12), (s * x + d + 2.6, y + 5, floor + 12), 12, M['black'], 1.6)
    tube('crossbar', (-x, 0, floor + 95), (x, 0, floor + 95), 6, M['white'])


# The skirting board, from the wall to the front and then down.
SKIRTING = [(0, 112), (-3, 112), (-4.5, 110.5), (-4.5, 107), (-6, 105), (-9, 103.5), (-11, 100), (-11.4, 96), (-13.5, 94.5), (-13.5, 91), (-12.2, 90), (-12.2, 14), (-15, 12), (-17, 8), (-17.5, 0), (0, 0)]


def room(M, floor, depth, w=5000, h=3200):
    mesh('wall', [(-w / 2, depth, floor), (w / 2, depth, floor), (w / 2, depth, floor + h), (-w / 2, depth, floor + h)], [(0, 1, 2, 3)], M['wall'], smooth=False)
    extrude('skirting', [(depth + y, floor + z) for y, z in SKIRTING], -w / 2, w / 2, 'x', M['skirting'])
    plank = 62
    box('gap', (w, 3200, 2), (0, depth - 1600, floor - 3), M['gap'], 0)
    for i in range(int(3000 / plank)):
        for k in range(-3, 4):
            o = box('plank', (899, plank - 1, 4), (k * 900 + (i * 733) % 900 - 450, depth - plank * (i + 0.5), floor - 2), M['floor'], 0.6, 2)
