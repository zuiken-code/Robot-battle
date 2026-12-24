"""Generate source scenes and game assets in a clean Blender session only.
    blender --background --factory-startup --python art/blender/build.py
"""
from pathlib import Path
import bpy
from mathutils import Vector
directory=Path(ART_ROOT) if 'ART_ROOT' in globals() else Path(__file__).resolve().parent
blends=directory/'scenes'
assets=directory.parents[1]/'src/model/blender'
for path in (blends,assets): path.mkdir(parents=True,exist_ok=True)
for file in ['geometry.py','chassis.py','arms.py','helm.py','wings.py']:
    exec(compile((directory/file).read_text(encoding='utf-8'),file,'exec'),globals())
if bpy.data.filepath or not set(o.name for o in bpy.data.objects).issubset({'Cube','Light','Camera'}):
    raise RuntimeError('Use a fresh factory-startup session.')
scene=bpy.context.scene
for o in list(scene.objects): bpy.data.objects.remove(o,do_unlink=True)
# Studio lights do not enter the GLBs. The editable Blender document retains each part.
def stage():
    target=Vector((0,0,3.1))
    for label,point,power,size,col in [
            ('Key',(-5,-7,11),1250,6,(1,.93,.91)), ('Rim',(3,5,9),1640,5,(.72,.83,1.0)),
            ('Fill',(6,-3,6),720,6,(.77,.83,1.0))]:
        light=bpy.data.lights.new(label,'AREA')
        light.energy=power
        light.shape='DISK'
        light.size=size
        light.color=col
        obj=attach(None,bpy.data.objects.new(label,light))
        obj.location=point
        obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
        obj.hide_set(True)
    lens=bpy.data.cameras.new('Presentation')
    lens.type='ORTHO'
    lens.ortho_scale=10.85
    camera=attach(None,bpy.data.objects.new('Presentation',lens))
    scene.camera=camera
    camera.location=(8.4,-16,3.84)
    camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler()
    lens.shift_x=.055
    camera.hide_set(True)
    scene.world.color=(.25,.26,.29)
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(.55,.59,.72,1)
    bg.inputs['Strength'].default_value=.64
    scene.render.engine='CYCLES'
    scene.cycles.samples=12
    scene.render.film_transparent=True
    scene.render.resolution_x=1536
    scene.render.resolution_y=1080
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='Khronos PBR Neutral'
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_extras=False
            space.overlay.show_floor=False
            space.overlay.show_axis_x=False
            space.overlay.show_axis_y=False
            space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True
            space.shading.cavity_type='WORLD'
            space.region_3d.view_perspective='ORTHO'
            space.region_3d.view_rotation=camera.rotation_euler.to_quaternion()
            space.region_3d.view_distance=12
            space.region_3d.view_location=target+Vector((.48,.18,0))
stage()
bpy.context.preferences.filepaths.save_version=0
for i,(code,name) in enumerate([('VX-01','vesper'),('AT-07','stratus'),('RV-12','regulus')]):
    print('Building',name)
    scene.name=code+' / '+name.title()
    col=scene.collection.children[0]
    col.name=scene.name
    root=pivot(None,name,(0,0,0))
    col.objects.link(root)
    scene.collection.objects.unlink(root)
    legs_and_skirts(root,i)
    trunk=body(root,i)
    arms(trunk,i)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for obj in col.objects: obj.select_set(True)
    bpy.context.view_layer.objects.active=root
    assert len([o for o in col.objects if o.get('rig')=='wing'])==2
    assert len([o for o in col.objects if o.get('rig')=='muzzle'])==1
    assert len([o for o in col.objects if o.get('rig')=='optic'])==2
    n=len(col.objects)
    glb=assets/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_extras=True,use_selection=True,
        export_cameras=False,export_lights=False,export_animations=False,export_yup=True,export_materials='EXPORT')
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(blends/(name+'.blend')),copy=True,compress=True)
    print('DONE',code,name,n,'nodes,',glb.stat().st_size,'bytes',bpy.app.version_string)
    for o in list(col.objects): bpy.data.objects.remove(o,do_unlink=True)
