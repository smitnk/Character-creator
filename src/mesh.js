import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const V=(...p)=>new T.Vector3(...p), mix=(a,b,x)=>a+(b-a)*x, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
export function tint(c,k){return '#'+new T.Color(c).multiplyScalar(k).getHexString()}
export class Model {
  root=new T.Group()
  bones=[]
  ids={}
  mats=new Map()
  joint(name,parent,p){
    const b=new T.Bone(); b.name=name
    this.ids[name]=this.bones.length;this.bones.push(b)
    b.position.set(...p); b.rest=b.position.clone()
    if(parent){const a=this.bones[this.ids[parent]];b.position.sub(a.rest);a.add(b)}
    else this.root.add(b)
  }
  mesh(name,geo,color,bone,map=null,alpha=false){
    const key=[color,map?.name,alpha].join(':')
    if(!this.mats.has(key)){
      let mat=new T.MeshStandardMaterial({color,map,roughness:.79,side:T.DoubleSide,alphaTest:alpha?.39:0})
      mat.name=name; this.mats.set(key,mat)
    }
    const mat=this.mats.get(key), mesh=new T.Mesh(geo,mat)
    mesh.name=name
    const count=geo.attributes.position.count
    const idx=new Uint16Array(count*4),w=new Float32Array(count*4)
    for(let i=0;i<count;i++){
      let entry=typeof bone=='function'?bone(i):bone
      if(typeof entry=='string'){idx[i*4]=this.ids[entry];w[i*4]=1}
      else {
        const a=entry?.length?entry:[[1,0]]
        let sum=0
        for(let j=0;j<Math.min(a.length,4);j++){
          idx[i*4+j]=a[j][0]>0?a[j][1]:0;sum+=a[j][0];w[i*4+j]=a[j][0]
        }
        for(let j=0;j<4;j++)w[i*4+j]/=sum||1
      }
    }
    geo.setAttribute('skinIndex',new T.BufferAttribute(idx,4))
    geo.setAttribute('skinWeight',new T.BufferAttribute(w,4))
    this.root.add(mesh)
    return mesh
  }
  indexed(name,pos,indices,c,b,uv=null,map=null,alpha=false){
    if(!indices.length)return
    if(!uv&&typeof b==='function'){
      const map=new Map(),compact=[],rows=[]
      indices=indices.map(i=>{
        if(!map.has(i)){
          map.set(i,rows.length);rows.push(i);compact.push(pos[3*i],pos[3*i+1],pos[3*i+2])
        }
        return map.get(i)
      })
      const original=b;b=i=>original(rows[i]);pos=compact
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices);g.computeVertexNormals()
    return this.mesh(name,g,c,b,map,alpha)
  }
  oval(name,p,r,c,b='Head',angle=0,n=22){
    const g=new T.SphereGeometry(1,n,Math.ceil(n*.72))
    g.scale(...r);g.rotateZ(angle);g.translate(...p)
    this.mesh(name,g,c,b)
  }
  // Elliptical cross sections along an arc. Each row is [x,y,z,width,depth].
  loft(name,rows,c,b='Head',n=28,tilt=false,warp=null){
    const p=[],f=[]
    for(let j=0;j<rows.length;j++){
      let [x,y,z,w,d]=rows[j],a=rows[Math.max(0,j-1)],e=rows[Math.min(rows.length-1,j+1)]
      let rot=tilt?Math.atan2(a[0]-e[0],e[1]-a[1]):0
      for(let i=0;i<n;i++){
        const ph=2*Math.PI*i/n,u=w*Math.sin(ph),v=(d??w)*Math.cos(ph)
        const q=[x+u*Math.cos(rot),y+u*Math.sin(rot),z+v]
        p.push(...(warp?warp(q,ph,j):q))
        if(j){
          const l=(j-1)*n+i,r=(j-1)*n+(i+1)%n
          f.push(l,r,l+n,r,r+n,l+n)
        }
      }
    }
    this.indexed(name,p,f,c,b)
  }
  strand(name,pts,r,c,b='Head',n=14){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),n,r,8,false)
    this.mesh(name,g,c,b)
  }
  // One draw per untextured colour. Leave fitted body and texture UVs intact.
  batch(){
    const groups=new Map()
    for(const o of this.root.children){
      if(!o.isMesh||o.material.map||!o.geometry.index||o.name==='Skin')continue
      if(!groups.has(o.material))groups.set(o.material,[])
      groups.get(o.material).push(o)
    }
    for(const [mat,items] of groups){
      if(items.length<2)continue
      for(const o of items)o.geometry.deleteAttribute('uv')
      const geometry=mergeGeometries(items.map(o=>o.geometry))
      if(!geometry)continue
      const joined=new T.Mesh(geometry,mat)
      joined.name=items[0].name
      for(const o of items){this.root.remove(o);o.geometry.dispose()}
      this.root.add(joined)
    }
  }
  rig(){
    const root=this.root.clone(true)
    root.updateMatrixWorld()
    const skeleton=new T.Skeleton(this.bones.map(b=>root.getObjectByName(b.name)))
    for(const obj of [...root.children])if(obj.isMesh){
      const m=new T.SkinnedMesh(obj.geometry,obj.material)
      m.name=obj.name;root.remove(obj);root.add(m);m.bind(skeleton)
    }
    return root
  }
  dispose(){this.root.traverse(o=>o.geometry?.dispose());this.mats.forEach(m=>m.dispose())}
}
