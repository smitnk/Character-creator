// Midpoint subdivision and tangential smoothing with interpolated UVs & skinning.
export function refine(pos,tri,uv,weights,level){
 for(let pass=0;pass<level;pass++){
   const n=pos.length/3,edges=new Map(),adj=Array.from({length:n},()=>[]),out=[]
   function edge(a,b){
     const id=Math.min(a,b)*1000000+Math.max(a,b)
     if(edges.has(id))return edges.get(id)
     const k=pos.length/3
     edges.set(id,k);adj[a].push(b);adj[b].push(a)
     for(let j=0;j<3;j++)pos.push((pos[3*a+j]+pos[3*b+j])/2)
     for(let j=0;j<2;j++)uv.push((uv[2*a+j]+uv[2*b+j])/2)
     const w=new Map()
     for(const i of [a,b])for(const [x,j] of weights[i]||[])w.set(j,(w.get(j)||0)+x*.5)
     weights.push([...w].map(([j,x])=>[x,j]).sort((a,b)=>b[0]-a[0]).slice(0,4))
     return k
   }
   for(let j=0;j<tri.length;j+=3){
     const a=tri[j],b=tri[j+1],c=tri[j+2],ab=edge(a,b),bc=edge(b,c),ca=edge(c,a)
     out.push(a,ab,ca,b,bc,ab,c,ca,bc,ab,bc,ca)
   }
   const raw=pos.slice(0,n*3),link=new Map()
   for(let i=0;i<n;i++){
     const key=raw.slice(i*3,i*3+3).join('/')
     if(!link.has(key))link.set(key,[])
     link.get(key).push(i)
   }
   for(const twins of link.values()){
     const ring=twins.flatMap(i=>adj[i])
     if(!ring.length)continue
     for(let k=0;k<3;k++){
       const avg=ring.reduce((r,i)=>r+raw[i*3+k],0)/ring.length
       for(const i of twins)pos[3*i+k]=raw[3*i+k]*.74+avg*.26
     }
   }
   tri=out
 }
 return tri
}
