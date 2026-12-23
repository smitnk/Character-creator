import {clamp} from './mesh'
export function picker(label,value,open,choose){
 open(label,'<canvas id="wheel" width="360" height="360"></canvas><div class="row"><small>Brightness</small><input type="range" min="0" max="100" id="val"></div><div class="row"><i class="preview"></i><input maxlength="7" id="hex" aria-label="Hex colour"><button class="cta" id="use">Apply</button></div>')
 const $=id=>document.querySelector(id),canvas=$('#wheel'),ctx=canvas.getContext('2d'),hex=$('#hex'),slider=$('#val')
 let h=0,s=1,v=1
 function hsv(str){
   const [r,g,b]=str.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
   v=Math.max(r,g,b)
   const d=v-Math.min(r,g,b);s=v?d/v:0
   h=d?((v===r?(g-b)/d:v===g?(b-r)/d+2:(r-g)/d+4)+6)%6:0
   slider.value=v*100
 }
 function rgb(h,s,v){
   return [5,3,1].map(n=>{let k=(n+h)%6;return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1))))})
 }
 const wheel=ctx.createImageData(360,360)
 for(let j=0;j<360;j++)for(let i=0;i<360;i++){
   let x=(i-180)/170,y=(j-180)/170,r=Math.hypot(x,y)
   if(r<=1)wheel.data.set([...rgb((Math.atan2(y,x)*3/Math.PI+6)%6,r,1),255],4*(j*360+i))
 }
 function draw(write=true){
   ctx.putImageData(wheel,0,0)
   ctx.beginPath();ctx.arc(180,180,170,0,Math.PI*2);ctx.fillStyle='rgba(0,0,0,'+(1-v)+')';ctx.fill()
   ctx.beginPath();ctx.arc(180+s*170*Math.cos(h*Math.PI/3),180+s*170*Math.sin(h*Math.PI/3),10,0,Math.PI*2)
   ctx.strokeStyle='#221e32';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.stroke()
   const color='#'+rgb(h,s,v).map(x=>x.toString(16).padStart(2,'0')).join('')
   if(write)hex.value=color
   $('.preview').style.background=color
 }
 function sample(e){
  const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*360/rect.width-180,y=(e.clientY-rect.top)*360/rect.height-180
  h=(Math.atan2(y,x)*3/Math.PI+6)%6;s=clamp(Math.hypot(x,y)/170);draw()
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);sample(e)}
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))sample(e)}
 slider.oninput=()=>{v=slider.value/100;draw()}
 const valid=()=>/^#[0-9a-f]{6}$/i.test(hex.value)
 hex.oninput=()=>{if(valid()){hsv(hex.value);draw(false)}}
 $('#use').onclick=()=>{if(valid())choose(hex.value);else hex.focus()}
 hsv(value);draw(false)
}
