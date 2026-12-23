import {tint} from './mesh'
export function hairstyle(m,s,center,[w,h,d],bone='Head'){
 const i=s.hair;if(i===-1)return
 const [x,y,z]=center, c=s.hairColor, light=tint(c,1.24), dark=tint(c,.75)
 const point=([a,b,t])=>[x+a*w,y+b*h,z+t*d]
 const ball=(p,r,angle=0,color=c)=>m.oval('Hair',point(p),[w*r[0],h*r[1],d*r[2]],color,bone,angle)
 const lock=(rows,col=c)=>{
   const curve=[]
   for(let j=0;j<rows.length-1;j++)for(let n=0;n<4;n++){
     const r=n/4
     curve.push(rows[j].map((b,k)=>{
       const a=rows[Math.max(j-1,0)][k],c=rows[j+1][k],d=rows[Math.min(j+2,rows.length-1)][k]
       return b+.5*r*(c-a+r*(2*a-5*b+4*c-d+r*(3*(b-c)+d-a)))
     }))
   }
   curve.push(rows[rows.length-1])
   m.loft('Locks',curve.map(([a,b,t,u,v])=>[...point([a,b,t]),w*Math.max(.005,u),d*Math.max(.005,v)]),col,bone,14)
 }
 const back=[10,15,18,19].includes(i),short=[0,1,4,7].includes(i)
 const rows=Array.from({length:17},(_,j)=>[0,0,0,0,0])
 m.loft('Hair cap',rows,c,bone,48,false,(_,ph,j)=>{
   const front=Math.cos(ph),end=1.16+(1-front)*.64+(short?0:.10)+.028*Math.cos(9*ph)
   const a=.002+end*(1-j/16),k=short?1.07:1.12
   return point([Math.sin(ph)*Math.sin(a)*k,Math.cos(a)*k+.018,front*Math.sin(a)*k])
 })
 if(i===0)return
 if(back){
   const bottom=i===15?-2.02:i===18?-.7:-1.16
   lock([[0,bottom-.06,-.59,.84,.19],[0,bottom,-.56,1.03,.38],[0,-.38,-.52,1.09,.55],[0,.32,-.44,1.04,.63],[0,.82,-.34,.73,.52]],dark)
   for(const a of [-1,1]){
     lock([[a*.89,bottom,.15,.01,.02],[a*.93,bottom+.19,.16,.2,.34],[a*.98,-.33,.23,.16,.48],[a*.88,.28,.17,.2,.55],[a*.58,.76,.18,.25,.44]],c)
     if(i===19)for(let k=0;k<4;k++)ball([a*(.88+.075*Math.sin(k*3)),-.28-k*.26,.26],[.29,.33,.34],a*.32,k%2?light:c)
   }
 }
 if(i===1)for(let j=-2;j<=2;j++)ball([j*.28,.77-j*j*.04,.38],[.34,.39,.44],-.26)
 if(i===4)for(let j=-3;j<=3;j++){let a=j*.39;ball([0,1.03*Math.cos(a),Math.sin(a)],[.23,.42,.32],0,j%2?light:c)}
 if(i===5){
   for(let j=0;j<15;j++){let a=j*2*Math.PI/15;ball([.89*Math.sin(a),.54+.09*Math.cos(4*a),.84*Math.cos(a)],[.31,.34,.32],j*.4,j%3?c:light)}
   for(let j=-2;j<=2;j++)ball([j*.32,1-j*j*.055,0],[.33,.29,.45])
 }
 if(i===9)for(const a of [-1,1]){
   for(let j=0;j<3;j++)ball([a*(.84+j*.032),-.21-j*.22,-.18],[.25,.38,.39],a*.26,j===1?light:c)
   ball([a*.32,.89,.34],[.55,.36,.42],-a*.4)
 }
 if(i===8)for(let j=-3;j<=3;j++)lock([[j*.2,.43,.18,.34,.5],[j*.29,.91-j*j*.04,.21,.28,.4],[j*.45+.15,1.43-j*j*.08,.22,.009,.01]],j%2?c:light)
 if([2,3,6,9,10,11,12,13,14,15,16,17,18,19].includes(i)){
   const blunt=[10,15,18].includes(i),middle=[6,17,19].includes(i)
   for(let j=-3;j<=3;j++){
     const a=j*.24, b=Math.sqrt(1-a*a),side=middle?Math.sign(j):1
     const low=blunt?.17:middle?.36-Math.abs(a)*.51:.07+.23*Math.abs(a-.27)+.07*Math.sin(8*a)
     const shift=blunt?0:(i===2?.295:.155)*side
     lock([[a+shift,low,b*.99,blunt?.118:.007,.04],[a+shift*.7,low+.15,b*.97,.17,.119],[a,.51,b*.87,.225,.2],[a*.68-shift,.87,b*.56,.22,.18],[a*.4-shift,1.06,.24,.03,.03]],j%3===0?light:c)
   }
   for(const a of [-1,1])lock([[a*.89,-.36,.4,.01,.02],[a*.86,.12,.47,.15,.18],[a*.67,.57,.47,.25,.22],[a*.38,.87,.31,.21,.22]])
 }
 if(i===11){
   for(let j=0;j<4;j++)ball([-.71+.18*j,.56+j*.097,.52],[.23,.39,.21],-.59,j%2?light:c)
   ball([.91,.08,.44],[.084,.078,.09],0,s.trim)
 }
 if(i===3)ball([.06,.98,.49],[.68,.37,.46],-.22,light)
 if(i===7||i===12){
   ball([0,.95,-.54],[.48,.44,.47])
   if(i===12) lock([[.18,-1.22,-1.24,.01,.06],[.01,-.7,-1.35,.34,.32],[.19,.06,-1.27,.47,.41],[.08,.73,-1.04,.44,.37],[0,1.04,-.61,.18,.2]])
 }
 for(const a of [-1,1]){
   if(i===14){
     ball([a*.89,.79,-.28],[.48,.49,.47],0,dark)
     ball([a*.92,.85,-.24],[.46,.43,.48])
     ball([a*.83,.68,.28],[.15,.071,.093],-a*.7,s.trim)
     ball([a*.924,.595,.28],[.067,.125,.086],a*.38,s.trim)
     ball([a*.868,.65,.35],[.062,.06,.059],0,tint(s.trim,.78))
   }
   if(i===13){
     ball([a*.95,.35,-.32],[.25,.27,.29],0,s.trim)
     lock([[a*1.52,-1.38,-.1,.02,.03],[a*1.25,-1.09,-.23,.24,.25],[a*1.25,-.36,-.3,.32,.34],[a*1.23,.23,-.28,.27,.3],[a*.95,.51,-.32,.08,.07]])
   }
   if(i===17||i===16&&a===1)for(let j=0;j<8;j++){
     const r=.22-j*.014
     ball([a*(.91+j*.009)+.06*(-1)**j,-.41-j*.18,.3+j*.04],[r,r*1.35,r],.45*(-1)**j,j%2?c:light)
   }
 }
}
