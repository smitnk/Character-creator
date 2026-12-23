import bpy,sys
for file in sys.argv[sys.argv.index('--')+1:]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if file.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=file,load_ui=False)
 elif file.endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=file)
 else: bpy.ops.import_scene.gltf(filepath=file)
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
 assert meshes
 print('CHECK',file,len(meshes),sum(len(o.data.vertices) for o in meshes),sum(len(o.data.polygons) for o in meshes),max(max(o.dimensions) for o in meshes),len(bpy.data.armatures))
 for o in meshes:
  assert not o.data.validate(verbose=True),o.name
 print('FIRST',list(meshes[0].data.materials[0].diffuse_color))
