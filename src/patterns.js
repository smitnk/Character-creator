import {unzipSync} from 'fflate'
import * as T from 'three'
import {clamp,tint} from './mesh'
import {cut,details,legDetail} from './cuts'
let data,loading
const cache=new Map()
export function loadPatterns(){
 return loading??=fetch('sculpt.pack').then(r=>r.arrayBuffer()).then(b=>{data=new Uint8Array(b)})
}
export function pattern(id){
 if(cache.has(id))return cache.get(id)
 const b=unzipSync(data,{filter:e=>e.name===id})[id]
 if(!b)throw Error('Missing pattern '+id)
 const a=new DataView(b.buffer,b.byteOffset),n=a.getUint32(0,true),count=a.getUint32(4,true)
 const pos=Float32Array.from(new Int16Array(b.buffer,8,3*n),x=>x/3400)
 const faces=Array.from(new Uint16Array(b.buffer,8+6*n,count))
 const obj={pos,faces,n}
 if(id[0]==='H'){
   obj.ids=new Uint16Array(b.buffer,8+6*n+2*count,3*n)
   obj.factors=new Uint16Array(b.buffer,8+12*n+2*count,3*n)
 }
 if(cache.size>=14)cache.delete(cache.keys().next().value)
 cache.set(id,obj);return obj
}
function normals(p,idx){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals()
 const out=g.attributes.normal.array;g.dispose();return out
}
// Distribute the same weights to every seam vertex on both sides of a material break.
const boundaries=new WeakMap()
function boundary(idx){
 if(boundaries.has(idx))return boundaries.get(idx)
 const edges=new Map()
 for(let j=0;j<idx.length;j+=3){
   for(let k=0;k<3;k++){
     const x=idx[j+k],y=idx[j+(k+1)%3],key=Math.min(x,y)*65536+Math.max(x,y)
     if(!edges.delete(key))edges.set(key,[x,y])
   }
 }
 const list=[...edges.values()]
 boundaries.set(idx,list)
 return list
}
function panels(m,name,p,idx,bones,color,rim){
 const byColor=new Map()
 const N=normals(p,idx)
 for(let j=0;j<idx.length;j+=3){
   const a=idx[j],b=idx[j+1],c=idx[j+2]
   const col=color(a,b,c)
   if(!byColor.has(col))byColor.set(col,[])
   byColor.get(col).push(a,b,c)

 }
 for(const [col,ii] of byColor){
   const remap=new Map(),verts=[],ns=[],weights=[],index=[]
   for(const i of ii){
     if(!remap.has(i)){
       remap.set(i,weights.length);weights.push(bones[i])
       for(let d=0;d<3;d++){verts.push(p[i*3+d]);ns.push(N[i*3+d])}
     }
     index.push(remap.get(i))
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));g.setIndex(index)
   m.mesh(name,g,col,i=>weights[i])
 }
 const verts=[],tri=[],weights=[]
 for(const [a,b] of boundary(idx)){
   const l=weights.length
   for(const i of [a,b]){
     for(const s of [0,1]){
       weights.push(bones[i])
       for(let d=0;d<3;d++)verts.push(p[i*3+d]-s*N[i*3+d]*rim)
     }
   }
   tri.push(l,l+1,l+2,l+1,l+3,l+2)
 }
 if(tri.length)m.indexed(name,verts,tri,tint([...byColor.keys()][0],.63),i=>weights[i])
}
// Fit Blender pattern to the same deformed proxy triangles used by MakeHuman.
export function dress(m,s,context){
 const human=!!context.proxy,{i,k,shirt,upper,lower,leg,sleeve,width}=cut(s)
 const {scale,point,rig}=context
 const top=i>=0&&!s.extraTop,pants=k>=0&&!s.extraPants
 if(!top&&!pants)return
 for(const bottom of [true,false]){
   if(bottom?!pants:!top)continue
   const type=bottom?2:shirt?0:1
   const src=pattern((human?'H':'T')+type+'_'+(bottom?k:i))
   const {faces,pos,n}=src,p=new Float32Array(pos.length),bones=[]
   const name=bottom?'Pants':s.topKind
   if(human){
     const {current,rest,weights}=context.proxy(bottom)
     for(let j=0;j<n;j++){
       const mix=new Map(),q=j*3
       let total=0
       for(let a=q;a<q+3;a++)total+=src.factors[a]
       for(let a=q;a<q+3;a++){
         const ref=src.ids[a],w=src.factors[a]/(total||1)
         for(let d=0;d<3;d++)p[q+d]+=w*(current[3*ref+d]+(pos[q+d]-rest[3*ref+d])*.1*scale)
         for(const [r,b] of weights[ref])mix.set(b,(mix.get(b)||0)+w*r)
       }
       bones.push([...mix].map(([b,r])=>[r,b]).filter(x=>x[0]>.00001).sort((a,b)=>b[0]-a[0]).slice(0,4))
       if(!bottom&&Math.abs(pos[q])<2.1&&pos[q+1]<2.7){
         p[q+1]-=scale*(shirt&&i===16?.143:shirt&&i===15||!shirt&&i===14?.082:.027)*clamp((2.7-pos[q+1])*.74)
       }
     }
   }else for(let j=0;j<n;j++){
     const q=3*j,x=pos[q],y=pos[q+1],z=pos[q+2]
     p.set(point(x,y,z),q);bones.push(rig(x,y))
   }
   const N=normals(p,faces)
   for(let j=0;j<n;j++){
     const q=3*j,x=Math.abs(pos[q]),y=pos[q+1],l=clamp(human?(1.55-y)/9.05:(.495-y)/.412)
     let ease=human?.007:.004
     if(bottom){
       ease+=((width(k,l)-1)*.039+(k===3?.045*l*l:k===2?.02*l*l:k===12?.018*Math.sin(3*l):0))*clamp(4*l)
       if([4,8,9,16].includes(k)&&l>leg-.07)ease+=.006
     }else{
       ease+=human?.007+.025*clamp((2.2-y)*.76)*(x<2.1?1:0):.004
       if(!shirt&&i===14)ease+=.012
     }
     for(let d=0;d<3;d++)p[q+d]+=Math.max(-.002,ease)*N[q+d]*scale
   }
   function panel(a,b,c){
     const x=(pos[3*a]+pos[3*b]+pos[3*c])/3,y=(pos[3*a+1]+pos[3*b+1]+pos[3*c+1])/3
     const ax=Math.abs(x)
     if(bottom){
       const l=human?(1.55-y)/9.05:(.495-y)/.412
       const out=human?(ax-.9-l*1.27)/(.9-l*.5):(ax-.093-.029*l)/.092
       if(k===4&&l>leg-.08||k===12&&l>leg-.095)return tint(s.trouser,.62)
       if(k===17&&l<.064)return s.trim
       return lower(l,out)
     }
     const arm=human?ax>1.89:ax>.196
     const t=arm?(human?((ax-1.84)*.52+(5.16-y)*.48)/2.65:((ax-.158)*.295+(.866-y)*.267)/.1583):(human?(5.77-y)/5.44:(.901-y)/.401)
     if(arm&&t>sleeve-.055)return [1,3,7,14,17].includes(i)?s.trim:tint(s.shirt,.7)
     if(!arm&&!shirt&&i===12&&t<0)return tint(s.shirt,.63)
     return upper(t,arm,x/(human?1.56:.183))
   }
   panels(m,name,p,faces,bones,panel,scale*.006)
   // Project embroidery, pockets and the placket onto the final garment in front view.
   const bands=new Map(),band=y=>Math.floor(y*32/scale)
   for(let j=0;j<faces.length;j+=3){
     const a=p[faces[j]*3+1],b=p[faces[j+1]*3+1],c=p[faces[j+2]*3+1]
     const end=band(Math.max(a,b,c))
     for(let i=band(Math.min(a,b,c));i<=end;i++){
       if(!bands.has(i))bands.set(i,[])
       bands.get(i).push(j)
     }
   }
   function hit(x,y,lift){
     let max=-1
     for(const j of bands.get(band(y))||[]){
       const a=faces[j]*3,b=faces[j+1]*3,c=faces[j+2]*3
       const x1=p[b]-p[a],x2=p[c]-p[a],y1=p[b+1]-p[a+1],y2=p[c+1]-p[a+1],div=x1*y2-x2*y1
       if(Math.abs(div)<1e-10)continue
       const u=((x-p[a])*y2-(y-p[a+1])*x2)/div,v=(x1*(y-p[a+1])-y1*(x-p[a]))/div
       if(u>=0&&v>=0&&u+v<=1)max=Math.max(max,(1-u-v)*p[a+2]+u*p[b+2]+v*p[c+2])
     }
     if(max===-1){
       let near=Infinity
       for(let j=0;j<p.length;j+=3){
         const ds=(p[j]-x)**2+(p[j+1]-y)**2-.0001*p[j+2]
         if(ds<near){near=ds;max=p[j+2]}
       }
     }
     return [x,y,max+lift]
   }
   if(bottom){
     for(const a of [-1,1]){
       const side=a>0?'L':'R'
       const hip=human?m.bones[m.ids['upperleg01.'+side]].rest:null
       const knee=human?m.bones[m.ids['lowerleg01.'+side]].rest:null
       const at=t=>human?hit(hip.x+(knee.x-hip.x)*t*2,hip.y+(knee.y-hip.y)*t*2,0):hit(...point(a*(.094+.029*t),.495-.412*t,0).slice(0,2),0)
       legDetail(m,s,at,.068*scale,human?'upperleg01.'+side:(a>0?'Left':'Right')+'UpLeg')
     }
   }else{
     const h=human?m.bones[m.ids.neck01].rest.y:point(0,.912,0)[1]
     const W=human?Math.abs(m.bones[m.ids['upperarm01.L']].rest.x)*.86:point(.167,.81,0)[0]
     const H=human?(h-m.bones[m.ids.spine05].rest.y)*.985:h-point(0,.5,0)[1]
     const at=(x,t,e)=>hit(x*W,h-(.035+t*.89)*H,(.029+e)*W)
     details(m,s,at,W,H,human?'spine02':'Chest')
     if(!shirt&&i!==1){
       m.strand('Neckband',[[-.43,.01],[-.28,.092],[0,.119],[.28,.092],[.43,.01]].map(([x,y])=>at(x,y,.007)),.032*W,i===2?s.trim:tint(s.shirt,.69),human?'spine01':'Chest')
     }
   }
 }
}
