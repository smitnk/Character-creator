import {Matrix4,Vector3,Quaternion} from 'three'
import {morph} from './human'
import {clamp} from './mesh'

// Only read positions and hierarchy. No links, scripts or external resources.
export async function reference(file){
 if(file.size>100*1024*1024)throw Error('Use a GLB or OBJ under 100 MB')
 const out=[]
 if(file.name.toLowerCase().endsWith('.obj')){
   for(const line of (await file.text()).split('\n')){
     if(line.startsWith('v ')){const [x,y,z]=line.trim().split(/\s+/).slice(1,4).map(Number);out.push(x,y,z)}
     if(out.length>3000000)throw Error('Use a smaller mesh')
   }
 }else{
   const data=await file.arrayBuffer(),dv=new DataView(data)
   if(dv.getUint32(0,true)!==0x46546c67)throw Error('Select a binary GLB or an OBJ')
   const n=dv.getUint32(12,true),root=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,n)))
   const seen=new Set()
   function node(i,parent,depth=0){
     if(seen.has(i)||depth>200)return
     seen.add(i)
     const obj=root.nodes[i],mat=new Matrix4()
     if(obj.matrix)mat.fromArray(obj.matrix)
     else {
       if(obj.rotation){const [x,y,z,w]=obj.rotation;mat.makeRotationFromQuaternion(new Quaternion(x,y,z,w))}
       if(obj.scale)mat.scale(new Vector3(...obj.scale))
       if(obj.translation)mat.setPosition(...obj.translation)
     }
     mat.premultiply(parent)
     for(const child of obj.children||[])node(child,mat,depth+1)
     for(const prim of root.meshes?.[obj.mesh]?.primitives||[]){
       const a=root.accessors[prim.attributes.POSITION],buf=root.bufferViews[a.bufferView]
       if(!buf||buf.buffer||a.componentType!==5126||a.type!=='VEC3')continue
       const start=28+n+(buf.byteOffset||0)+(a.byteOffset||0)
       const v=new Vector3()
       for(let k=0;k<a.count;k+=Math.max(1,Math.ceil(a.count/40000))){
         const p=start+k*(buf.byteStride||12)
         v.set(dv.getFloat32(p,true),dv.getFloat32(p+4,true),dv.getFloat32(p+8,true)).applyMatrix4(mat)
         out.push(v.x,v.y,v.z)
         if(out.length>3000000)throw Error('Use a smaller mesh')
       }
     }
   }
   for(const i of root.scenes[root.scene||0].nodes)node(i,new Matrix4())
 }
 if(out.length<300||!out.every(Number.isFinite))throw Error('No usable geometry. Choose an uncompressed model.')
 return profile(out)
}
// Smooth height-normalized silhouette based on Img-2-3d fit.py.
const N=40
function profile(points,indices){
 const data=[[],[],[]],n=indices?indices.length:points.length/3
 for(let i=0;i<n;i+=Math.max(1,Math.floor(n/50000))){
   const q=3*(indices?indices[i]:i)
   for(let k=0;k<3;k++)data[k].push(points[q+k])
 }
 const mid=a=>a.slice().sort((a,b)=>a-b)[a.length>>1]
 const [X,Y,Z]=data,lo=Math.min(...Y),h=Math.max(...Y)-lo,cx=mid(X),cz=mid(Z)
 if(h<.0001)throw Error('Check reference height')
 const bins=Array.from({length:2*N},()=>[])
 for(let i=0;i<X.length;i++){
   const x=Math.abs(X[i]-cx)/h,z=Math.abs(Z[i]-cz)/h,t=(Y[i]-lo)/h*N-.5
   if(x>.22)continue
   for(let j=Math.ceil(t-.75);j<=t+.75;j++)if(j>=0&&j<N){bins[j].push(x);bins[j+N].push(z)}
 }
 return bins.map(a=>a.length<3?0:a.sort((x,y)=>x-y)[Math.floor((a.length-1)*.9)])
}
export async function match(pack,s,progress){
 const spec=JSON.parse(JSON.stringify(s)),indices=Uint32Array.from(new Set(pack.body.f_body))
 const keys=['gender','weight','muscle','age','proportions','height','style/style-cartoon','style/style-chubby','style/style-lanky']
 function score(){
   const a=profile(morph(pack,spec),indices)
   return a.reduce((sum,x,i)=>sum+(s.profile[i]?(x-s.profile[i])**2*(i<N?1:.6):0),0)
 }
 let best=score()
 for(const step of [.31,.155,.075])for(const key of keys){
   const obj=key.includes('/')?spec.sliders:spec.macros,org=obj[key]||0
   let winner=org
   for(const delta of [-step,step]){
     obj[key]=clamp(org+delta,key==='age'?.15:0,1)
     if(obj[key]===org)continue
     const e=score()
     if(e<best){best=e;winner=obj[key]}
   }
   obj[key]=winner;progress()
   await new Promise(r=>setTimeout(r,0))
 }
 return spec
}
export function wrap(v,indices,target,strength){
 if(!strength||!target)return
 const own=profile(v,indices)
 let lo=Infinity,hi=-Infinity,cz=0
 for(let i of indices){lo=Math.min(lo,v[i*3+1]);hi=Math.max(hi,v[i*3+1]);cz+=v[i*3+2]}
 cz/=indices.length
 const scales=own.map((x,i)=>target[i]&&x?.32*clamp(target[i]/x-1,-.55,.55)*strength:0)
 for(let j=0;j<v.length;j+=3){
   const t=clamp((v[j+1]-lo)/(hi-lo))*N
   const near=clamp((.23-Math.abs(v[j])/(hi-lo))*14)
   for(const k of [0,1]){
     let sum=0
     for(let i=-2;i<=2;i++)sum+=scales[clamp(Math.floor(t)+i,0,N-1)+k*N]*(3-Math.abs(i))
     v[j+k*2]+=(v[j+k*2]-(k?cz:0))*sum*near/9
   }
 }
}
