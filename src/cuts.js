import {tint,clamp} from './mesh'
// Lengths measured from shoulder to wrist, hip to ankle and shoulder to hip.
export function cut(s){
 const i=s.top,k=s.pants,shirt=s.topKind==='Shirts'
 const sleeve=(shirt?[1,.4,.95,.74,.5,.44,.94,1,.48,.56,1,1,.75,.36,1,.5,.87,1,.84,1]:
 [.39,.38,.34,.42,.41,.49,.47,.45,1,.75,.48,.11,.74,.3,.63,.44,.49,.32,.42,.49])[i]||0
 const leg=[1,1,1,1,.96,1,.98,.98,.91,.72,.49,.32,.95,1,.95,.53,.38,1,1,.87][k]||0
 const hem=i<0?0:shirt?(i===16?1.3:i===15?1.13:.99):i===13?.73:i===14?1.16:1
 const width=(k,t)=>k<0?0:[1,.7,1+t*.48,.96+t*t,1.1-.48*t,1.21,.95,1.05,1.05,1,1.22,1.12,1.1+.68*Math.sin(t*4),1.54,1,1.25,1.1,1.14,1,1.26][k]
 function upper(t,arm,x=0){
   const cuff=arm&&t>sleeve-.082
   if(shirt){
     if(cuff&&[0,5,7,11,14,17].includes(i)||i===2&&t<.29+Math.abs(x)*.09||i===17&&arm||i===8&&arm||i===5&&t<.33-Math.abs(x)*.16||i===19&&!arm&&Math.abs(x)<.41&&t<.61)return s.trim
   }else if(i===2&&cuff||[3,9].includes(i)&&arm||i===5&&Math.floor(t*13)%2===1||i===6&&arm&&t>.26||i===7&&t>.57||i===10&&(Math.abs(t-.4)<.04||Math.abs(t-.54)<.04)||i===15&&t<.34||i===16&&Math.abs(t-.47-.32*x)<.084||i===19&&(t<.29||t>.71))return s.trim
   return s.shirt
 }
 function lower(t,x){
   if((k===7||k===18)&&x>(k===7?.77:.58)||[8,16].includes(k)&&t>leg-.1||k===11&&t>leg-.055||k===19&&Math.floor((t+.12*x)*5)%2)return s.trim
   return s.trouser
 }
 return {i,k,shirt,sleeve,leg,hem,width,upper,lower}
}
// Local coordinates on front of shirt. Width is a half-width.
export function details(m,s,at,W,H,b){
 const {i,shirt,hem}=cut(s);if(i<0)return
 const ink=tint(s.shirt,.55),trim=s.trim
 function plate(name,p,c,lift=.014){
   const points=p.map(([x,t])=>at(x,t,lift)),f=[]
   const middle=[0,1,2].map(k=>points.reduce((a,p)=>a+p[k],0)/p.length)
   middle[2]+=.026*W
   for(let j=0;j<p.length;j++)f.push(p.length,j,(j+1)%p.length)
   m.indexed(name,[...points,middle].flat(),f,c,b)
 }
 function line(pts,color,r=.024){m.strand('Stitch',pts.map(([x,t])=>at(x,t,.038)),r*W,color,b)}
 function pocket(a){
   const x=.46*a
   plate('Pocket',[[x-.19,.32],[x+.19,.32],[x+.18,.51],[x,.57],[x-.18,.51]],tint(s.shirt,.72),.04)
   line([[x-.18,.34],[x,.34],[x+.18,.34]],trim)
 }
 if(shirt){
   const stop=i===12?.51:hem
   for(const x of (i===10||i===18?[-.26,.26]:[0])){
     line([[x,.14],[x,.32],[x,.55],[x,stop]],ink,.025)
     for(let t=.28;t<=stop-.026;t+=.145)m.oval('Button',at(x,t,.067),[W*.046,W*.046,W*.024],trim,b,0,12)
   }
   if(![3,12,18].includes(i))for(const a of [-1,1]){
     const out=i===5?.88:i===1||i===13?.66:.49
     plate('Collar',[[0,.16],[a*.38,.025],[a*out,.177],[a*.24,i===5?.38:.29]],i===2||i===9?ink:trim,.058)
   }
   if([4,9,0,2].includes(i))pocket(1)
   if([4,9].includes(i))pocket(-1)
   if(i===6||i===11)for(const a of [-1,1])plate('Bow',[[0,.25],[a*.33,.17],[a*.33,.35]],'#302639',.12)
   if(i===7)plate('Tie',[[0,.15],[.105,.24],[.065,.3],[.115,.67],[0,.78],[-.115,.67],[-.065,.3],[-.105,.24]],'#b53440',.115)
   if(i===8||i===17)for(const a of [-1,1])line([[a*.06,.18],[a*.06,.54],[a*.06,.97]],trim)
 }else{
   if(i===4)pocket(1)
   if(i===1)line([[-.42,.06],[0,.31],[.42,.06]],trim,.046)
   if(i===6)for(let x of [-.16,.16])line([[x-.1,.39],[x,.35],[x,.64]],trim,.065)
   if(i===17)plate('Heart',[[0,.38],[.14,.31],[.3,.34],[.34,.45],[0,.69],[-.34,.45],[-.3,.34],[-.14,.31]],trim,.075)
   if(i===18)plate('Star',Array.from({length:10},(_,j)=>{const a=j*Math.PI/5,r=j%2?.45:1;return [.36*r*Math.sin(a),.495-.207*r*Math.cos(a)]}),trim,.068)
 }
}
export function legDetail(m,s,at,r,b){
 const k=s.pants;if(![5,14,15,19,6].includes(k))return
 const t=k===14?.53:k===17?.13:k===15?.29:k===6?.12:.34
 const col=tint(s.trouser,.66)
 m.oval('Panel',at(t),[.76*r,(k===17?.32:.85)*r,.23*r],k===17?s.trim:col,b)
 if(k===5||k===15||k===19)m.oval('Flap',at(t-.055),[.83*r,.28*r,.26*r],s.trim,b)
}
