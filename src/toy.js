import {Model,tint,clamp} from './mesh'
import {hairstyle} from './hair'
import {pattern,dress} from './patterns'
// Height, face radii, build, arm reach and the cheek curves in sculpt.py.
const profiles=[
 [1,.346,.333,.31,1,1,.43,.105,.065],
 [1.19,.327,.324,.297,.97,1.08,.495,.18,.035],
 [.799,.435,.399,.37,1.09,.88,.355,.05,.05],
 [.68,.486,.427,.398,1.19,.84,.385,0,.085]
]
export function toy(s){
 const m=new Model(),i=s.toy,sd=i>=2,f=s.female
 const [height,rx,ry,rz,build,reach,flat,taper,cheek]=profiles[i]
 const W=rx*s.head,H=ry*s.head,D=rz*s.head
 const size=build*s.width*(f?.974:1.035)
 const eyeInk='#291d33',skin=s.skin
 const pt=(x,y,z)=>{
   const arm=clamp((Math.abs(x)-.175)*10)*clamp((y-.46)*12)
   const waist=clamp(1-Math.abs(y-.662)*6)*(1-arm)
   const sx=1+waist*(s.waist-1),r=(s.arms*reach-1)*arm
   const X=x*size*sx+Math.sign(x)*Math.max(0,Math.abs(x)-.162)*r
   const Y=(y+Math.min(.495,y)*(s.legs-1)-(Math.max(0,.866-y))*r)*height
   return [X,Y,z*build*(.77+.23*size)*sx]
 }
 const hip=pt(0,.495,0)[1],sh=pt(0,.89,0)[1],Y=sh+H+(sd?.024:.058)
 m.joint('Hips',null,[0,hip,0])
 m.joint('Spine','Hips',pt(0,.574,0));m.joint('Chest','Spine',pt(0,.75,0))
 m.joint('Neck','Chest',[0,sh,0]);m.joint('Head','Neck',[0,Y-H*.85,0])
 for(let a of [-1,1]){
   const side=a>0?'Left':'Right'
   m.joint(side+'Arm','Chest',pt(.158*a,.866,0))
   m.joint(side+'ForeArm',side+'Arm',pt(.304*a,.733,.014))
   m.joint(side+'Hand',side+'ForeArm',pt(.449*a,.601,.03))
   m.joint(side+'UpLeg','Hips',pt(.094*a,.495,0))
   m.joint(side+'Leg',side+'UpLeg',pt(.109*a,.292,.011))
   m.joint(side+'Foot',side+'Leg',pt(.123*a,.083,0))
 }
 function blend(a,b,k){
   k=clamp(k);k=k*k*(3-2*k)
   return [[1-k,m.ids[a]],[k,m.ids[b]]]
 }
 function rig(x,y){
   const side=x>0?'Left':'Right',u=Math.abs(x)
   if(u>.175&&y>.472){
     const t=(u-.158)*1.866+(.866-y)*1.69
     if(t<.24)return blend('Chest',side+'Arm',(t+.04)/.28)
     if(t>.77)return blend(side+'ForeArm',side+'Hand',(t-.865)/.19)
     return blend(side+'Arm',side+'ForeArm',(t-.36)/.28)
   }
   if(y>.905)return blend('Chest','Neck',(y-.9)/.06)
   if(y>.6)return blend('Spine','Chest',(y-.632)/.14)
   if(y>.486)return blend('Hips','Spine',(y-.499)/.1)
   if(y>.373)return blend('Hips',side+'UpLeg',(.49-y)/.116)
   if(y<.151)return blend(side+'Leg',side+'Foot',(.14-y)/.079)
   return blend(side+'UpLeg',side+'Leg',(.345-y)/.119)
 }
 const body=pattern('body'+((sd?2:0)+(f?1:0))),p=new Float32Array(body.pos.length)
 for(let q=0;q<p.length;q+=3)p.set(pt(...body.pos.subarray(q,q+3)),q)
 const faces=[]
 for(let j=0;j<body.faces.length;j+=3){
   const q=body.faces[j]*3,y=body.pos[q+1],x=Math.abs(body.pos[q])
   if(s.shoes&&y<.096)continue
   if(s.pants>=0&&y>.392&&y<.506)continue
   if(s.top>=0&&x<.157&&y>(s.topKind==='T-shirts'&&s.top===13?.663:.532)&&y<.846)continue
   faces.push(...body.faces.slice(j,j+3))
 }
 m.indexed('Body',p,faces,skin,j=>rig(body.pos[3*j],body.pos[3*j+1]))
 const head=pattern('head'+i)
 m.indexed('Head',head.pos.map((x,k)=>k%3===0?x*W:k%3===1?Y+x*H:x*D),head.faces,skin,'Head')
 const face=(x,y,lift=0)=>{
   const width=(1-y*y)**flat*(1+taper*Math.min(0,y)+cheek*Math.exp(-(((y+.52)/.235)**2)))
   const z=(1-y*y)**(flat+.025)*Math.sqrt(Math.max(.0001,1-(x/width)**2))*(1+.12*x*x)+.06*Math.exp(-(((y+.46)/.28)**2))
   return [x*W,Y+y*H,(z+lift)*D]
 }
 // Curved plaques with concentric rings prevent eye and cheek features from
 // sinking into the head in three-quarter and side views.
 function mark(name,x,y,w,h,color,lift,slant=0){
   const pos=[...face(x,y,lift+.008)],tri=[],n=28
   for(let row=1;row<=3;row++)for(let j=0;j<n;j++){
     const a=j*Math.PI*2/n,r=row/3,t=r*Math.cos(a)
     pos.push(...face(x+w*t,y+h*r*Math.sin(a)+t*slant,lift+.008*(1-r*r)))
     const l=1+(row-1)*n+j,b=1+(row-1)*n+(j+1)%n
     if(row===1)tri.push(0,l,b)
     else tri.push(l-n,l,b,l-n,b,b-n)
   }
   m.indexed(name,pos,tri,color,'Head')
 }
 function line(points,r,c=eyeInk,z=.02){m.strand('Expression',points.map(([x,t])=>face(x,t,z)),r*W,c,'Head',18)}
 for(const a of [-1,1]){
   m.oval('Ear',[a*.973*W,Y-.249*H,0],[.124*W,.166*H,.124*D],skin,'Head',-.15*a)
   m.oval('Ear inset',[a*1.007*W,Y-.259*H,.092*D],[.06*W,.092*H,.049*D],tint(skin,.72))
   const x=a*[.384,.374,.393,.376][i]*s.eyeGap,y=[-.162,-.138,-.245,-.212][i]
   const w=[.176,.167,.144,.114][i]*s.eyeSize,h=[.236,.195,.198,.147][i]*s.eyeSize
   const tilt=(i===1?.033:.012)*a
   if(s.expression===1||s.expression===2&&a===1){
     line([[x-w,y-.013],[x,y+.083],[x+w,y-.013]],.021)
   }else{
     mark('Liner',x,y+.013,w*1.06,h*1.02,eyeInk,.013,tilt)
     mark('Sclera',x,y-.007,w,h*.944,'#fff8f3',.026,tilt)
     mark('Iris',x-.013*a,y,w*.806,h*.966,eyeInk,.04)
     mark('Iris colour',x-.013*a,y-.017,w*.727,h*.835,s.eye,.052)
     mark('Iris gradient',x-.013*a,y-.073,w*.61,h*.501,tint(s.eye,1.93),.065)
     mark('Pupil',x-.013*a,y+.043,w*.553,h*.669,eyeInk,.079)
     mark('Glint',x-.36*w,y+.44*h,w*.231,h*.183,'#ffffff',.092)
     mark('Glint',x+.276*w,y-.31*h,w*.118,h*.098,'#fff4da',.095)
     const lid=[[x-.96*a*w,y+.3*h-tilt*a],[x-.48*a*w,y+.88*h],[x,y+h],[x+.69*a*w,y+.82*h+tilt*a],[x+a*1.02*w,y+.244*h]]
     line(lid,.016,eyeInk,.06)
     if(f)line([[x+.74*w*a,y+.79*h],[x+w*a,y+.7*h],[x+1.26*w*a,y+.945*h]],.014,eyeInk,.067)
   }
   let b=y+h+.116,ang=s.expression===3?.063:-.018
   line([[x-a*.12,b-ang],[x,b+.037],[x+a*.116,b+ang]],.014,tint(s.hairColor,.52))
   const cy=y-h-.051
   mark('Cheeks',x+a*.117,cy,.117,.05,'#ee917e',.011,.007*a)
   for(let j=0;j<3;j++){const t=x+a*.117+(j-1)*.047;line([[t-.009,cy-.014],[t+.01,cy+.017]],.006,'#ffc2a9',.025)}
 }
 if(!sd)m.oval('Nose',face(0,-.344,0),[.035*W,.035*H,.037*D],skin)
 if(s.expression===4)mark('Mouth',0,-.52,.063,.084,eyeInk,.013)
 else if(s.expression===1){
   mark('Smile',0,-.523,.126,.088,eyeInk,.018)
   mark('Tongue',0,-.56,.086,.039,'#f38895',.035)
 }else if(i===3&&s.expression===0)line([[-.14,-.475],[-.07,-.529],[0,-.49],[.07,-.529],[.14,-.475]],.013)
 else line([[-.095,s.expression===3?-.548:-.485],[0,s.expression===3?-.494:-.533],[.095,s.expression===3?-.548:-.485]],.013)
 hairstyle(m,s,[0,Y,0],[W,H,D])
 dress(m,s,{point:pt,rig,scale:size})
 if(s.shoes)for(let a of [-1,1]){
   const side=(a>0?'Left':'Right')+'Foot',x=pt(.124*a,.06,0)[0],r=.099*size,h=pt(0,.123,0)[1],d=.139*build
   const shoe=(name,rows,c)=>m.loft(name,rows.map(([t,u,v,z])=>[x,t*h,z*d,r*u,d*v]),c,side)
   shoe('Sneaker',[[.17,.98,1,.39],[.35,1.02,1.04,.39],[.61,1,1,.38],[.78,.947,.905,.33],[1,.9,.73,.168],[1.22,.845,.62,.05],[1.27,.78,.58,.05],[1.22,.52,.44,.05]],s.shoeColor)
   shoe('Sole',[[0,.01,.01,.4],[.02,.92,.97,.4],[.07,1.065,1.073,.4],[.265,1.066,1.074,.4],[.31,1.01,1.041,.4]],s.trim)
   for(let j=0;j<3;j++)m.strand('Laces',[[-.48,-.04],[0,.02],[.48,-.04]].map(([k,t])=>[x+r*k,h*(.77+.136*j),d*(1.266-.175*j+t)]),r*.07,s.trim,side,8)
 }
 return m
}
