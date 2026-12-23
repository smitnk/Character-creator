import {Model,tint,mix,clamp} from './mesh'
import {hairstyle} from './hair'
import {cut,details,legDetail} from './cuts'

// Independent profile designs. Dimensions are in metres. The first two have
// longer legs and shaped jaws. Minis have a flattened chin and mitten hands.
const designs=[
 [.385,.34,.295,.415,.356,.153,.079,.11,.1],
 [.342,.312,.293,.49,.396,.161,.071,.078,.05],
 [.437,.389,.366,.285,.294,.167,.088,.165,.17],
 [.408,.346,.324,.237,.239,.19,.102,.24,.23]
]
export function toy(s){
 const m=new Model(),v=s.toy,sd=v>=2,f=s.female,ink='#301e33'
 let [w,h,d,L,H,R,r,flat,cheek]=designs[v]
 w*=s.head;h*=s.head;d*=s.head;L*=s.legs;R*=s.width;r*=Math.sqrt(s.width)
 const hip=.087+L,shoulder=hip+H,Y=shoulder+h+(sd?.019:.048),skin=s.skin,
   W=R*(f?.94:1.08),D=R*.79,spread=R*.57,arm=H*s.arms*(sd?.86:1.05),base=cut(s)
 const {i,k,shirt,sleeve,hem,leg,width,upper,lower}=base
 const ax=t=>W*.86+arm*.72*t,ay=t=>shoulder-.025-arm*.76*t
 m.joint('Hips',null,[0,hip,0]);m.joint('Spine','Hips',[0,hip+.19*H,0])
 m.joint('Chest','Spine',[0,hip+.62*H,0]);m.joint('Neck','Chest',[0,shoulder,0]);m.joint('Head','Neck',[0,Y-h*.88,0])
 const pair=(a,b,t)=>[[1-clamp(t),m.ids[a]],[clamp(t),m.ids[b]]]
 const bodyWeight=t=>t<.61?pair('Chest','Spine',(t-.28)/.33):pair('Spine','Hips',(t-.61)/.34)
 // A superellipse with a rounded jaw. Facial features lie on the same surface.
 const radius=t=>Math.pow(Math.max(.00001,1-t*t),.49-flat*.65)*(1+cheek*Math.exp(-(((t+.52)/.29)**2))*.55+t*(v===1?.12:.035))
 const depth=t=>Math.pow(Math.max(.00001,1-t*t),.48-flat*.5)
 const face=(x,t,lift=0)=>[x*w,Y+t*h,d*(Math.sqrt(Math.max(.001,1-(x/radius(t))**2))*depth(t)+lift)]
 const rows=Array.from({length:43},(_,j)=>{const t=-Math.cos(Math.PI*j/42);return [0,Y+h*t,0,w*radius(t),d*depth(t)]})
 m.loft('Head',rows,skin,'Head',64)
 m.oval('Neck',[0,shoulder+.02,0],[R*.44,.11,R*.44],skin,'Neck')
 function stroke(pts,rad,c=ink){m.strand('Expression',pts.map(([x,y])=>face(x,y,.019)),w*rad,c,'Head',18)}
 function spot(name,x,t,rx,ry,c,lift){
   const p=[...face(x,t,lift+.023)],ix=[]
   for(let a=0;a<32;a++){
     const q=a*Math.PI/16
     p.push(...face(x+rx*Math.sin(q),t+ry*Math.cos(q),lift));ix.push(0,(a+1)%32+1,a+1)
   }
   m.indexed(name,p,ix,c,'Head')
 }
 for(const a of [-1,1]){
   m.oval('Ear',[a*.97*w,Y-h*.29,0],[w*.133,h*.181,d*.116],skin)
   m.oval('Ear inset',[a*1.002*w,Y-h*.292,.082*d],[w*.073,h*.097,d*.038],tint(skin,.72))
   const x=a*[.385,.373,.402,.359][v]*s.eyeGap,t=sd?-.225:-.17,rx=[.139,.153,.106,.089][v]*s.eyeSize,ry=[.218,.212,.167,.153][v]*s.eyeSize
   if(s.expression===1||s.expression===2&&a===1)stroke([[x-rx,t-.018],[x,t+.057],[x+rx,t-.018]],.024)
   else {
     spot('Eye line',x,t,rx*1.08,ry*1.07,ink,.013)
     if(v<2)spot('Sclera',x,t-.009,rx*.969,ry*.96,'#fff8ef',.036)
     spot('Iris',x-a*.014,t,rx*.805,ry*.94,s.eye,.059)
     spot('Pupil',x-a*.014,t+.038,rx*.694,ry*.76,ink,.082)
     spot('Iris light',x-a*.01,t-ry*.65,rx*.436,ry*.167,tint(s.eye,2.1),.103)
     spot('Catch light',x-rx*.37,t+ry*.47,rx*.31,rx*.346,'#ffffff',.112)
     spot('Glint',x+rx*.29,t-ry*.23,rx*.14,rx*.15,'#fffefb',.114)
     if(f)stroke([[x+a*rx*.6,t+ry*.81],[x+a*rx,t+ry*.56],[x+a*rx*1.33,t+ry*.74]],.015)
   }
   if(!sd)stroke([[x-.105,.147-a*(s.expression===3?.09:0)],[x,.188],[x+.105,.15+a*(s.expression===3?.09:0)]],.018,tint(s.hairColor,.53))
   if(v===1)for(let j=-1;j<=1;j++)spot('Freckles',x+a*(.074+j*.066),t-ry-.05+.015*(j%2),.016,.019,tint(skin,.56),.012)
   else spot('Blush',x+a*.14,t-ry-.051,.116,.049,'#f58e83',.009)
 }
 if(v===3&&s.expression===0)stroke([[-.14,-.475],[-.07,-.529],[0,-.49],[.07,-.529],[.14,-.475]],.016)
 else if(s.expression===4)spot('Mouth',0,-.515,.068,.084,ink,.016)
 else stroke([[-.108,s.expression===3?-.56:-.48],[0,s.expression===3?-.51:-.543],[.108,s.expression===3?-.56:-.48]],.013)
 hairstyle(m,s,[0,Y,0],[w,h,d])
 // Build continuous surfaces with independently coloured panels.
 function surface(name,N,P,mat,weight,n=32){
   const p=[],groups=new Map()
   for(let j=0;j<=N;j++)for(let u=0;u<n;u++){
     const a=u*2*Math.PI/n,t=j/N
     p.push(...P(t,Math.sin(a),Math.cos(a)))
     if(j){
       const c=mat((j-.5)/N,Math.sin(a+Math.PI/n))
       if(!groups.has(c))groups.set(c,[])
       const l=(j-1)*n+u,r=(j-1)*n+(u+1)%n
       groups.get(c).push(l,l+n,r,r,l+n,r+n)
     }
   }
   for(const [color,idx] of groups)m.indexed(name,p,idx,color,q=>weight(Math.floor(q/n)/N))
 }
 const span=t=>(1-(f?.21:.075)*Math.sin(Math.PI*clamp(t))+(s.waist-1)*Math.sin(Math.PI*clamp(t))+(f?.145:.04)*t)*(.47+.53*Math.min(1,Math.sqrt(t/.18)))
 const torso=(t,x,z,extra)=>[x*(W*span(t)+extra),shoulder+.014-t*H,z*(D*(.6+.4*Math.min(t/.19,1))*(.97+.07*t)+extra)]
 surface('Body',22,(t,x,z)=>torso(t,x,z,0),()=>skin,bodyWeight)
 m.oval('Hips',[0,hip+.022,0],[W*(f?1.07:1.02),r*1.29,D*1.04],k<0?skin:s.trouser,'Hips')
 if(k>=0)m.loft('Waistband',[[0,hip-.04,0,W*1.13,D*1.05],[0,hip+.015,0,W*1.21,D*1.12],[0,hip+.062,0,W*1.13,D*1.12],[0,hip+.067,0,W*.92,D*.91]],s.trouser,'Hips')
 if(i>=0){
   const puff=i===14&&!shirt?.042:.031
   surface(s.topKind,40,(t,x,z)=>torso((hem+.033)*t,x,z,puff),t=>upper(t*hem,false,0),t=>bodyWeight(t*hem))
   if(!shirt&&i===16){
     // Sash across the front.
     for(let j=-9;j<=9;j++){
       const x=j*.09,t=.49+x*.32
       m.oval('Sash',torso(t,x,Math.sqrt(1-x*x),puff+.006),[W*.11,H*.085,.009],s.trim,'Chest',-.5,12)
     }
   }
   m.oval('Neckband',[0,shoulder+.014,0],[W*.59,i===12&&!shirt||i===3&&shirt?.052:.024,D*.81],shirt||i===2?s.trim:tint(s.shirt,.79),'Chest')
   details(m,s,(x,t,e)=>torso(t,x,Math.sqrt(1-x*x),puff+e*W),W,H,'Chest')
 }
 for(const a of [-1,1]){
   const side=a===1?'Left':'Right',A=side+'Arm',B=side+'ForeArm',C=side+'Hand',U=side+'UpLeg',J=side+'Leg',F=side+'Foot'
   const limb=t=>[a*ax(t),ay(t),.016*t]
   const legX=t=>a*(spread+.039*t)
   m.joint(A,'Chest',limb(0));m.joint(B,A,limb(.53));m.joint(C,B,limb(1))
   m.joint(U,'Hips',[legX(0),hip,0]);m.joint(J,U,[legX(.5),hip-.5*L,0]);m.joint(F,J,[legX(1),.087,0])
   const aw=t=>pair(A,B,(t-.41)/.23),lw=t=>pair(U,J,(t-.36)/.28)
   const upperArm=(t,x,z,q)=>[a*ax(t)+x*.73*q,ay(t)+a*x*.68*q,.016*t+z*q]
   m.oval('Shoulder',limb(0),[r*.88,r*.9,r*.86],i>=0?upper(.03,true):skin,A)
   surface('Arm',15,(t,x,z)=>upperArm(t,x,z,r*(.82-.27*t)),()=>skin,aw)
   if(i>=0)surface('Sleeves',22,(t,x,z)=>upperArm(t*sleeve,x,z,r*(1.05-.17*t+(i===14&&!shirt?.31:0))),t=>upper(t*sleeve,true),t=>aw(t*sleeve))
   if(i>=0){const edge=sleeve, q=r*(1.05-.17*edge+(i===14&&!shirt?.31:0));surface('Cuff',1,(t,x,z)=>upperArm(edge,x,z,mix(q,r*.48,t)),()=>upper(edge,true),()=>aw(edge))}
   const hand=limb(1.11)
   m.oval('Palm',hand,[r*.71,r*(sd?.81:.91),r*.68],skin,C,a*.68)
   m.oval('Thumb',[hand[0]-a*r*.38,hand[1]+r*.27,hand[2]+r*.48],[r*.39,r*.52,r*.37],skin,C,-a*.63)
   if(!sd)for(let j=0;j<4;j++){
     const offset=(j-1.5)*r*.275
     m.oval('Finger',[hand[0]+a*(r*.43+offset*.61),hand[1]-r*.49+offset*.62,hand[2]-offset*.42],[r*.216,r*(.49-.05*Math.abs(j-1.4)),r*.26],skin,C,a*.68,14)
   }
   const lr=t=>r*(1.079-.25*t+.085*Math.cos(t*6))
   surface('Leg',20,(t,x,z)=>[legX(t)+x*lr(t),hip-L*t,z*lr(t)],()=>skin,lw)
   if(k>=0){
     const rr=t=>lr(t)+r*(.035+width(k,t)*.29+
       (k===3?.48*t*t:k===2?.26*t*t:k===13?.28*t:k===12?.39*Math.sin(t*3.13):k===4?.18*Math.sin(t*4):0))
     surface('Pants',32,(t,x,z)=>[legX(t*leg)+x*rr(t*leg),hip-L*t*leg,z*rr(t*leg)],(t,x)=>lower(t*leg,a*x),t=>lw(t*leg))
     surface('Hem',1,(t,x,z)=>[legX(leg)+x*mix(rr(leg),lr(leg)*.95,t),hip-L*leg,z*mix(rr(leg),lr(leg)*.95,t)],()=>lower(leg,0),()=>lw(leg))
     if([4,8,9,12].includes(k))surface('Hem',4,(t,x,z)=>[legX(leg)+x*rr(leg)*1.04,hip-L*leg+L*t*.09,z*rr(leg)*1.04],()=>k===8?s.trim:tint(s.trouser,.67),()=>lw(leg))
     if(k===17)for(let j=0;j<3;j++)m.oval('Panel',[legX(.14),hip-L*(.07+.096*j),rr(.18)],[r*.137,r*.137,.018],s.trim,U,0,12)
     legDetail(m,s,t=>[legX(t),hip-L*t,rr(t)],r,k===14?J:U)
   }
   const foot=[legX(1),.076,.034]
   m.oval('Foot',foot,[r*1.03,.073,r*1.49],s.shoes?s.shoeColor:skin,F)
   if(s.shoes){
     m.oval('Sole',[foot[0],.032,.038],[r*1.12,.031,r*1.52],s.trim,F)
     for(let j=0;j<2;j++)m.oval('Lace',[foot[0],.132-j*.018,.087+j*.031],[r*.57,.012,.014],s.trim,F)
   }
 }
 return m
}
