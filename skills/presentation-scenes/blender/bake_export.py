"""Bake lighting into textures and export a .glb model for a presentation-scenes deck (Polished level).

Runs Blender with no window. A "model script" builds the objects, materials and lights; this script then bakes
the light (shadows, bounce light, glow) into textures and exports one small .glb that the deck shows with no
lighting cost of its own.

  blender -b --python bake_export.py -- --model my_model.py --out models/my_model.glb
  blender -b scene.blend --python bake_export.py -- --out models/scene.glb     (an existing .blend file)

Options: --size 1024 (texture size for the main body) · --samples 64 (more = smoother, slower)
         --lite (half-size textures, simpler meshes: for the backup copy of a Showpiece deck)

Naming in the model script:
  part_<name>     baked separately and kept as its own piece, so the deck can move it: model.part('<name>')
  nobake_<name>   exported with its plain material, not baked (rarely needed)
  everything else is joined into one body with one texture (fastest to bake, smallest file).
"""
import argparse
import math
import os
import runpy
import sys
import tempfile

import bpy

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--model')
ap.add_argument('--out', required=True)
ap.add_argument('--size', type=int, default=1024)
ap.add_argument('--samples', type=int, default=64)
ap.add_argument('--lite', action='store_true')
a = ap.parse_args(argv)
size = a.size // 2 if a.lite else a.size
out = os.path.abspath(a.out)
tmp = tempfile.mkdtemp(prefix='bake_')

if a.model:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    runpy.run_path(os.path.abspath(a.model), run_name='__main__')

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = a.samples
scene.cycles.device = 'CPU'
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.margin = 8

# Some light, if the model script added none
if not any(o.type == 'LIGHT' for o in scene.objects):
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3
    sun.rotation_euler = (math.radians(50), 0, math.radians(35))
    scene.collection.objects.link(sun)
if scene.world is None:
    scene.world = bpy.data.worlds.new('world')
    scene.world.color = (.05, .06, .1)


def select_only(objs, active):
    for o in scene.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


def grey():
    m = bpy.data.materials.new('grey')
    m.diffuse_color = (.6, .6, .6, 1)
    return m


# 1. Freeze modifiers into plain meshes, give every object its own materials
meshes = [o for o in scene.objects if o.type == 'MESH' and not o.hide_render]
if not meshes:
    sys.exit('No mesh objects to bake.')
dg = bpy.context.evaluated_depsgraph_get()
for o in meshes:
    if a.lite and len(o.data.polygons) > 1500:
        d = o.modifiers.new('lite', 'DECIMATE')
        d.ratio = .5
        dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear()
    o.data = me
    if not me.materials:
        me.materials.append(grey())
    for i, m in enumerate(me.materials):
        me.materials[i] = (m or grey()).copy()

# 2. Join everything except parts into one body
body = [o for o in meshes if not o.name.startswith(('part_', 'nobake_'))]
if len(body) > 1:
    select_only(body, body[0])
    bpy.ops.object.join()
if body:
    body[0].name = 'body'
targets = [o for o in scene.objects if o.type == 'MESH' and not o.hide_render and not o.name.startswith('nobake_')]

# 3. Bake each target into its own texture
for o in targets:
    me = o.data
    uv = me.uv_layers.new(name='bake')
    me.uv_layers.active = uv            # bake into this one; materials still read their own UVs
    select_only([o], o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.01)
    bpy.ops.object.mode_set(mode='OBJECT')

    s = size if o.name == 'body' else max(256, size // 2)
    img = bpy.data.images.new(o.name + '_light', s, s)
    for m in me.materials:
        m.use_nodes = True
        nodes = m.node_tree.nodes
        for n in nodes:
            n.select = False
        n = nodes.new('ShaderNodeTexImage')
        n.image = img
        n.select = True
        nodes.active = n
    print(f'Baking {o.name} ({s}px, {a.samples} samples)...', flush=True)
    bpy.ops.object.bake(type='COMBINED', margin=8, use_clear=True)
    img.filepath_raw = os.path.join(tmp, o.name + '.png')
    img.file_format = 'PNG'
    img.save()

    # Swap the materials for one plain material showing the baked texture
    bm = bpy.data.materials.new(o.name + '_baked')
    bm.use_nodes = True
    bsdf = next(n for n in bm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = bm.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = img
    bm.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bm['baked'] = 1                      # tells the deck: show as is, no lighting
    me.materials.clear()
    me.materials.append(bm)
    for layer in list(me.uv_layers):
        if layer.name != 'bake':
            me.uv_layers.remove(layer)
    me.uv_layers['bake'].active_render = True

# 4. Export the meshes only
for o in scene.objects:
    o.hide_set(o.type != 'MESH')
select_only([o for o in scene.objects if o.type == 'MESH'], None)
os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_extras=True,
                          export_image_format='JPEG', export_yup=True, export_apply=True)
print(f'Exported {out} ({os.path.getsize(out) // 1024} KB)', flush=True)
