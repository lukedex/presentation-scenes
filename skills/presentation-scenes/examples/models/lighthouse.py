"""Example model script: a lighthouse on rocks (about 9 units tall). Bake and export it with:
  blender -b --python ../../blender/bake_export.py -- --model lighthouse.py --out lighthouse.glb
Parts named part_<name> stay separate so the deck can move them; here the lamp, which the deck lights up.
"""
import math

import bpy


def mat(name, colour, rough=.6, emit=None, strength=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m


def put(obj, name, m, smooth=True):
    obj.name = name
    obj.data.materials.append(m)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


WHITE, RED, DARK = mat('white', (.85, .83, .78), .5), mat('red', (.55, .06, .05), .45), mat('dark', (.05, .06, .08), .4)
ROCK = mat('rock', (.16, .16, .17), .9)
LAMP = mat('lamp', (1, .85, .5), .2, emit=(1, .8, .45), strength=8)

# Rocks: squashed, lumpy spheres
for i, (x, z, r) in enumerate([(0, 0, 3.2), (2.6, 1.2, 1.6), (-2.4, 1.4, 1.4), (1.2, -2.5, 1.5), (-1.8, -1.9, 1.2)]):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(x, z, -r * .55))
    o = bpy.context.object
    o.scale = (1, 1, .55)
    for v in o.data.vertices:
        v.co *= 1 + .12 * math.sin(v.co.x * 3.1 + i) * math.cos(v.co.y * 2.7 + v.co.z * 1.9)
    put(o, f'rock{i}', ROCK)

# Tower: four tapering bands, red and white
H, BANDS, R0, R1 = 6.0, 4, 1.25, .8
for i in range(BANDS):
    a, b = i / BANDS, (i + 1) / BANDS
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=R0 + (R1 - R0) * a, radius2=R0 + (R1 - R0) * b,
                                    depth=H / BANDS, location=(0, 0, .6 + H * (a + b) / 2))
    put(bpy.context.object, f'band{i}', RED if i % 2 else WHITE)

top = .6 + H
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.15, depth=.18, location=(0, 0, top + .09))
put(bpy.context.object, 'gallery', DARK)
bpy.ops.mesh.primitive_torus_add(major_radius=1.08, minor_radius=.035, location=(0, 0, top + .55))
put(bpy.context.object, 'rail', DARK)
for k in range(12):   # railing posts
    t = k / 12 * math.tau
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.03, depth=.45, location=(1.08 * math.cos(t), 1.08 * math.sin(t), top + .4))
    put(bpy.context.object, f'post{k}', DARK, smooth=False)

# Lamp room: glowing glass, kept as a part so the deck can brighten it
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.62, depth=.95, location=(0, 0, top + .66))
put(bpy.context.object, 'part_lamp', LAMP)
bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=.85, radius2=.08, depth=.8, location=(0, 0, top + 1.53))
put(bpy.context.object, 'roof', RED)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.12, location=(0, 0, top + 2.0))
put(bpy.context.object, 'knob', DARK)

# Door and windows
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.2, 1.15))
o = bpy.context.object; o.scale = (.5, .12, .9)
put(o, 'door', DARK, smooth=False)
for z in (3.1, 5.2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -(R0 + (R1 - R0) * (z - .6) / H) + .02, z))
    o = bpy.context.object; o.scale = (.28, .1, .42)
    put(o, f'window{z}', DARK, smooth=False)

# Light: low warm sun from the side, cool dusk sky, and the lamp's own glow
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy = 3.2
sun.data.color = (1, .82, .62)
sun.rotation_euler = (math.radians(62), 0, math.radians(-55))
bpy.context.scene.collection.objects.link(sun)
w = bpy.data.worlds.new('dusk')
w.use_nodes = True
bg = w.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (.08, .12, .24, 1)
bg.inputs['Strength'].default_value = 1.2
bpy.context.scene.world = w
glow = bpy.data.objects.new('lamp_light', bpy.data.lights.new('lamp_light', 'POINT'))
glow.data.energy = 120
glow.data.color = (1, .8, .5)
glow.location = (0, 0, top + .66)
bpy.context.scene.collection.objects.link(glow)
