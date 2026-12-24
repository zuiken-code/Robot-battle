"""Export the currently saved, edited flight model. Run in Blender 5.3."""
from pathlib import Path
import sys
import bpy

scene_file=Path(bpy.data.filepath)
if scene_file.stem not in ('vesper','stratus','regulus') or scene_file.parent.name!='scenes':
    raise ValueError('Open one of the three source files in art/blender/scenes.')
root=next(o for o in bpy.context.scene.objects if o.get('rig')==scene_file.stem)
nodes=[root,*root.children_recursive]
roles=[o.get('rig') for o in nodes]
for name,n in dict(wing=2,hip=2,knee=2,ankle=2,shoulder=2,elbow=2,torso=1,head=1,muzzle=1,exhaust=2).items():
    if roles.count(name)!=n: raise ValueError('Unexpected mount count: '+name)
if roles.count('beam rifle')!=1: raise ValueError('Missing beam rifle')
target=scene_file.parents[3]/'src/model/blender'/(scene_file.stem+'.glb')
target.parent.mkdir(exist_ok=True,parents=True)
print('CHECK',scene_file.name,bpy.app.version_string,'nodes',len(nodes),'meshes',sum(o.type=='MESH' for o in nodes))
if '--check-only' not in sys.argv:
    bpy.ops.object.select_all(action='DESELECT')
    for obj in nodes: obj.select_set(True)
    bpy.context.view_layer.objects.active=root
    bpy.ops.export_scene.gltf(filepath=str(target),export_yup=True,export_format='GLB',export_extras=True,
        use_selection=True,export_cameras=False,export_lights=False,export_animations=False,export_materials='EXPORT')
    print('EXPORTED',target)
