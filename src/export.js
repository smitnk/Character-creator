import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
const bytes=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength)
const concat=chunks=>{
 const out=new Uint8Array(chunks.reduce((n,b)=>n+b.length,0));let offset=0
 for(const b of chunks){out.set(b,offset);offset+=b.length}
 return out
}
const template=async ext=>new Uint8Array(await (await fetch(ext+'.pack')).arrayBuffer())
const decode=a=>new TextDecoder().decode(a)
const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength)
// Triangle soup with shared vertices, unique edges and per-face material slots.
function flatten(m){
 const pos=[],normal=[],faces=[],materials=[],colors=[],edge=[],corners=[],edgeStart=[],lookup=new Map()
 for(const mesh of m.root.children.filter(o=>o.isMesh)){
   const g=mesh.geometry,attr=g.attributes,c=mesh.material.color.clone()
   if(mesh.material.map&&c.getHex()===0xffffff){
     // A flat fallback for the two desktop mesh formats.
     const pixel=document.createElement('canvas')
     pixel.width=pixel.height=1
     const ctx=pixel.getContext('2d')
     ctx.imageSmoothingQuality='high'
     ctx.drawImage(mesh.material.map.image,0,0,1,1)
     const [r,g,b]=ctx.getImageData(0,0,1,1).data
     c.setRGB(r/255,g/255,b/255).convertSRGBToLinear()
   }
   let mat=colors.findIndex(x=>x.equals(c))
   if(mat<0){mat=colors.length;colors.push(c)}
   const remap=new Map(),indices=g.index.array
   for(let j=0;j<indices.length;j+=3){
     let tri=[]
     for(let q=j;q<j+3;q++){
       let i=indices[q]
       if(!remap.has(i)){
         remap.set(i,pos.length/3)
         for(let k=0;k<3;k++){pos.push(attr.position.array[3*i+k]);normal.push(attr.normal.array[3*i+k])}
       }
       tri.push(remap.get(i))
     }
     if(new Set(tri).size<3)continue
     for(let k=0;k<3;k++){
       const a=tri[k],b=tri[(k+1)%3],id=Math.min(a,b)*1000000+Math.max(a,b)
       if(!lookup.has(id)){lookup.set(id,edge.length/2);edge.push(a,b);edgeStart.push(faces.length)}
       corners.push(lookup.get(id));faces.push(a)
     }
     materials.push(mat)
   }
 }
 if(colors.length>32||!materials.length||!pos.every(Number.isFinite))throw Error('Mesh check failed')
 return {pos,normal,faces,materials,colors,edge,corners,edgeStart}
}
// Blender 4.3.2 uncompressed DNA template, little-endian 64 bit.
// Keep block identities and replace the dynamic CustomData storage.
async function blend({pos,faces,edge,materials,colors,corners}){
 const src=await template('blend'),dv=view(src),parts=[src.slice(0,12)]
 const nv=pos.length/3,ne=edge.length/2,nf=materials.length,nc=faces.length
 const coords=new Float32Array(pos)
 for(let i=0;i<pos.length;i+=3){coords[i+1]=-pos[i+2];coords[i+2]=pos[i+1]}
 const flags=n=>new Uint8Array((n+3)&~3).fill(1)
 const blocks={3:[coords,nv],4:[flags(nv),1],6:[new Int32Array(edge),ne],7:[flags(ne),1],
 9:[new Int32Array(faces),nc],10:[new Int32Array(corners),nc],12:[new Int32Array(materials),nf],
 13:[flags(nf),1],14:[Int32Array.from({length:nf+1},(_,j)=>3*j),1]}
 let k=-1
 for(let p=12;p<src.length;){
   const head=src.slice(p,p+24),code=decode(head.subarray(0,2)),len=dv.getUint32(p+4,true)
   let data=src.subarray(p+24,p+24+len),b=view(data)
   if(code==='ME'){
     if(b.getInt32(240,true)!==13)throw Error('Template version mismatch')
     ;[nv,ne,nf,nc].forEach((n,i)=>b.setInt32(240+i*4,n,true));k=0
   }else if(code==='DA'&&k>=0){
     k++
     if(blocks[k]){
       const [a,count]=blocks[k];data=bytes(a)
       view(head).setUint32(4,data.length,true);view(head).setUint32(20,count,true)
     }
   }else k=-1
   if(code==='MA'){
     const id=Number(decode(data.subarray(49,51)))
     const c=colors[id]
     if(c)c.toArray().forEach((x,i)=>b.setFloat32(220+i*4,x,true))
   }
   parts.push(head,data);p+=24+len
 }
 return concat(parts)
}
// Regenerate the variable length nodes and absolute offsets in a binary FBX 7.4 file.
async function fbx({pos,normal,faces,materials,colors,edgeStart}){
 const src=await template('fbx'),dv=view(src),chunks=[src.slice(0,27)]
 let size=27,slot=-1
 function add(a){chunks.push(a);size+=a.length}
 const replace={Vertices:Float64Array.from(pos,x=>x*100),PolygonVertexIndex:Int32Array.from(faces,(x,i)=>i%3===2?~x:x),
  Edges:new Int32Array(edgeStart),Normals:new Float64Array(normal),NormalsIndex:Int32Array.from({length:pos.length/3},(_,j)=>j),Materials:new Int32Array(materials)}
 function node(p){
   const end=dv.getUint32(p,true),len=dv.getUint32(p+8,true),start=p+13+src[p+12]
   const name=decode(src.subarray(p+13,start)),header=src.slice(p,start),h=view(header)
   let payload=src.subarray(start,start+len)
   if(name==='Material')slot++
   if(name==='P'&&slot>=0&&colors[slot]&&['DiffuseColor','SpecularColor','ReflectionColor'].includes(decode(payload.subarray(5,5+view(payload).getUint32(1,true))))){
     colors[slot].toArray().forEach((x,i)=>view(payload).setFloat64(len-26+9*i,x,true))
   }
   if(Object.hasOwn(replace,name)){
     const x=replace[name],v=new Uint8Array(13);v[0]=payload[0]
     view(v).setUint32(1,x.length,true);view(v).setUint32(9,x.byteLength,true)
     payload=concat([v,bytes(x)])
   }
   h.setUint32(8,payload.length,true);add(header);add(payload)
   let q=start+len
   while(q<end-13)q=node(q)
   if(q<end)add(src.subarray(q,end))
   h.setUint32(0,size,true)
   return end
 }
 let p=27
 while(dv.getUint32(p,true))p=node(p)
 add(src.subarray(p,p+29))
 add(new Uint8Array(16-size%16))
 add(src.slice(-144))
 return concat(chunks)
}
export async function makeFile(model,format){
 if(format==='glb'){
   const root=model.rig()
   const arr=await new GLTFExporter().parseAsync([...root.children],{binary:true,maxTextureSize:1024,onlyVisible:true})
   return new Uint8Array(arr)
 }
 return (format==='blend'?blend:fbx)(flatten(model))
}
export async function save(model,s,ext){
 const data=await makeFile(model,ext)
 const name=(s.name.trim().replace(/[^\p{L}\p{N} _-]+/gu,'').slice(0,64)||'Character')+'.'+ext
 if(window.Android){
   const bridge=window.Android
   if(!bridge.begin())throw Error('Finish the previous save first')
   for(let i=0;i<data.length;i+=24576){
     if(i&&i%786432===0)await new Promise(r=>setTimeout(r,0))
     if(!bridge.append(btoa(String.fromCharCode(...data.subarray(i,i+24576)))))throw Error('Writing failed')
   }
   window.savingFile=true
   if(!bridge.finish(name,data.length)){window.savingFile=false;throw Error('Export failed file check')}
   document.getElementById('export').disabled=true
 }else{
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=name;a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
}
