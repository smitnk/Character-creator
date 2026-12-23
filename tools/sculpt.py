"""Blender asset bakery. Run in the project root after packing the CC0 proxies.
Modelling units here are right-handed X/Y-up; rotate objects for the Blender stage.
"""
import bpy, bmesh, math, struct, json, os, zipfile
from math import cos,sin,pi,sqrt,exp
import numpy as np
from mathutils import Vector,geometry
from mathutils.bvhtree import BVHTree
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path('build')
out.mkdir(exist_ok=True)
pack=zipfile.ZipFile(out/'sculpt.zip','w',zipfile.ZIP_DEFLATED,compresslevel=7)
library=bpy.context.scene.collection
def collection(name):
 c=bpy.data.collections.new(name);library.children.link(c);return c
def material(name,rgb):
 m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);return m
skin=material('Apricot',(.95,.52,.32));cloth=material('Cerulean',(.07,.32,.52));denim=material('Indigo',(.06,.09,.19))
def activate(obj):
 bpy.context.view_layer.objects.active=obj
 obj.select_set(True)
def make(name,v,f,c,mat):
 data=bpy.data.meshes.new(name)
 data.from_pydata(v,[],f);data.update()
 obj=bpy.data.objects.new(name,data)
 c.objects.link(obj);data.materials.append(mat)
 obj.rotation_euler.x=pi/2
 activate(obj)
 return obj
def apply(obj,kind,**opts):
 activate(obj)
 mod=obj.modifiers.new(kind,kind)
 for k,v in opts.items():setattr(mod,k,v)
 bpy.ops.object.modifier_apply(modifier=mod.name)
def loft(rows,n=24):
 start=len(vertices)
 for j,(x,y,z,w,d,*rot) in enumerate(rows):
  rot=rot[0] if rot else 0
  for i in range(n):
   a=i*2*pi/n;r=w*sin(a)
   vertices.append((x+r*cos(rot),y+r*sin(rot),z+d*cos(a)))
   if j:
    a=start+(j-1)*n+i;b=start+(j-1)*n+(i+1)%n
    faces.append((a,b,b+n,a+n))
 faces.extend([list(range(start,start+n))[::-1],list(range(len(vertices)-n,len(vertices)))])
def oval(x,y,z,w,h,d,angle=0):
 rows=[]
 for j in range(15):
  t=(j/14-.5)*3.13;l=sin(t)*h
  rows.append((x-l*sin(angle),y+l*cos(angle),z,w*cos(t),d*cos(t),angle))
 loft(rows,18)
def clear():
 global vertices,faces
 vertices=[];faces=[]
def union(name,c,mat,step,limit):
 obj=make(name,vertices,faces,c,mat)
 obj.data.remesh_voxel_size=step
 obj.data.use_remesh_fix_poles=True
 bpy.ops.object.voxel_remesh()
 apply(obj,'SMOOTH',factor=.64,iterations=6)
 apply(obj,'DECIMATE',ratio=min(1,limit/(len(obj.data.polygons)*2)))
 return obj
def array(obj):
 mesh=obj.data
 mesh.calc_loop_triangles()
 coords=np.empty(len(mesh.vertices)*3,np.float32)
 mesh.vertices.foreach_get('co',coords)
 tri=np.empty(len(mesh.loop_triangles)*3,np.int32)
 mesh.loop_triangles.foreach_get('vertices',tri)
 mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),bool))
 return coords.reshape(-1,3),tri.reshape(-1,3)
def write(key,obj,bindings=None):
 p,t=array(obj)
 assert len(p)<65535 and np.isfinite(p).all()
 data=struct.pack('<II',len(p),t.size)+np.rint(p*3400).astype('<i2').tobytes()+t.astype('<u2').tobytes()
 if bindings:
  tree,tri,base=bindings
  ids=[];weights=[]
  for v in p:
   q,n,j,dist=tree.find_nearest(Vector(v))
   verts=tri[j];ids.append(verts)
   w=geometry.barycentric_transform(q,*[Vector(base[i]) for i in verts],Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1)))
   weights.append(w)
  data+=np.array(ids,dtype='<u2').tobytes()+np.rint(np.clip(weights,0,1)*65535).astype('<u2').tobytes()
 pack.writestr(key,data)
def arm(side,radii):
 loft([(side*(.158+.295*t),.866-.267*t,.028*t,r,r*.95,side*.833) for t,r in radii[::-1]])
def leg(side,radii):
 loft([(side*(.094+.029*t),.495-.412*t,.011*sin(t*3.14),w,d) for t,w,d in radii[::-1]])
def torso(rows):
 loft([(0,y,0,w,d) for y,w,d in rows],32)
def shape(fem,mini):
 clear()
 k=1.1 if mini else 1
 torso([(.407,.066,.072),(.435,.141,.1),(.505,.168 if fem else .15,.129),(.574,.149,.117),(.661,.119 if fem else .147,.105),(.754,.144,.12),(.818,.162,.123),(.876,.158 if fem else .187,.103),(.901,.108,.084),(.925,.066,.067),(.993,.064,.065),(1.05,.072,.073)])
 for a in [-1,1]:
  leg(a,[(0,.086,.122),(.19,.092*k,.106*k),(.39,.077*k,.085*k),(.51,.068*k,.072*k),(.67,.075*k,.08*k),(.9,.058*k,.058*k),(1.06,.055*k,.056*k)])
  oval(.124*a,.066,.034,.08*k,.067,.134*k)
  oval(.124*a,.05,.111,.084*k,.05,.076*k)
  oval(.158*a,.847,0,.066*k,.065*k,.072*k)
  arm(a,[(-.1,.057*k),(.1,.064*k),(.36,.057*k),(.5,.047*k),(.62,.055*k),(.94,.04*k),(1,.041*k)])
  oval(.47*a,.578,.032,.058*k,.078*k,.045*k,.84*a)
  oval(.447*a,.594,.073,.025,.051,.027,.37*a)
  for j in range(4 if not mini else 1):
   q=(j-1.5)*.023 if not mini else 0
   oval((.509+q*.68)*a,.549+q*.72,.035-q*.44,.016 if not mini else .058,.047-.007*abs(j-1),.019 if not mini else .05,.83*a)
 return union(('SD' if mini else 'Chibi')+(' F' if fem else ' M'),body,skin,.0085,11500)
body=collection('01 | Sculpted bodies')
for v in range(4):
 obj=shape(v%2,v>=2);obj.location.x=v*1.55
 write('body'+str(v),obj)
# Sculpt flattened face, tapered chin, soft under-eye cheeks and an occipital bulge.
for i,(flat,taper,cheek,front) in enumerate([(.43,.105,.065,.85),(.495,.18,.035,.78),(.355,.05,.05,.69),(.385,.0,.085,.8)]):
 clear()
 rows=[]
 for j in range(35):
  y=-cos(.01+j*(pi-.02)/34)
  width=(1-y*y)**flat*(1+taper*min(0,y)+cheek*exp(-((y+.52)/.235)**2))
  rows.append((0,y,0,width,(1-y*y)**(flat+.025)))
 loft(rows,56)
 vertices=[(x,y,z*(1.025-.065*y)+.05*max(0,-y) if z<0 else z*(1+.12*x*x)+.06*exp(-((y+.46)/.28)**2)) for x,y,z in vertices]
 obj=make(['Pip','Luma','Miso','Bean'][i]+' • head',vertices,faces,body,skin)
 apply(obj,'SUBSURF',levels=1)
 obj.location=(i*1.55,0,1.36);obj.scale=(.385,.35,.334)
 write('head'+str(i),obj)
# Closed cloth volumes, then trim openings by bisecting the sleeve, neck and hem.
def block(pants):
 clear()
 if pants:
  torso([(.38,.098,.078),(.405,.158,.12),(.47,.184,.145),(.54,.178,.142),(.606,.153,.127),(.651,.144,.12)])
  for a in [-1,1]:
   leg(a,[(-.1,.092,.125),(.1,.101,.134),(.36,.092,.111),(.52,.084,.096),(.72,.087,.097),(1.15,.078,.086)])
 else:
  torso([(.274,.196,.175),(.421,.196,.17),(.538,.19,.163),(.665,.176,.142),(.761,.178,.148),(.823,.183,.147),(.88,.175,.129),(.915,.154,.104),(.942,.088,.085),(.978,.076,.081),(1.01,.076,.079)])
  for a in [-1,1]:
   oval(a*.166,.852,0,.094,.074,.095)
   arm(a,[(-.08,.074),(.04,.086),(.22,.085),(.43,.081),(.55,.073),(.84,.073),(1.15,.065)])
 obj=union('Pattern',patterns,denim if pants else cloth,.013,5600)
 return obj
patterns=collection('02 | Dress forms')
patterns.hide_render=True
sleeves=[[1,.39,.95,.74,.5,.44,.95,1,.47,.56,.98,1,.74,.36,1,.54,.87,1,.84,1],[.39,.36,.34,.43,.39,.48,.47,.45,1,.75,.48,.11,.74,.3,.62,.46,.49,.32,.42,.49]]
legs=[1,1,1,1,.96,1,.98,.98,.91,.72,.49,.32,.95,1,.95,.53,.38,1,1,.87]
def hem(g,i):
 return (1.3 if i==16 else 1.13 if i==15 else 1.04) if g==0 else (.72 if i==13 else 1.16 if i==14 else 1.04)
def cut(obj,group,i,adult,c):
 o=obj.copy();o.data=obj.data.copy();c.objects.link(o)
 o.name=('Shirt','Tee','Pants')[group]+' %02d'%(i+1)
 bm=bmesh.new();bm.from_mesh(o.data)
 def trim(pt,no):
  geo=list(bm.verts)+list(bm.edges)+list(bm.faces)
  bmesh.ops.bisect_plane(bm,geom=geo,dist=.00001,plane_co=pt,plane_no=no,clear_outer=True)
 if group==2:
  t=legs[i];trim((0,1.55-9.05*t if adult else .495-.412*t,0),(0,-1,0))
  if not adult:trim((0,.566,0),(0,1,0))
 else:
  t=sleeves[group][i]
  # Both lateral trims use a signed longitudinal coordinate per sleeve.
  for a in [-1,1]:
   if adult:
    x=1.84+2.5*t;y=5.16-2.81*t;z=1.65*max(0,2*t-1)
    no=Vector((a*.75,-.64,.61*max(0,2*t-1)))
    threshold=1.79
   else:
    x=.158+.295*t;y=.866-.267*t;z=0
    no=Vector((a*.74,-.67,0));threshold=.197
   # Split only the sleeve. The plane also crosses the main panel.
   def isarm(p):return a*p.x>threshold and (a*p.x>(2.12 if adult else .204) or p.y>(3.7 if adult else .69))
   verts=[v for v in bm.verts if isarm(v.co)]
   edges=[e for e in bm.edges if all(isarm(v.co) for v in e.verts)]
   fs=[f for f in bm.faces if all(isarm(v.co) for v in f.verts)]
   bmesh.ops.bisect_plane(bm,geom=verts+edges+fs,dist=.00002,plane_co=(a*x,y,z),plane_no=no,clear_outer=True)
  if not adult:
   trim((0,.944 if i!=12 else .971,0),(0,1,0))
   trim((0,.901-.401*hem(group,i),0),(0,-1,0))
  elif group==1 and i==13:trim((0,2.11,0),(0,-1,0))
 # Cut colour breaks through polygons to keep the seams straight.
 def seam(x,y,nx=0,ny=1):
  geo=list(bm.verts)+list(bm.edges)+list(bm.faces)
  bmesh.ops.bisect_plane(bm,geom=geo,dist=.00005,plane_co=(x,y,0),plane_no=(nx,ny,0))
 if group!=2:
  for a in [-1,1]:
   seam(a*(1.89 if adult else .196),0,1,0)
   for k in ([.055,.082] if group==0 and i in [0,5,7,11,14,17] or group==1 and i==2 else [.055]):
    if adult:seam(a*1.84,5.16-2.65*(t-k)/.48,a*.52,-.48)
    else:seam(a*.158,.866-.1583*(t-k)/.267,a*.295,-.267)
  if group==1:
   for k in {5:[j/13 for j in range(1,14)],7:[.57],10:[.36,.44,.5,.58],15:[.34],19:[.29,.71]}.get(i,[]):
    seam(0,5.77-5.44*k if adult else .901-.401*k)
 else:
  for k in {4:[t-.08],8:[t-.1],11:[t-.055],12:[t-.095],16:[t-.1],17:[.064]}.get(i,[]):
   seam(0,1.55-9.05*k if adult else .495-.412*k)
 bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
 bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00042)
 bmesh.ops.triangulate(bm,faces=list(bm.faces))
 bm.to_mesh(o.data);bm.free();o.data.validate()
 if not adult:
  apply(o,'SMOOTH',iterations=1,factor=.13)
 return o
def humanblock(pants):
 k='clothes.'+('toigo_wool_pants' if pants else 'toigo_fisherman_sweater')+'.'
 a=np.load('app/src/main/assets/assets.npz')
 v=np.load('app/src/main/assets/body.npz')['verts']
 base=(v[a[k+'refs']]*a[k+'w'][:,:,None]).sum(axis=1)+a[k+'off']
 fs=[[int(q) for q in dict.fromkeys(row)] for row in a[k+'faces']]
 o=make('Fitted pattern',base.tolist(),fs,patterns,denim if pants else cloth)
 pts,tris=array(o)
 tree=BVHTree.FromPolygons(pts.tolist(),tris.tolist(),all_triangles=True)
 apply(o,'SMOOTH',iterations=3,factor=.48)
 return o,(tree,tris,pts)
for large in [False,True]:
 blocks=[humanblock(p) if large else (block(p),None) for p in [False,True]]
 for group in range(3):
  cat=collection(('Human' if large else 'Mini')+' / '+['Shirts','Tees','Trousers'][group])
  for i in range(20):
   obj,binding=blocks[int(group==2)]
   o=cut(obj,group,i,large,cat)
   o.location=(i%5*1.35,-(group*4+i//5+1)*1.4-(18 if large else 0),.7 if large else 0)
   if large:o.scale=(.09,.09,.09)
   write(('H' if large else 'T')+str(group)+'_'+str(i),o,binding)
   if not i%5:print('CUT',large,group,i,flush=True)
patterns.hide_viewport=True
for screen in bpy.data.screens:
 for a in screen.areas:
  if a.type=='VIEW_3D':a.spaces.active.shading.color_type='MATERIAL'
pack.close()
bpy.ops.wm.save_as_mainfile(filepath=str((out/'Pattern-Library.blend').resolve()),compress=True)
