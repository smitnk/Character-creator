# Run with Blender 4.3.2. Store one mesh and material slots, no scripts.
import bpy,struct,os,json
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
m=bpy.data.meshes.new('Character')
o=bpy.data.objects.new('Character',m)
bpy.context.collection.objects.link(o)
v=[(i*.125,i%3+.125,i*.002) for i in range(13)]
faces=[(0,i+1,i+2) for i in range(9)]+[(10,11,12)]
m.from_pydata(v,[],faces,shade_flat=False)
for i in range(32):
 a=bpy.data.materials.new('Colour_%02d'%i)
 a.diffuse_color=(.0123+i*.02,.723,.817,1.)
 m.materials.append(a)
for i,p in enumerate(m.polygons):p.material_index=i+1
bpy.context.view_layer.objects.active=o
o.select_set(True)
bpy.context.scene.render.engine='CYCLES'
for s in bpy.data.screens:
 for a in s.areas:
  if a.type=='VIEW_3D':
   a.spaces.active.shading.color_type='MATERIAL'
   a.spaces.active.region_3d.view_distance=3.5
   a.spaces.active.region_3d.view_location=(0,0,.8)
bpy.ops.wm.save_as_mainfile(filepath='/tmp/template.blend',compress=False)
bpy.ops.export_scene.fbx(filepath='/tmp/template.fbx',use_selection=True,add_leaf_bones=False,bake_anim=False, use_mesh_modifiers=False,apply_unit_scale=True,bake_space_transform=True)
