import {wrap} from './reference'
import {refine} from './smooth'
import * as T from 'three'
import {unzipSync} from 'fflate'
import {Model,clamp,mix,tint} from './mesh'
import {hairstyle} from './hair'
import {dress} from './patterns'
// Port of Img-2-3d BodyMorph and the MakeHuman proxy/eye pass from body_creator.py.
async function npz(file){
 const buf=new Uint8Array(await (await fetch(file)).arrayBuffer())
 const arrays={}
 for(let [name,b] of Object.entries(unzipSync(buf))){
   const dv=new DataView(b.buffer,b.byteOffset)
   const start=b[6]===1?10+dv.getUint16(8,true):12+dv.getUint32(8,true)
   const key=new TextDecoder().decode(b.subarray(0,start)).match(/([if][248])'/)[1]
   const C={i4:Int32Array,i8:BigInt64Array,f4:Float32Array,f8:Float64Array,f2:Uint16Array}[key]
   const arr=new C(b.buffer,b.byteOffset+start,(b.length-start)/C.BYTES_PER_ELEMENT)
   arrays[name.slice(0,-4)]=key==='i8'?Int32Array.from(arr,Number):arr
 }
 return arrays
}
const half=Float32Array.from({length:65536},(_,i)=>{
 const sign=i&32768?-1:1,e=(i>>10)&31,m=i&1023
 return sign*(e?2**(e-15)*(1+m/1024):m*2**-24)
})
export async function loadPack(){
 const p=await (await fetch('human.json')).json()
 p.body=await npz('body.npz');p.proxy=await npz('assets.npz')
 p.controls=[]
 for(const g of p.modifiers)for(const x of g.modifiers)if(x.target){
  const id=g.group+'/'+x.target+(x.min?'-'+x.min+'|'+x.max:'')
  const key=g.group+'-'+x.target
  p.controls.push({id,group:g.group,target:x.target,min:x.min,max:x.max,l:x.min?key+'-'+x.min:null,r:x.min?key+'-'+x.max:key})
 }
 return p
}
function macro(m){
 let a=m.age,r=m.african+m.asian+m.caucasian
 let f={male:m.gender,female:1-m.gender,old:Math.max(0,a*2-1),baby:Math.max(0,1-5.333*a),
 young:a<.5?Math.max(0,(a-.1875)*3.2):2-2*a}
 f.child=a<.5?Math.max(0,Math.min(1,5.333*a)-f.young):0
 for(const k of ['asian','african','caucasian'])f[k]=r?m[k]/r:1/3
 for(const k of ['weight','muscle','height','cup','firmness','proportions']){
  const x=m[k]*2-1,p=k==='proportions'
  f[(p?'ideal':'max')+k]=Math.max(0,x)
  f[(p?'uncommon':'min')+k]=Math.max(0,-x)
  f[(p?'regular':'average')+k]=1-Math.abs(x)
 }
 return f
}
export function morph(p,s){
 const z=p.body, v=z.verts.slice(), f=macro(s.macros), sf={}
 for(const c of p.controls){
   const x=s.sliders[c.id]||0
   if(x<0&&c.l)sf[c.l]=-x
   else if(x>0)sf[c.r]=x
 }
 let hs=1
 for(const t of p.targets)if(t.head)hs+=(sf[t.key]||0)*(t.head-1)
 p.targets.forEach((t,i)=>{
   let w=t.key.startsWith('macrodetails')||t.key==='breast'?1:sf[t.key]
   if(!w)return
   if(t.head_scaled)w*=hs
   for(const k of t.vars)w*=f[k]
   if(!w||Math.abs(w)<1e-6)return
   for(let j=z.t_off[i];j<z.t_off[i+1];j++){
     const a=z.t_idx[j]*3,b=j*3
     v[a]+=w*half[z.t_delta[b]];v[a+1]+=w*half[z.t_delta[b+1]];v[a+2]+=w*half[z.t_delta[b+2]]
   }
 })
 return v
}
function fit(v,z,prefix){
 const refs=z[prefix+'refs'],w=z[prefix+'w'],offset=z[prefix+'off'],scale=z[prefix+'scale']
 let out=new Float32Array(refs.length),sc=[0,1,2].map(k=>isNaN(scale[k*3+2])?1:Math.abs(v[scale[k*3]*3+k]-v[scale[k*3+1]*3+k])/scale[k*3+2])
 for(let j=0;j<refs.length;j+=3)for(let k=0;k<3;k++)out[j+k]=v[refs[j]*3+k]*w[j]+v[refs[j+1]*3+k]*w[j+1]+v[refs[j+2]*3+k]*w[j+2]+offset[j+k]*sc[k]
 return out
}
function eyeShell(v,f){
 const root=Array.from({length:v.length/3},(_,i)=>i)
 function find(i){while(i!==root[i])i=root[i];return i}
 for(let j=0;j<f.length;j+=4)for(let k=1;k<4;k++)root[find(f[j+k])]=find(f[j])
 const shells=new Map()
 root.forEach((_,i)=>{const a=find(i);if(!shells.has(a))shells.set(a,[]);shells.get(a).push(i)})
 const drop=new Set()
 for(const side of [true,false]){
   let groups=[...shells.values()].filter(g=>(v[3*g[0]]>0)===side)
   const radius=g=>[0,1,2].reduce((r,k)=>{const x=g.map(i=>v[3*i+k]);return r+Math.max(...x)-Math.min(...x)},0)
   groups.sort((a,b)=>radius(b)-radius(a))
   if(groups.length>1)for(const i of groups[0])drop.add(i)
 }
 return drop
}
const cache=new Map()
export async function maps(s,p){
 if(s.mode==='Realistic'){
   const f=macro(s.macros),age=f.young>=Math.max(f.old,.4)?'young':f.old>.5?'old':'middleage'
   const ethnic=['caucasian','african','asian'].sort((a,b)=>f[b]-f[a])[0]
   s.skinMap=age+'_'+ethnic+'_'+(f.male>=.5?'male':'female')
 }
 const tex={}
 const items=[['eyes',s.iris],['skins',s.skinMap],['eyebrows',s.brows],['eyelashes',s.lashes],['hair',s.hair],...outfit(s).map(n=>['clothes',n])]
 for(const [kind,n] of items){
   const key=p.assets[kind].find(a=>a.name===n)?.tex
   if(!key)continue
   if(!cache.has(key))cache.set(key,new T.TextureLoader().loadAsync(key))
   const t=await cache.get(key)
   t.name=key;t.colorSpace=T.SRGBColorSpace;tex[n]=t
 }
 while(cache.size>18){
   const [k,t]=cache.entries().next().value;cache.delete(k)
   if(!Object.values(tex).includes(await t))(await t).dispose()
 }
 return tex
}
const outfit=s=>[s.suit,s.suit?'':s.extraTop,s.suit?'':s.extraPants,s.shoe,s.hat].filter(Boolean)
export function human(s,p,tex){
 const m=new Model(),z=p.body,v=morph(p,s),a=p.proxy,sk=p.skeleton,keys=Object.keys(sk.bones)
 if(s.profile)wrap(v,Uint32Array.from(new Set(z.f_body)),s.profile,s.wrap)
 let floor=Infinity,top=-Infinity
 for(const i of z.f_body){floor=Math.min(floor,v[3*i+1]);top=Math.max(top,v[3*i+1])}
 function convert(v){return v.map((x,i)=>(x-(i%3===1?floor:0))*.1)}
 const points=convert(v)
 function joint(name){
   if(name in m.ids)return
   const b=sk.bones[name];if(b.parent)joint(b.parent)
   const ids=sk.joints[b.head]
   m.joint(name,b.parent,[0,1,2].map(k=>ids.reduce((sum,j)=>sum+points[3*j+k],0)/ids.length))
 }
 keys.forEach(joint)
 const weight=p.skinWeights??=p.weights.map(row=>row.map(([w,i])=>[w,m.ids[keys[i]]]))
 const hidden=new Set()
 for(const n of outfit(s))for(const i of a['clothes.'+n+'.delete']||[])hidden.add(i)
 function surface(name,pos,faces,uv,uvf,color,texture,get,mask,alpha){
   const seen=new Map(),vs=[],facesOut=[],u=[],weights=[]
   for(let j=0;j<faces.length;j+=4){
     if(mask&&(mask.has(faces[j])||mask.has(faces[j+1])||mask.has(faces[j+2])||mask.has(faces[j+3])))continue
     const ids=[]
     for(let k=j;k<j+4;k++){
       const i=faces[k],t=uvf?.[k]??0,hash=i*100000+t
       if(!seen.has(hash)){
         seen.set(hash,vs.length/3)
         vs.push(pos[3*i],pos[3*i+1],pos[3*i+2])
         u.push(uv?.[2*t]||0,uv?.[2*t+1]||0);weights.push(get(i))
       }
       ids.push(seen.get(hash))
     }
     facesOut.push(ids[0],ids[1],ids[2]);if(ids[2]!==ids[3])facesOut.push(ids[0],ids[2],ids[3])
   }
   const triangles=name==='Skin'&&s.detail?refine(vs,facesOut,u,weights,s.detail):facesOut
   const mesh=m.indexed(name,vs,triangles,color,i=>weights[i],u,texture||null,alpha)
   if(name==='Skin'&&mesh&&s.mode==='Toon')mesh.material.roughness=1
 }
 const base=i=>weight[i]
 if(!s.suit){
   const scale=m.bones[m.ids.neck01].rest.y/1.41
   const proxy=bottom=>{
     const key='clothes.'+(bottom?'toigo_wool_pants':'toigo_fisherman_sweater')+'.'
     const current=convert(fit(v,a,key)),refs=a[key+'refs']
     const rest=p[key]??=fit(z.verts,a,key)
     const weights=[]
     for(let j=0;j<refs.length;j+=3){
       const row=[]
       for(let b=j;b<j+3;b++)for(const [r,k] of weight[refs[b]])row.push([r*a[key+'w'][b],k])
       weights.push(row)
     }
     return {current,rest,weights}
   }
   dress(m,s,{scale,proxy})
   for(const i of p.skinIndices??=new Set(z.f_body)){
     const ax=Math.abs(z.verts[i*3]),y=z.verts[i*3+1]
     if(s.top>=0&&!s.extraTop&&ax<1.69&&y>=(s.topKind==='T-shirts'&&s.top===13?2.37:1.04)&&y<5.3)hidden.add(i)
     if(s.pants>=0&&!s.extraPants&&ax<2.6&&y<1.03&&y>-.87)hidden.add(i)
   }
 }
 surface('Skin',points,z.f_body,z.uvs,z.uvf_body,s.skinMap?'#ffffff':s.skin,tex[s.skinMap],base,hidden)
 for(const part of ['upper-teeth','lower-teeth','tongue'])surface(part,points,z['f_helper-'+part],null,null,part==='tongue'?'#af5967':'#f8efd9',null,base)
 const ev=convert(fit(v,z,'eye_'))
 surface('Eyes',ev,z.eye_faces,z.eye_uvs,z.eye_uvf,'#ffffff',tex[s.iris],i=>ev[3*i]>0?'eye.L':'eye.R',eyeShell(ev,z.eye_faces))
 for(const [kind,n] of [['hair',s.hair],['eyebrows',s.brows],['eyelashes',s.lashes],...outfit(s).map(n=>['clothes',n])]){
   const prefix=kind+'.'+n+'.',refs=a[prefix+'refs'];if(!refs)continue
   const pos=convert(fit(v,a,prefix))
   // Leave room for another layer where community tops overlap trousers.
   if(n===s.extraTop||n===s.extraPants){
     const g=new T.BufferGeometry(),f=a[prefix+'faces'],tri=[]
     g.setAttribute('position',new T.BufferAttribute(pos,3))
     for(let j=0;j<f.length;j+=4)tri.push(f[j],f[j+1],f[j+2],f[j],f[j+2],f[j+3])
     g.setIndex(tri);g.computeVertexNormals()
     const norm=g.attributes.normal.array
     for(let j=0;j<pos.length;j+=3){
       const frac=pos[j+1]/((top-floor)*.1)
       const distance=n===s.extraTop?.006+clamp((.67-frac)*10)*.012:.003
       for(let k=0;k<3;k++)pos[j+k]+=distance*norm[j+k]
     }
     g.dispose()
   }
   const get=i=>{
     if(kind!=='clothes'||n===s.hat)return 'head'
     const sum=new Map()
     for(let j=i*3;j<i*3+3;j++)for(const [w,b] of weight[refs[j]])sum.set(b,(sum.get(b)||0)+w*a[prefix+'w'][j])
     return [...sum].map(([b,w])=>[w,b]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]).slice(0,4)
   }
   const color=kind==='clothes'?(n===s.extraTop?s.shirt:n===s.extraPants?s.trouser:n===s.shoe&&s.tintShoes?s.shoeColor:n===s.suit&&s.tintSuit?s.shirt:'#ffffff'):kind==='eyelashes'?'#312431':s.hairColor
   surface(n,pos,a[prefix+'faces'],a[prefix+'uvs'],a[prefix+'uvf'],color,tex[n],get,null,kind!=='clothes')
 }
 if(typeof s.hair==='number'){
   const eye=m.bones[m.ids['eye.L']].rest
   const h=((top-floor)*.1-eye.y)*.99
   hairstyle(m,s,[0,eye.y+.045*h,eye.z-.57*h],[h*.79,h,h*.93],'head')
 }
 return m
}
