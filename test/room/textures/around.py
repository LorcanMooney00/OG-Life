"""The room behind the reader, as things that shine on the wall and the floor see it:
Blender --background --factory-startup --python around.py -- <day|evening> <out.exr>

Here x goes to the right along the wall, y away from it towards the reader, and z up, all
in metres. The wall with the bookcase is at y = 0. It is looked at from where the light
of the scene counts from, close to the wall, so the lamp hangs where lamp.ts has it."""
import math, random, sys
import bpy
from mathutils import Vector

look, out = sys.argv[sys.argv.index('--') + 1:]
DARK = look == 'evening'
WIDE, DEEP, HIGH = 5.4, 4.6, 2.65
EYE = Vector((0, 1.0, 1.15))
LAMP = EYE + Vector((-0.5, 0.86, 0.62)).normalized() * 2.1

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def paint(name, colour, rough=0.8, glow=0, bump=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    if glow:
        b.inputs['Emission Color'].default_value = (*colour, 1)
        b.inputs['Emission Strength'].default_value = glow
    return m


def put(mesh_op, material, at, size, turn=0, round_=0):
    mesh_op()
    o = bpy.context.object
    o.location, o.rotation_euler, o.scale = at, (0, 0, turn), size
    o.data.materials.append(material)
    if round_:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        v = o.modifiers.new('round', 'BEVEL')
        v.width, v.segments = round_, 5
    for p in o.data.polygons:
        p.use_smooth = True
    return o


box = lambda m, at, size, turn=0, round_=0.015: put(lambda: bpy.ops.mesh.primitive_cube_add(size=1), m, at, size, turn, round_)
tube = lambda m, at, r, h: put(lambda: bpy.ops.mesh.primitive_cylinder_add(radius=1, depth=1, vertices=64), m, at, (r, r, h))
ball = lambda m, at, r: put(lambda: bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24), m, at, (r, r, r))

wall = paint('wall', (0.62, 0.55, 0.45), 0.9)
white = paint('white', (0.72, 0.69, 0.63), 0.5)
floor = paint('floor', (0.25, 0.125, 0.055), 0.35)
walnut = paint('walnut', (0.10, 0.045, 0.02), 0.4)
cloth = paint('cloth', (0.10, 0.16, 0.17), 0.95)
wool = paint('wool', (0.50, 0.42, 0.31), 1)
rust = paint('rust', (0.38, 0.13, 0.05), 1)
leaf = paint('leaf', (0.05, 0.11, 0.035), 0.5)
brass = paint('brass', (0.55, 0.36, 0.14), 0.35)


def room():
    x, y, z = WIDE / 2, DEEP, HIGH
    box(floor, (0, y / 2, -0.05), (WIDE, y, 0.1))
    box(white, (0, y / 2, z + 0.05), (WIDE, y, 0.1))
    for side in (-1, 1):
        box(wall, (side * (x + 0.05), y / 2, z / 2), (0.1, y, z))
        box(white, (side * (x - 0.01), y / 2, 0.07), (0.02, y, 0.14))
    box(wall, (0, -0.05, z / 2), (WIDE, 0.1, z))
    # The bookcase and the board, which the floor sees.
    box(walnut, (-0.75, 0.13, 1.35), (1.5, 0.26, 1.7))
    box(white, (1.15, 0.01, 1.35), (1.4, 0.03, 0.8))


# The window in the wall behind the reader, a little to the right: from where to where.
LEFT, RIGHT, LOW, TOP = 0.62, 1.66, 0.55, 2.28


def window():
    y, x, z = DEEP + 0.05, WIDE / 2, HIGH
    box(wall, ((LEFT - x) / 2, y, z / 2), (LEFT + x, 0.1, z))
    box(wall, ((RIGHT + x) / 2, y, z / 2), (x - RIGHT, 0.1, z))
    middle, wide = (LEFT + RIGHT) / 2, RIGHT - LEFT
    box(wall, (middle, y, LOW / 2), (wide, 0.1, LOW))
    box(wall, (middle, y, (TOP + z) / 2), (wide, 0.1, z - TOP))
    for at in (LEFT, RIGHT, middle):
        box(white, (at, DEEP + 0.03, (LOW + TOP) / 2), (0.075, 0.09, TOP - LOW + 0.08))
    for k in range(4):
        box(white, (middle, DEEP + 0.03, LOW + (TOP - LOW) * k / 3), (wide + 0.08, 0.09, 0.075 if k in (0, 3) else 0.045))
    box(white, (middle, DEEP - 0.06, LOW - 0.03), (wide + 0.3, 0.2, 0.04))
    # The sky behind it, brighter at the top, or the street in the evening.
    m = bpy.data.materials.new('outside')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    glow, ramp, where = n.new('ShaderNodeEmission'), n.new('ShaderNodeValToRGB'), n.new('ShaderNodeTexCoord')
    split, end = n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeOutputMaterial')
    l.new(where.outputs['Generated'], split.inputs[0])
    l.new(split.outputs['Z'], ramp.inputs[0])
    l.new(ramp.outputs[0], glow.inputs[0])
    l.new(glow.outputs[0], end.inputs[0])
    low, high = ramp.color_ramp.elements
    if DARK:
        low.color, high.color, glow.inputs[1].default_value = (0.030, 0.034, 0.05, 1), (0.018, 0.035, 0.085, 1), 1.6
    else:
        low.color, high.color, glow.inputs[1].default_value = (0.42, 0.40, 0.34, 1), (0.80, 0.90, 1.0, 1), 6.5
    low.position, high.position = 0.32, 0.62
    put(lambda: bpy.ops.mesh.primitive_plane_add(size=1), m, (middle, DEEP + 0.6, 1.5), (4, 4, 1)).rotation_euler = (math.pi / 2, 0, 0)
    # Curtains on both sides.
    for side, at in ((-1, LEFT - 0.17), (1, RIGHT + 0.17)):
        for k in range(6):
            tube(wool, (at + (k - 2.5) * 0.055, DEEP - 0.09 - 0.02 * (k % 2), 1.27), 0.036, 2.35)


def lamps():
    # The large one, high on the left: a drum of cloth that glows, open below and above.
    shade = paint('shade', (1.0, 0.72, 0.42), 0.9, 5.5 if DARK else 6)
    heart = paint('heart', (1.0, 0.80, 0.54), 0.9, 30 if DARK else 26)
    tube(shade, LAMP, 0.27, 0.30)
    tube(heart, LAMP + Vector((0, 0, -0.151)), 0.235, 0.012)
    tube(heart, LAMP + Vector((0, 0, 0.151)), 0.235, 0.012)
    tube(brass, (LAMP.x - 0.02, LAMP.y, (LAMP.z + HIGH) / 2 + 0.08), 0.008, HIGH - LAMP.z - 0.16)
    # The light in the middle of the ceiling, and a small lamp on the cabinet.
    disc = paint('disc', (1.0, 0.86, 0.68), 0.9, 0.35 if DARK else 2.4)
    tube(disc, (0.35, 2.3, HIGH - 0.04), 0.22, 0.05)
    small = paint('small', (1.0, 0.62, 0.30), 0.9, 6 if DARK else 1.6)
    tube(small, (2.18, 3.55, 1.12), 0.12, 0.17)
    tube(brass, (2.18, 3.55, 0.94), 0.02, 0.2)


def furniture():
    # A sofa under the lamp, an armchair, a cabinet, a plant, pictures and a door.
    box(cloth, (-0.95, 3.85, 0.27), (2.0, 0.88, 0.32), 0, 0.06)
    box(cloth, (-0.95, 4.27, 0.58), (2.0, 0.24, 0.55), 0, 0.09)
    for side in (-1, 1):
        box(cloth, (-0.95 + side * 0.98, 3.88, 0.42), (0.2, 0.86, 0.5), 0, 0.07)
    box(rust, (-1.55, 4.05, 0.62), (0.44, 0.17, 0.42), 0.15, 0.07)
    box(wool, (-0.42, 4.05, 0.60), (0.42, 0.16, 0.40), -0.2, 0.07)
    box(wool, (0, 2.6, 0.008), (2.6, 1.7, 0.016), 0, 0)
    box(walnut, (-0.55, 2.75, 0.36), (0.95, 0.5, 0.05), 0.05, 0.02)
    box(walnut, (2.3, 3.55, 0.42), (0.5, 1.2, 0.84), 0, 0.02)
    tube(wool, (-2.2, 4.1, 0.2), 0.19, 0.4)
    r = random.Random(3)
    for _ in range(26):
        a, up = r.uniform(0, 6.28), r.uniform(0.5, 1.5)
        o = ball(leaf, (-2.2 + 0.28 * math.cos(a) * r.random(), 4.1 + 0.28 * math.sin(a) * r.random(), up), 0.12)
        o.scale = (0.13, 0.05, 0.2)
        o.rotation_euler = (r.uniform(-0.8, 0.8), r.uniform(-0.8, 0.8), a)
    for x, z, w, h in ((-1.35, 1.65, 0.62, 0.46), (-0.62, 1.72, 0.42, 0.58)):
        box(walnut, (x, DEEP - 0.02, z), (w, 0.035, h))
        box(white, (x, DEEP - 0.041, z), (w - 0.07, 0.01, h - 0.07))
    box(white, (-WIDE / 2 + 0.01, 1.7, 1.02), (0.05, 0.86, 2.04))
    box(white, (WIDE / 2 - 0.01, 1.3, 1.02), (0.05, 0.86, 2.04))


room()
window()
lamps()
furniture()
if not DARK:
    sun = bpy.data.lights.new('sky', 'AREA')
    sun.shape, sun.size, sun.size_y, sun.energy, sun.color = 'RECTANGLE', 0.95, 1.6, 95, (0.86, 0.93, 1)
    o = bpy.data.objects.new('sky', sun)
    o.location, o.rotation_euler = ((LEFT + RIGHT) / 2, DEEP + 0.14, 1.45), (-math.pi / 2, 0, 0)
    o.visible_camera = False
    scene.collection.objects.link(o)

world = bpy.data.worlds.new('none')
scene.world = world
eye = bpy.data.cameras.new('eye')
eye.type, eye.panorama_type = 'PANO', 'EQUIRECTANGULAR'
o = bpy.data.objects.new('eye', eye)
# It looks at the reader, so its left is the right of the wall. pack turns that round.
o.location, o.rotation_euler = EYE, (math.pi / 2, 0, 0)
scene.collection.objects.link(o)
scene.camera = o
scene.render.engine = 'CYCLES'
scene.cycles.samples, scene.cycles.use_denoising = 160, True
scene.cycles.max_bounces, scene.cycles.diffuse_bounces = 7, 5
scene.cycles.sample_clamp_indirect = 8
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 512, 256, 100
scene.render.image_settings.file_format = 'OPEN_EXR'
scene.render.image_settings.color_depth = '16'
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
