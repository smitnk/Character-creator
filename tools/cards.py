"""Render the catalogue from the same geometry used at runtime. Run from project root."""
import os,threading,http.server,functools,subprocess,base64,zipfile,io
from pathlib import Path
from playwright.sync_api import sync_playwright
tmp=Path('build/cards')
tmp.mkdir(parents=True,exist_ok=True)
(tmp/'sculpt.pack').write_bytes(Path('app/src/main/assets/sculpt.pack').read_bytes())
for n in ['index.html','studio.css']:(tmp/n).write_bytes(Path('src',n).read_bytes())
subprocess.run(['node_modules/.bin/esbuild','src/main.js','--bundle','--minify','--define:PREVIEW_TOOLS=true','--outfile=build/cards/app.js'],check=True)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(tmp)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':240,'height':450},device_scale_factor=1)
 p.add_init_script('window.renderCards=true')
 p.goto('http://127.0.0.1:%d/'%srv.server_port)
 p.wait_for_function("!document.getElementById('export').disabled")
 p.evaluate("""()=>{document.getElementById('stage').style.cssText='width:168px;height:168px;flex:0 0 168px;';}""")
 output=io.BytesIO()
 with zipfile.ZipFile(output,'w') as z:
  for group in ['base','hair0-','hair10-','shirt','tee','pant']:
   for index in range(4 if group=='base' else 10 if group.startswith('hair') else 20):
    file=group+str(index)+'.webp'
    data=p.evaluate("""async ([g,i])=>{
      const t=testStudio,s=t.preset(t.toys[g==='base'?i:0]),v=t.view
      if(g.startsWith('hair')){s.hair=i+(g==='hair0-'?0:10);s.hairColor='#9e5761';s.female=g!=='hair0-'}
      if(g==='shirt'||g==='tee'){s.topKind=g==='shirt'?'Shirts':'T-shirts';s.top=i;s.shirt=g==='shirt'?'#497ec3':'#d85446'}
      if(g==='pant'){s.pants=i;s.trouser='#526fa6';s.top=-1}
      await t.change(s)
      if(['shirt','tee','pant'].includes(g)){
        for(const o of v.model.root.children)if(o.isMesh){
          o.visible=g==='pant'?['Waistband','Hips','Pants','Panel','Flap','Hem'].includes(o.name):
          ['Shirts','T-shirts','Sash','Neckband','Stitch','Pocket','Button','Collar','Bow','Tie','Heart','Star','Shoulder','Sleeves','Cuff'].includes(o.name)
        }
      }
      const [scale,y]=g==='base'?[1.14,0]:g==='pant'?[3.02,-.343]:g.startsWith('hair')?[1.71,.218]:[1.88,-.133]
      return v.portrait(scale,y)
    }""",[group,index])
    raw=base64.b64decode(data.split(',')[1])
    (tmp/file).write_bytes(raw); z.writestr(file,raw)
    print(file,len(raw),flush=True)
 b.close()
Path('tools/cards.txt').write_bytes(base64.encodebytes(output.getvalue()))
