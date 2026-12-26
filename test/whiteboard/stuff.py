"""Materials, light and small helpers. One unit is one css pixel: 2 mm of the real thing."""
import bpy, math, os
import numpy as np

WALNUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/walnut.webp')


def srgb(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def material(name, color='#808080', rough=0.5, metal=0.0, **more):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color) if isinstance(color, str) else color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in more.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m


def noise(m, scale, detail=3.0, coord='Object'):
    """A noise texture stretched by `scale`; gives its output socket."""
    t = m.node_tree
    where, turn, n = (t.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise'))
    turn.inputs['Scale'].default_value = scale
    n.inputs['Scale'].default_value = 1
    n.inputs['Detail'].default_value = detail
    t.links.new(where.outputs[coord], turn.inputs['Vector'])
    t.links.new(turn.outputs[0], n.inputs['Vector'])
    return n.outputs[0]


def between(m, socket, low, high, to):
    t = m.node_tree
    r = t.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.3, 0.7
    r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = low, high
    t.links.new(socket, r.inputs['Value'])
    t.links.new(r.outputs[0], t.nodes['Principled BSDF'].inputs[to])


def bump(m, socket, distance, strength=1.0):
    t = m.node_tree
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Distance'].default_value = distance
    b.inputs['Strength'].default_value = strength
    t.links.new(socket, b.inputs['Height'])
    into = t.nodes['Principled BSDF'].inputs['Normal']
    if into.is_linked:  # On top of a coarser one.
        t.links.new(into.links[0].from_socket, b.inputs['Normal'])
    t.links.new(b.outputs[0], into)


def tint(m, socket, a, b):
    t = m.node_tree
    r = t.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.35, 0.65
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (srgb(c) if isinstance(c, str) else c for c in (a, b))
    t.links.new(socket, r.inputs[0])
    t.links.new(r.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])


def wood(name, scale, dim=1.0, rough=0.4, planks=False, along=False):
    m = material(name, rough=rough)
    t = m.node_tree
    where, turn, pic, hue = (t.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexImage', 'HueSaturation'))
    pic.image = bpy.data.images.load(WALNUT, check_existing=True)
    pic.projection = 'BOX'
    pic.projection_blend = 0.1
    turn.inputs['Scale'].default_value = scale
    hue.inputs['Value'].default_value = dim
    t.links.new(where.outputs['Object'], turn.inputs['Vector'])
    t.links.new(turn.outputs[0], pic.inputs['Vector'])
    t.links.new(pic.outputs[0], hue.inputs['Color'])
    if along:  # The grain, that is up and down in the picture.
        turn.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
    if planks:  # Each from another piece of the tree, and with the grain along it.
        info, far, shade = (t.nodes.new('ShaderNode' + k) for k in ('ObjectInfo', 'VectorMath', 'MapRange'))
        turn.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
        far.operation = 'SCALE'
        far.inputs[0].default_value = (7.3, 3.1, 0)
        t.links.new(info.outputs['Random'], far.inputs['Scale'])
        t.links.new(far.outputs[0], turn.inputs['Location'])
        shade.inputs['To Min'].default_value, shade.inputs['To Max'].default_value = dim * 0.78, dim * 1.18
        t.links.new(info.outputs['Random'], shade.inputs['Value'])
        t.links.new(shade.outputs[0], hue.inputs['Value'])
    t.links.new(hue.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def mesh(name, verts, faces, mats=(), smooth=True, pick=None, edge=35):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    for m in mats if isinstance(mats, (list, tuple)) else [mats]:
        me.materials.append(m)
    if pick:
        for i, p in enumerate(me.polygons):
            p.material_index = pick(i)
    if smooth:
        me.shade_smooth()
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(edge))
        o.select_set(False)
    return o


def ring(w, h, inset, r, n=9):
    """A rounded rectangle, anticlockwise from the lower right as seen from the front."""
    x, z = w / 2 - inset, h / 2 - inset
    r = max(0.02, r - inset)
    out = []
    for cx, cz, a in ((x - r, -z + r, -90), (x - r, z - r, 0), (-x + r, z - r, 90), (-x + r, -z + r, 180)):
        out += [(cx + r * math.cos(math.radians(a + 90 * i / n)), cz + r * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    return out


def extrude(name, outline, a, b, axis, mat, edge=35):
    """A closed outline pulled along x or y, with closed ends."""
    n = len(outline)
    at = (lambda p, t: (t, p[0], p[1])) if axis == 'x' else (lambda p, t: (p[0], t, p[1]))
    verts = [at(p, a) for p in outline] + [at(p, b) for p in outline]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    faces += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    o = mesh(name, verts, faces, mat, edge=edge)
    fix(o)
    return o


def fix(o):
    import bmesh
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(o.data)
    b.free()


def lathe(name, profile, mats, pick=None, n=48, edge=35):
    """Turned round the x axis. The profile is (x, radius)."""
    verts, faces = [], []
    for x, r in profile:
        verts += [(x, r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    for k in range(len(profile) - 1):
        faces += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    o = mesh(name, verts, faces, mats, pick=(lambda i: pick[i // n]) if pick else None, edge=edge)
    fix(o)
    return o


def tube(name, a, b, r, mat, ends=1.2):
    import mathutils
    a, b = mathutils.Vector(a), mathutils.Vector(b)
    L = (b - a).length
    o = lathe(name, [(0, 0), (0, r - ends), (ends * 0.3, r - ends * 0.3), (ends, r), (L - ends, r), (L - ends * 0.3, r - ends * 0.3), (L, r - ends), (L, 0)], mat)
    o.location = a
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (b - a).to_track_quat('X', 'Z')
    return o


def box(name, size, at, mat, round_=1.0, seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, scale=True, rotation=False)
    o.data.materials.append(mat)
    if round_:
        v = o.modifiers.new('round', 'BEVEL')
        v.width, v.segments = round_, seg
    o.data.shade_smooth()
    o.modifiers.new('normals', 'WEIGHTED_NORMAL')
    return o


def light(lamps, sky):
    """The room around the reader: soft lamps and windows by direction, so that long
    parts are lit alike all along. `az` 0 is behind the reader, `el` is up."""
    h, w = 512, 1024
    v, u = np.mgrid[0:h, 0:w]
    phi, el = -((u + 0.5) / w - 0.5) * 2 * np.pi, ((v + 0.5) / h - 0.5) * np.pi
    x, y = np.cos(phi) * np.cos(el), np.sin(phi) * np.cos(el)
    az, el = np.degrees(np.arctan2(x, -y)), np.degrees(el)
    k = 1 / (1 + np.exp(-el / 9))
    up, down, back = (np.array(c, float) for c in sky)
    out = k[..., None] * up + (1 - k)[..., None] * down
    front = 1 / (1 + np.exp((np.abs(az) - 100) / 12))
    out = out * front[..., None] + (1 - front)[..., None] * back
    for (a, e, hw, hh, soft, power, color) in lamps:
        d = 1 / (1 + np.exp((np.abs(az - a) - hw) / soft)) / (1 + np.exp((np.abs(el - e) - hh) / soft))
        out += power * d[..., None] * np.array(color, float)
    img = bpy.data.images.new('room', w, h, float_buffer=True)
    img.colorspace_settings.name = 'Linear Rec.709'
    img.pixels.foreach_set(np.dstack([out, np.ones((h, w))]).astype(np.float32).ravel())
    img.update()
    world = bpy.data.worlds.new('room')
    bpy.context.scene.world = world
    world.use_nodes = True
    t = world.node_tree
    e = t.nodes.new('ShaderNodeTexEnvironment')
    e.image = img
    t.links.new(e.outputs[0], t.nodes['Background'].inputs[0])


def start(samples=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    return s


def camera(at, turn, ortho=None, lens=None, shift=(0, 0)):
    c = bpy.data.cameras.new('eye')
    o = bpy.data.objects.new('eye', c)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = [math.radians(a) for a in turn]
    c.clip_start, c.clip_end = 1, 20000
    if ortho:
        c.type, c.ortho_scale = 'ORTHO', ortho
    else:
        c.lens = lens
    c.shift_x, c.shift_y = shift
    bpy.context.scene.camera = o
    return o


def shoot(path, w, h, clear=True):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    s.render.film_transparent = clear
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
