"""Faceted hard-surface helpers. Dimensions are in the game's +Y-up frame."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
from math import sin, cos, pi
palette = {
    'white':'#e0e4f9','pearl':'#b8bedc','ice':'#828aa9',
    'blue':'#2147ab','navy':'#23356f','dark':'#282b46',
    'joint':'#454764','black':'#171828','red':'#a42a4d',
    'rose':'#c14165','wine':'#691f40','gold':'#ffcb3f','glow':'#08d3b2',
    'barrel':'#343449','barrel2':'#484961','ruby':'#bb243d'
}
def xyz(p):
    return Vector((p[0],-p[2],p[1]))

def material(col):
    value=palette.get(col,col)
    tag='Flight | '+col
    if tag in bpy.data.materials: return bpy.data.materials[tag]
    rgb=[int(value[n:n+2],16)/255 for n in (1,3,5)]
    rgb=tuple(c/12.92 if c<.04045 else ((c+.055)/1.055)**2.4 for c in rgb)+(1.,)
    m=bpy.data.materials.new(tag)
    m.diffuse_color=rgb
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=rgb
    metal=col in ('barrel','barrel2','joint','black','dark')
    bs.inputs['Metallic'].default_value=.39 if metal else .14
    bs.inputs['Roughness'].default_value=.45 if metal else .51
    if col=='glow':
        bs.inputs['Emission Color'].default_value=rgb
        bs.inputs['Emission Strength'].default_value=1.12
    return m

def attach(parent,obj):
    collection=parent.users_collection[0] if parent else bpy.context.scene.collection
    collection.objects.link(obj)
    obj.parent=parent
    return obj

def pivot(parent,name,point):
    obj=attach(parent,bpy.data.objects.new(name,None))
    obj.empty_display_type='PLAIN_AXES'
    obj.empty_display_size=.064
    obj.location=xyz(point)
    obj['rig']=name
    return obj

def piece(parent,name,color,bm,bevel):
    if len(bm.faces)==0: raise ValueError('empty solid: '+name)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    if bevel>0:
        bmesh.ops.dissolve_limit(bm,angle_limit=.012,verts=list(bm.verts),edges=list(bm.edges))
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,affect='EDGES',segments=1,clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    origin=sum((v.co for v in bm.verts),Vector())/len(bm.verts)
    bmesh.ops.translate(bm,verts=list(bm.verts),vec=-origin)
    mesh=bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material(color))
    mesh.update()
    obj=attach(parent,bpy.data.objects.new(name,mesh))
    obj.location=origin
    return obj

def hull(parent,name,color,points,bevel=.012):
    bm=bmesh.new()
    for p in points: bm.verts.new(xyz(p))
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
    bmesh.ops.convex_hull(bm,input=list(bm.verts),use_existing_faces=False)
    loose=[v for v in bm.verts if not v.link_faces]
    if loose: bmesh.ops.delete(bm,geom=loose,context='VERTS')
    return piece(parent,name,color,bm,bevel)

def plate(parent,name,color,points,depth=.1,bevel=.012):
    bm=bmesh.new()
    top=[bm.verts.new(xyz(p)) for p in points]
    back=[bm.verts.new(v.co+Vector((0,depth,0))) for v in top]
    bm.faces.new(top)
    bm.faces.new(back[::-1])
    for j in range(len(top)): bm.faces.new([top[j-1],top[j],back[j],back[j-1]])
    return piece(parent,name,color,bm,bevel)

def box(parent,name,color,center,size,bevel=.012):
    return hull(parent,name,color,[(center[0]+s*size[0]/2,center[1]+t*size[1]/2,center[2]+u*size[2]/2)
        for s in (-1,1) for t in (-1,1) for u in (-1,1)],bevel)

def rod(parent,name,color,a,b,r1,r2=None,sides=8):
    if r2 is None: r2=r1
    a=Vector(a)
    b=Vector(b)
    w=(b-a).normalized()
    u=w.orthogonal().normalized()
    v=w.cross(u)
    points=[p+(u*cos(t*pi*2/sides)+v*sin(t*pi*2/sides))*r for p,r in ((a,r1),(b,r2)) for t in range(sides)]
    return hull(parent,name,color,points,min(r1,r2)*.056)

def rail(parent,name,color,base,end,wh0,wh1=None,bevel=.012):
    # Tapered rectangular section. 'base' and 'end' define its centreline.
    a,b=Vector(base),Vector(end)
    w=(b-a).normalized()
    v=w.cross(Vector((1,0,0))).normalized()
    u=v.cross(w)
    wh1=wh1 or wh0
    return hull(parent,name,color,[p+u*x*width*.5+v*y*height*.5 for p,(width,height) in [(a,wh0),(b,wh1)]
         for x in (-1,1) for y in (-1,1)],bevel)
