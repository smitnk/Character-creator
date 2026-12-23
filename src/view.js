import * as T from 'three'
import {clamp} from './mesh'
export function viewport(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:false,powerPreference:"high-performance"})
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,60),spin=new T.Group()
 scene.add(spin)
 scene.add(new T.HemisphereLight(0xfffaff,0xffdfec,1.79))
 function lamp(color,p,n){const l=new T.DirectionalLight(color,n);l.position.set(...p);scene.add(l)}
 lamp(0xffeee2,[3,5,4],1.65);lamp(0xe2ceff,[-2,2,-2],2.25);lamp(0xd2e6ff,[-3,1,4],.54)
 const shade=document.createElement('canvas');shade.width=shade.height=128
 const c=shade.getContext('2d'),grad=c.createRadialGradient(64,64,2,64,64,64)
 grad.addColorStop(0,'#09051caa');grad.addColorStop(1,'#0f082000');c.fillStyle=grad;c.fillRect(0,0,128,128)
 const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,side:T.DoubleSide}))
 shadow.rotation.x=-Math.PI/2;scene.add(shadow)
 let size=1,breadth=1,off=0,zoom=1,yaw=-.12,angle=.095,pan=0,model
 function draw(){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!h||!w)return
   const height=Math.max(size*1.23,breadth*1.13*h/w)/zoom,width=height*w/h
   Object.assign(camera,{left:-width/2,right:width/2,top:height/2,bottom:-height/2})
   camera.updateProjectionMatrix()
   const center=off+pan*size-height*.022
   camera.position.set(0,center+Math.sin(angle)*5,Math.cos(angle)*5);camera.lookAt(0,center,0)
   spin.rotation.y=yaw
   renderer.render(scene,camera)
 }
 function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);draw()}
 new ResizeObserver(resize).observe(canvas)
 function set(m){
   model?.dispose();spin.clear();model=m;if(!window.renderCards)m.batch();spin.add(m.root)
   const box=new T.Box3().setFromObject(m.root)
   size=box.max.y-box.min.y;off=(box.max.y+box.min.y)/2;breadth=box.max.x-box.min.x
   shadow.position.y=box.min.y-.002;shadow.scale.set(size*.85,size*.6,1)
   draw()
 }
 function reset(){zoom=1;yaw=0;angle=.08;pan=0;draw()}
 let frame=0
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
 const pts=new Map()
 function dist(){const [a,b]=pts.values();return Math.hypot(a.x-b.x,a.y-b.y)||1}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,e)}
 canvas.onpointermove=e=>{
   const prev=pts.get(e.pointerId);if(!prev)return
   const dy=e.y-prev.y
   if(pts.size===1){yaw+=(e.x-prev.x)*.013;if(zoom>1.15)pan=clamp(pan+dy/canvas.clientHeight/zoom,-.6,.6);else angle=clamp(angle+dy*.008,-1.2,1.2)}
   else{const old=dist();pts.set(e.pointerId,e);zoom=clamp(zoom*dist()/old,.6,5);pan=clamp(pan+dy/canvas.clientHeight/zoom*.5,-.6,.6)}
   pts.set(e.pointerId,e);schedule()
 }
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pts.delete(e.pointerId)
 canvas.onwheel=e=>{zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.6,5);draw()}
 canvas.ondblclick=reset
 return {set,reset,draw,get model(){return model},portrait(scale,y){
   zoom=scale;angle=.035;yaw=-.09;pan=y;shadow.visible=false;resize()
   const url=canvas.toDataURL('image/webp',.88);shadow.visible=true;reset();return url
 }}
}
