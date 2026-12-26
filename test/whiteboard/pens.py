"""What lies on the tray: the four markers and the eraser."""
import bpy, bmesh, math
from stuff import *

# Each with its colour, and where a thumb has worn the print off.
INKS = {
    'ink': ('#1c1c1f', (41.6, -3.6, 3.1)),
    'blue': ('#1d459b', (33.8, -3.4, 3.2)),
    'red': ('#a82222', (33.4, 2.2, 4.1)),
    'green': ('#1c6f42', (41.4, 3.4, 3.2)),
}
WHITE = '#eae9e4'


def materials(M):
    m = M['barrel'] = material('barrel', WHITE, 0.5)
    tint(m, noise(m, (0.09, 0.3, 0.3), 4), '#e4e3dd', '#eeede9')
    bump(m, noise(m, (3, 3, 3), 2), 0.03, 0.3)
    for name, (c, spot) in INKS.items():
        m = M[name] = material('plastic ' + name, c, 0.42)
        bump(m, noise(m, (3, 3, 3), 2), 0.03, 0.3)
        M['print ' + name] = worn(material('print ' + name, c, 0.34), c, spot)
    M['felt'] = felt('felt', '#55514d', '#817b74')
    M['dusty'] = dusty(felt('dusty felt', '#55514d', '#817b74'))
    m = M['back'] = wood('eraser back', (0.006, 0.02, 0.02), 1.5, 0.36, along=True)
    bump(m, noise(m, (0.05, 1.6, 1.6), 3), 0.08, 0.5)


def felt(name, dark, light):
    m = material(name, light, 0.97)
    tint(m, noise(m, (0.7, 0.7, 1.1), 6), dark, light)
    bump(m, noise(m, (1.3, 1.3, 1.6), 5), 0.9, 0.9)
    return m


def dusty(m):
    """Dust of dry ink, that is caught in the lower edge of the felt."""
    t = m.node_tree
    where, cut, add, edge, mix = (t.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'SeparateXYZ', 'Math', 'MapRange', 'MixRGB'))
    t.links.new(where.outputs['Generated'], cut.inputs[0])
    add.operation = 'MULTIPLY_ADD'
    t.links.new(noise(m, (0.22, 0.6, 0.9), 6), add.inputs[0])
    add.inputs[1].default_value = -2.2
    t.links.new(cut.outputs[2], add.inputs[2])
    edge.inputs['From Min'].default_value, edge.inputs['From Max'].default_value = -0.2, -1.1
    t.links.new(add.outputs[0], edge.inputs['Value'])
    into = t.nodes['Principled BSDF'].inputs['Base Color']
    t.links.new(into.links[0].from_socket, mix.inputs[1])
    mix.inputs[2].default_value = srgb('#23263a')
    t.links.new(edge.outputs[0], mix.inputs[0])
    t.links.new(mix.outputs[0], into)
    return m


def worn(m, color, spot):
    """Print that a thumb has rubbed thin in one place."""
    t = m.node_tree
    where, far, edge, mix = (t.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'VectorMath', 'MapRange', 'MixRGB'))
    far.operation = 'DISTANCE'
    far.inputs[1].default_value = spot
    t.links.new(where.outputs['Object'], far.inputs[0])
    add = t.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    t.links.new(noise(m, (0.5, 3.2, 3.2), 5), add.inputs[0])
    add.inputs[1].default_value = 11
    t.links.new(far.outputs['Value'], add.inputs[2])
    edge.inputs['From Min'].default_value, edge.inputs['From Max'].default_value = 7.2, 8.3
    t.links.new(add.outputs[0], edge.inputs['Value'])
    mix.inputs[1].default_value, mix.inputs[2].default_value = srgb(WHITE), srgb(color)
    t.links.new(edge.outputs[0], mix.inputs[0])
    t.links.new(mix.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def thick(x):
    """How thick the barrel is: it tapers to its end."""
    return 4.35 + 0.5 * (x - 5) / 39


def words(text, size, x, up, mat, bold=0.0, turned=False):
    """Lettering round the barrel, `up` degrees above the front. A pen that lies the other
    way round is `turned`, and its words are read from the cap to the end."""
    c = bpy.data.curves.new('words', 'FONT')
    c.body, c.size, c.offset, c.align_y, c.space_character = text, size, bold, 'CENTER', 1.06
    o = bpy.data.objects.new('words', c)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    b = bmesh.new()
    b.from_mesh(me)
    for i in range(-8, 9):  # Or a large letter would go straight through the barrel.
        bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, i * 0.3, 0), plane_no=(0, 1, 0))
    for v in b.verts:
        along = 41 - x - v.co.x if turned else x + v.co.x
        r = thick(along) + 0.035
        a = math.radians(up) + v.co.y / r
        v.co = (along, r * math.cos(a) * (1 if turned else -1), r * math.sin(a))
    b.to_mesh(me)
    b.free()
    me.materials.append(mat)
    o = bpy.data.objects.new('words', me)
    bpy.context.collection.objects.link(o)
    return o


def pen(M, ink, at, turn, capped='right', up=22, clip=62):
    """A marker 70 long, from its end to its cap. `at` is where its middle touches the
    tray, `up` where the print is and `clip` where the clip is, in degrees over the front."""
    plastic, printed, turned = M[ink], M['print ' + ink], capped == 'left'
    parts = [lathe('end', [(0.9, 0), (0.9, 2.3), (0.1, 2.6), (0, 3.2), (0.4, 3.65), (4.6, 3.85), (4.6, 3)], plastic, n=64)]
    a = lambda x: (x, thick(x))
    parts.append(lathe('barrel', [(4.5, 3), (4.5, 4.05), (4.9, 4.3), a(5.5), a(8), a(8.5), a(33.2), a(41.2), a(41.7), a(42.2), a(45.5)], [M['barrel'], printed], [0, 0, 0, 0, 1, 0, 1, 0, 1, 0], n=64))
    parts.append(words('WHITEBOARD', 2.75, 10.2, up + 9, printed, 0.03, turned))
    parts.append(words('MARKER   WIPES OFF DRY', 1.42, 10.3, up - 16, printed, 0.01, turned))
    cap = lathe('cap', [(44, 4.5), (44, 5.2), (44.5, 5.55), (46.3, 5.6), (46.8, 5.35), (47.1, 5.05), (47.8, 5.05), (48.2, 5.35)] + [(49 + i * 0.75, 5.36 - i * 0.012) for i in range(15)] + [(61, 5.14), (66.6, 5.0), (68.6, 4.7), (69.6, 4.0), (69.9, 3.1), (69.4, 2.7), (69.3, 0)], plastic, n=168)
    for v in cap.data.vertices:
        if 49.5 < v.co.x < 59:  # Fine grooves, for a thumb.
            k = 1 + 0.017 * math.cos(28 * math.atan2(v.co.z, v.co.y))
            v.co.y, v.co.z = v.co.y * k, v.co.z * k
    parts.append(cap)
    line = [(67.4, 4.4), (67.4, 6.2), (66.4, 6.9), (50.6, 7.0), (48.9, 6.7), (48.7, 6.1), (49.7, 5.65), (51, 6.0), (63.6, 6.05), (64.3, 5.5), (64.3, 4.4)]
    n, wide = len(line), 1.65
    strip = mesh('clip', [(x, s * wide, h) for s in (-1, 1) for x, h in line], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], plastic, smooth=False)
    fix(strip)
    v = strip.modifiers.new('round', 'BEVEL')
    v.width, v.segments, v.limit_method = 0.4, 3, 'ANGLE'
    strip.data.shade_smooth()
    strip.modifiers.new('normals', 'WEIGHTED_NORMAL')
    strip.rotation_euler = (math.radians(90 - clip), 0, 0)
    parts.append(strip)
    hold = bpy.data.objects.new('pen', None)
    bpy.context.collection.objects.link(hold)
    for p in parts:
        p.parent = hold
    # It lies on the lip of its cap and on the end of its barrel.
    lean = math.atan((5.6 - 4.3) / (45.5 - 5))
    turn = math.radians(turn + (180 if turned else 0))
    x, y, z = at
    hold.rotation_euler = (0, -lean, turn)
    hold.location = (x - 35 * math.cos(turn), y - 35 * math.sin(turn), z + 5.6 - 45.5 * math.tan(lean))


def grip(mat, long=75, deep=23.5):
    """A block of wood that is rounded all the way round, with a hollow for the fingers."""
    side = [(0.9, 9.9), (0.2, 10.4), (0, 11.2), (0.25, 12.1), (0.8, 13), (0.9, 13.8), (0.75, 14.8), (1.1, 15.9), (2, 17), (3.4, 17.8), (5.2, 18.25), (7.5, 18.45)]
    rings = [[(x, y, z) for x, y in ring(long, deep, inset, 5.5, 12)] for inset, z in side]
    n = len(rings[0])
    faces = [tuple(range(n))] + [tuple(range(len(rings) * n - n, len(rings) * n))]
    faces += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(rings) - 1) for i in range(n)]
    o = mesh('grip', [v for r in rings for v in r], faces, mat)
    fix(o)
    return o


def eraser(M, at, turn):
    """Three layers of felt, the lower ones with dust in them, under a grip of walnut."""
    parts = [box('felt', (72, 21, 3.15), (0, 0, 1.6 + 3.25 * i), M['dusty' if i < 2 else 'felt'], 0.8) for i in range(3)]
    parts.append(grip(M['back']))
    hold = bpy.data.objects.new('eraser', None)
    bpy.context.collection.objects.link(hold)
    for p in parts:
        p.parent = hold
    hold.location, hold.rotation_euler = at, (0, 0, math.radians(turn))
