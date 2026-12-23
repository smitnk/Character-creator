import {loadPatterns} from '../src/patterns'
import {toy} from '../src/toy'
import {loadPack,human} from '../src/human'
import {humans,toys,preset,shirts,tees,pants,men,women} from '../src/catalog'
import {makeFile} from '../src/export'
import assert from 'node:assert/strict'
import fs from 'node:fs'
global.fetch=async path=>new Response(fs.readFileSync('app/src/main/assets/'+path))
function check(m,n){
 assert.equal(m.bones.length,n)
 let count=0
 for(const o of m.root.children){
   if(!o.isMesh)continue
   const a=o.geometry.attributes
   assert(a.position.array.every(Number.isFinite),o.name)
   assert(o.geometry.index.array.every(x=>x<a.position.count))
   assert(a.skinIndex.array.every(x=>x<n))
   for(let i=0;i<a.position.count*4;i+=4){
     const w=a.skinWeight.array
     assert(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-5)
   }
   count+=a.position.count
 }
 assert(count>5000)
 m.dispose()
}
async function main(){
 await loadPatterns()
 assert.deepEqual([shirts,tees,pants,men,women].map(a=>new Set(a).size),[20,20,20,10,10])
 for(const name of toys)for(let j=0;j<20;j++){
  let s=preset(name)
  Object.assign(s,{female:!!(j%2),hair:j,top:j,pants:j,topKind:(s.toy+j)%2?'Shirts':'T-shirts'})
  check(toy(s),17)
 }
 const pack=await loadPack()
 for(const items of Object.values(pack.assets))for(const a of items)if(a.tex)assert(fs.existsSync('app/src/main/assets/'+a.tex),a.tex)
 for(const name of Object.keys(humans)){
   const s=preset(name)
   for(const item of [s.extraPants,s.extraTop,s.suit,s.shoe].filter(Boolean))assert(pack.proxy['clothes.'+item+'.refs'],item)
   check(human(s,pack,{}),163)
 }
 for(const name of ['Woman','Man'])for(let j=0;j<20;j++){
   const s=preset(name)
   Object.assign(s,{suit:'',hair:j,topKind:name==='Woman'?'Shirts':'T-shirts',top:j,pants:j})
   check(human(s,pack,{}),163)
 }
 global.FileReader=class {
   async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
 }
 const m=toy(preset())
 const before=m.root.children.length
 m.batch()
 assert(m.root.children.length<before)
 console.log('Pip mesh draws',before-1,'to',m.root.children.length-1)
 for(const ext of ['glb','blend','fbx']){
   const data=await makeFile(m,ext)
   assert(data.length>1000000)
   fs.writeFileSync('build/test.'+ext,data)
 }
 console.log('Checked 80 stylized and 60 human recipes, mesh attributes, weights, catalog files and desktop output.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
