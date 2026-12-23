import {toys,humans,preset,shirts,tees,pants,men,women} from './catalog'
import {reference,match} from './reference'
import {loadPatterns} from './patterns'
import {toy} from './toy'
import {loadPack,maps,human} from './human'
import {viewport} from './view'
import {save} from './export'
import {picker} from './wheel'
import {icon} from './icons'
const $=id=>document.getElementById(id)
const panel=$('panel'),sheet=$('sheet')
const copy=x=>JSON.parse(JSON.stringify(x))
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}}
let s=read('draft',preset()),tab='Base',pack,loading,revision=0,ready=0,timer,view,style='Men',category='T-shirts',busy=false
const history=[]
function toast(msg){$('notice').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',3200)}
function open(label,html){$('label').textContent=label;$('inside').innerHTML=html;sheet.showModal()}
function dismiss(){if(sheet.open){sheet.close();return true}if(document.body.classList.contains('full')){$('expand').click();return true}return false}
window.dismiss=dismiss
function record(){history.push(copy(s));if(history.length>50)history.shift()}
async function rebuild(drag=false){
 const rev=++revision
 $('export').disabled=true
 $('undo').disabled=!history.length
 $('badge').textContent=(s.toy<0?'Human':s.toy<2?'Chibi':'SD mini').toUpperCase()
 localStorage.setItem('draft',JSON.stringify(s))
 try{
   let model
   await loadPatterns();if(rev!==revision)return
   if(s.toy<0){
     if(!pack){
       $('status').textContent='Opening MakeHuman assets…'
       pack=await (loading??=loadPack());if(rev!==revision)return
       render()
     }
     const tex=await maps(s,pack);if(rev!==revision)return
     model=human(drag?{...s,detail:0}:s,pack,tex)
   }else model=toy(s)
   view.set(model);ready=rev;$('status').textContent=window.savingFile?'Verifying file…':'';$('export').disabled=!!window.savingFile||drag
 }catch(e){console.error(e);$('status').textContent='Preview failed · Try reset';loading=null}
}
function refresh(reset=false){
 if(reset){view.reset();panel.scrollTop=0;if(tab==='Base')$('tabs').scrollLeft=0}
 $('name').value=s.name;category=s.topKind;style=typeof s.hair==='string'?'Original':s.hair>=10?'Women':'Men'
 render();return rebuild()
}
function edit(fn,reset=false){if(busy)return;record();fn();return refresh(reset)}
function el(type,parent,text,cls){const q=document.createElement(type);parent.append(q);if(text!=null)q.textContent=text;if(cls)q.className=cls;return q}
function btn(box,label,fn,selected=false){let b=el('button',box,label,selected?'sel':'');b.onclick=fn;return b}
function title(t){el('h3',panel,t)}
function grid(names,change,active,cls='grid',pics){
 const g=el('div',panel,null,cls)
 names.forEach((n,j)=>{
   const b=btn(g,n,()=>change(n,j),j===active||n===active)
   if(pics){const im=document.createElement('img');im.src=pics+j+'.webp';im.alt='';b.prepend(im)}
 })
}
function slider(name,obj,key,min,max,box=panel,paired){
 const lab=el('label',box,null,'slider');lab.style.display='block'
 const row=el('div',lab,null,'row');el('span',row,name)
 const out=el('output',row,(obj[key]||0).toFixed(2))
 const bar=el('input',lab);bar.type='range';bar.min=min;bar.max=max;bar.step=.01;bar.value=obj[key]||0
 let changed=false,id=0
 bar.oninput=()=>{if(!changed)record();changed=true;obj[key]=+bar.value;out.value=obj[key].toFixed(2);if(paired)obj[paired]=obj[key];$('export').disabled=true;clearTimeout(id);id=setTimeout(()=>rebuild(true),55)}
 bar.onchange=()=>{changed=false;clearTimeout(id);rebuild()}
}
function colors(keys){
 const row=el('div',panel,null,'colors')
 for(const [key,title] of keys){
   const b=btn(row,'',()=>picker(title,s[key],open,value=>{sheet.close();edit(()=>{s[key]=value;if(key==='skin'){s.skinMap='';s.mode='Colour'};if(key==='shirt'&&s.suit)s.tintSuit=true;if(key==='shoeColor')s.tintShoes=true})}))
   b.className='color';el('i',b).style.background=s[key];el('span',b,title);b.insertAdjacentHTML('beforeend',icon('wheel'))
 }
}
function select(label,items,key,none='None',after=()=>{}){
 title(label)
 const select=el('select',panel);select.setAttribute('aria-label',label)
 if(none)select.add(new Option(none,''))
 items.forEach(a=>select.add(new Option(a.label.replaceAll('_',' '),a.name)))
 select.value=s[key]||''
 select.onchange=()=>edit(()=>{s[key]=select.value;after()})
}
function swatches(key,items){
 const g=el('div',panel,null,'swatches')
 for(let c of items){const b=btn(g,'',()=>edit(()=>{s[key]=c;if(key==='skin'){s.skinMap='';s.mode='Colour'}}),s[key]===c);b.setAttribute('aria-label',c);b.style.background=c}
}
function groups(names){
 const label=btn(panel,'Mirror left and right · '+(s.symmetric?'On':'Off'),()=>edit(()=>s.symmetric=!s.symmetric),s.symmetric);label.style.marginTop='12px'
 for(let group of names){
   const d=el('details',panel);el('summary',d,group==='armslegs'?'Arms and legs':group==='toonhead'?'Toon head':group)
   for(let x of pack.controls.filter(x=>x.group===group)){
     if(s.symmetric&&x.target.startsWith('r-')||['style-chibi','style-sd'].includes(x.target))continue
     let name=x.target.replace(group+'-','').replaceAll('-',' ')
     if(s.symmetric)name=name.replace(/^l /,'')
     if(x.min&&x.min!=='decr')name+=' · '+x.min+' / '+x.max
     slider(name,s.sliders,x.id,x.l?-1:0,1,d,s.symmetric&&x.target.startsWith('l-')?x.id.replace('/l-','/r-'):null)
   }
 }
}
async function fitReference(file){
 if(busy)return
 busy=true;document.querySelector('main').inert=true
 try{
   const input=copy(s)
   if(file){input.profile=await reference(file);input.reference=file.name;input.wrap=.3}
   let n=0
   const fitted=await match(pack,input,()=>{$('status').textContent='Fitting reference · '+Math.round(++n/27*100)+'%'})
   record();s=fitted;await refresh();toast('Proportions fitted')
 }catch(err){toast(err.message)}finally{busy=false;document.querySelector('main').inert=false;$('status').textContent=''}
}
function render(){
 const mini=s.toy>=0,assets=pack?.assets
 const tabs=['Base','Body','Face','Hair','Tops','Pants','Colours',...mini?[]:['Style','Torso','Limbs','Originals']]
 if(!tabs.includes(tab))tab='Base'
 $('tabs').replaceChildren()
 tabs.forEach(t=>btn($('tabs'),t,()=>{tab=t;render();panel.scrollTop=0;$('tabs').querySelector('.sel').scrollIntoView({inline:'center',block:'nearest'})},tab===t))
 let old=panel.scrollTop;panel.replaceChildren()
 const choose=n=>edit(()=>{s=preset(n)},true)
 if(tab==='Base'){
   title('Chibi & SD mini')
   grid(['Pip','Luma','Miso','Bean'],(_,j)=>choose(toys[j]),s.toy,'grid pics','base')
   if(mini){title('Body type');grid(['Female','Male'],(_,j)=>edit(()=>s.female=j===0),s.female?0:1,'grid two')}
   title('MakeHuman');grid(Object.keys(humans).slice(0,10),choose,s.base)
   title('More characters');grid(Object.keys(humans).slice(10,16),choose,s.base)
   title('Community wardrobe');grid(Object.keys(humans).slice(16),choose,s.base,'grid two')
 }else if(!mini&&!pack){el('p',panel,'Loading local assets…')}
 else if(tab==='Body'){
   if(mini){
     title('Body type');grid(['Female','Male'],(_,j)=>edit(()=>s.female=j===0),s.female?0:1,'grid two')
     for(let [n,k] of [['Head size','head'],['Build','width'],['Waist','waist'],['Leg length','legs'],['Arm length','arms']])slider(n,s,k,.8,1.22)
   }else {
     title('Fit to a reference')
     const picker=el('input',panel);picker.type='file';picker.accept='.glb,.obj';picker.hidden=true
     picker.onchange=()=>{if(picker.files.length)fitReference(picker.files[0])}
     const row=el('div',panel,null,'chips')
     btn(row,'Open GLB or OBJ',()=>picker.click())
     if(s.profile){
       btn(row,'Fit again',()=>fitReference());btn(row,'Remove',()=>edit(()=>{delete s.profile;delete s.reference}))
       el('p',panel,s.reference);slider('Follow silhouette',s,'wrap',0,1)
     }else el('p',panel,'Use an upright, front-facing model in a neutral pose.')
     title('Surface detail')
     grid(['Draft','Smooth','Ultra'],(_,j)=>edit(()=>s.detail=j),s.detail||0)
     for(const [k,n] of Object.entries({gender:'Feminine ↔ Masculine',age:'Age',muscle:'Muscle',weight:'Weight',height:'Height',proportions:'Proportions',cup:'Breast size',firmness:'Breast firmness',african:'African',asian:'Asian',caucasian:'European'}))slider(n,s.macros,k,0,1)
   }
 }else if(tab==='Face'){
   if(mini){
     title('Expression');grid(['Smile','Happy','Wink','Frown','Surprise'],(_,j)=>edit(()=>s.expression=j),s.expression)
     colors([['eye','Iris'],['skin','Skin']]);slider('Eye size',s,'eyeSize',.7,1.22);slider('Eye spacing',s,'eyeGap',.81,1.19)
   }else {
     select('Eyes',assets.eyes,'iris',null);select('Eyebrows',assets.eyebrows,'brows');select('Lashes',assets.eyelashes,'lashes')
     groups(['head','forehead','eyebrows','eyes','nose','mouth','ears','chin','cheek','neck'])
   }
 }else if(tab==='Style')groups(['style','toonhead'])
 else if(tab==='Torso')groups(['torso','breast','stomach','hip','buttocks','pelvis'])
 else if(tab==='Limbs')groups(['armslegs'])
 else if(tab==='Hair'){
   colors([['hairColor','Hair']])
   grid(['Men','Women',...mini?[]:['Original'],'None'],n=>{if(n==='None')edit(()=>s.hair=-1);else {style=n;render()}},style,'chips')
   if(style==='Original'&&!mini)select('MakeHuman & community',assets.hair,'hair','None',()=>{if(!s.hair)s.hair=-1})
   else {
     const offset=style==='Women'?10:0
     title('Hairstyles')
     grid(offset?women:men,(_,j)=>edit(()=>s.hair=j+offset),typeof s.hair==='number'?s.hair-offset:-1,'grid pics','hair'+offset+'-')
   }
 }else if(tab==='Tops'||tab==='Pants'){
   const top=tab==='Tops'
   colors(top?[['shirt','Top'],['trim','Trim']]:[['trouser','Pants'],['shoeColor','Shoes']])
   if(top)grid(['Shirts','T-shirts'],n=>{category=n;render()},category,'grid two')
   if(s.suit)el('p',panel,'Choosing a separate piece replaces the full outfit.')
   const options=top?(category==='Shirts'?shirts:tees):pants
   const selectPiece=j=>edit(()=>{s.suit='';if(top){s.topKind=category;s.top=j;s.extraTop=''}else{s.pants=j;s.extraPants=''}})
   title(top?category:'Pants')
   grid(options,(_,j)=>selectPiece(j),s.suit?-2:top?(s.topKind===category&&!s.extraTop?s.top:-2):s.extraPants?-2:s.pants,'grid pics',top?(category==='Shirts'?'shirt':'tee'):'pant')
   const r=el('div',panel,null,'chips');r.style.marginTop='12px';btn(r,top?'Remove top':'Remove pants',()=>selectPiece(-1))
   if(!top&&mini)btn(r,s.shoes?'Remove shoes':'Add shoes',()=>edit(()=>s.shoes=!s.shoes))
   if(!mini){
     select('Community '+(top?'tops':'pants'),assets.clothes.filter(a=>a.extra&&a.name.includes('pants')!==top),top?'extraTop':'extraPants','Use selected design',()=>s.suit='')
     if(!top)select('Shoes',assets.clothes.filter(a=>a.name.startsWith('shoes')),'shoe')
   }
 }else if(tab==='Originals'){
   select('MakeHuman outfits',assets.clothes.filter(a=>a.name.includes('suit')),'suit','Use separates',()=>{s.tintSuit=false})
   select('Footwear',assets.clothes.filter(a=>a.name.startsWith('shoes')),'shoe')
   select('Hats',assets.clothes.filter(a=>a.name.startsWith('fedora')),'hat')
   select('Skin texture',assets.skins,'skinMap','Use colour',()=>s.mode='Custom')
   select('Hair',assets.hair,'hair','None',()=>{if(!s.hair)s.hair=-1})
 }else if(tab==='Colours'){
   colors([['skin','Skin'],['hairColor','Hair'],['shirt','Top'],['trim','Trim'],['trouser','Pants'],['shoeColor','Shoes'],...mini?[['eye','Iris']]:[]])
   title('Skin tones');swatches('skin',['#f6d7c3','#ffcb9f','#e0ac8a','#c9a08a','#c68b59','#b07a5a','#9c6644','#8d5524','#7a4a2e','#5c3a21','#4a2c1a','#3b2417'])
   title('Hair colours');swatches('hairColor',['#171320','#412625','#a0612f','#e3c99a','#e1dbdb','#a3254c','#5c4c94','#4a829a','#426a63'])
   if(!mini){
     title('Skin finish')
     grid(['Colour','Toon','Realistic'],n=>edit(()=>{s.mode=n;s.skinMap=''}),s.mode||'Colour')
     select('Skin texture',assets.skins,'skinMap','Use colour',()=>s.mode='Custom')
   }
   el('p',panel,'Tap a colour to open the wheel or enter a hex code.')
 }
 panel.scrollTop=old
}
for(const id of ['export','gallery','undo','reset','store','dice','expand','focus','close'])$(id).innerHTML=icon(id)+(id==='export'?'Export':'')
document.querySelector('.logo').innerHTML=icon('logo')
$('name').oninput=e=>{s.name=e.target.value;localStorage.setItem('draft',JSON.stringify(s))}
$('undo').onclick=()=>{if(history.length){s=history.pop();refresh()}}
$('reset').onclick=()=>edit(()=>s=preset(s.base),true)
$('dice').onclick=()=>edit(()=>{
 const rand=n=>Math.floor(Math.random()*n)
 const color=()=>'#'+rand(16777216).toString(16).padStart(6,'0')
 s.hair=rand(20);s.topKind=rand(2)?'Shirts':'T-shirts';s.suit=s.extraTop=s.extraPants='';s.top=rand(20);s.pants=rand(20);s.shirt=color();s.trouser=color();s.hairColor=color()
 if(s.toy<0)for(const k of ['age','gender','weight','height','muscle'])s.macros[k]=.17+Math.random()*.76
 else {s.expression=rand(5);s.width=.9+Math.random()*.21}
})
$('expand').onclick=()=>document.body.classList.toggle('full')
$('focus').onclick=()=>view.reset()
$('close').onclick=()=>sheet.close()
$('store').onclick=()=>{
 let list=read('saved',[]);list.unshift(copy(s));localStorage.setItem('saved',JSON.stringify(list));toast('Saved on this device')
}
$('gallery').onclick=()=>{
 let list=read('saved',[])
 open('Saved characters',list.length?'':'<p>Tap the save icon next to the character name to keep a copy here.</p>')
 list.forEach((item,j)=>{
   const r=el('div',$('inside'),null,'row saved')
   const a=btn(r,item.name||'Untitled',()=>{sheet.close();tab='Base';edit(()=>s=copy(item),true)})
   el('small',a,item.base);const x=btn(r,'Delete',()=>{if(x.textContent!=='Confirm'){x.textContent='Confirm';return}list.splice(j,1);localStorage.setItem('saved',JSON.stringify(list));$('gallery').click()})
 })
}
$('export').onclick=()=>{
 if(ready!==revision||busy||window.savingFile)return
 open('Export character','<p>On Android 10 and newer, verified files appear in Downloads / Character Creator.</p>')
 for(const [ext,note] of [['glb','Rig, materials & textures'],['fbx','Mesh & flat colours'],['blend','Editable mesh · Blender 4.3+']]){
   const b=btn($('inside'),ext.toUpperCase(),async()=>{
     sheet.close();busy=true;$('status').textContent='Preparing '+ext.toUpperCase()+'…'
     document.querySelector('main').inert=true
     try{await new Promise(r=>setTimeout(r,32));await save(view.model,s,ext)}catch(e){console.error(e);toast(e.message)}
     finally{busy=false;$('status').textContent=window.savingFile?'Verifying file…':'';document.querySelector('main').inert=false}
   })
   el('span',b,note)
 }
}
window.finishedSave=()=>{window.savingFile=false;$('status').textContent='';$('export').disabled=ready!==revision}
try{view=viewport($('view'));refresh(true)}catch(e){$('status').textContent='WebGL 2 unavailable. Update Android WebView.';console.error(e)}
if(typeof PREVIEW_TOOLS!=='undefined'&&PREVIEW_TOOLS){
 window.testStudio={view,preset,toys,humans,change:async data=>{s=data;await refresh(true);if(ready!==revision)throw Error('preview failed')},get state(){return s}}
}
