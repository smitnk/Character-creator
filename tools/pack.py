"""Package the original Body Creator data without a network dependency at runtime."""
from pathlib import Path
from shutil import copy
import json,numpy as np
d=Path('build/body-data')
dest=Path('app/src/main/assets')
dest.mkdir(parents=True,exist_ok=True)
for f in d.iterdir():
 if f.name.startswith(('tex_','LICENSE')) or f.name in ('assets.npz','body.npz','eye.png'):
  copy(f,dest/f.name)
def load(name):return json.loads((d/(name+'.json')).read_text())
pack={k:load(k) for k in ('assets','modifiers','targets','skeleton')}
bones=list(pack['skeleton']['bones'])
w=[[] for _ in range(19158)]
for k,a in load('weights').items():
 if k in bones:
  for i,v in a:w[i].append((v,bones.index(k)))
pack['weights']=[sorted(row,reverse=True)[:4] for row in w]
(dest/'human.json').write_text(json.dumps(pack,separators=(',',':')))
for dep in ['three','fflate']:
 copy('node_modules/'+dep+'/LICENSE',dest/(dep+'.txt'))
import sys,re
sys.path.insert(0,'build/packs')
import build_assets as source
source.TEX=512
arrays=dict(np.load(d/'assets.npz'))
for f in sorted(Path('build/packs/extra').glob('*/*/*.mhclo')):
 if not re.search(r'(?im)^# license:? CC-?0\s*$',f.read_text(errors='ignore')): continue
 kind,name=f.parts[-3:-1]
 proxy,obj,mat,label,z=source.read_mhclo(f)
 nv,uv,faces=source.read_obj(f.parent/obj)
 if nv!=len(proxy['refs']) or nv>16000 or not len(uv): continue
 color,alpha,tex=source.material(str(f.parent),mat,kind,name,str(dest))
 prefix=f'{kind}.{name}.'
 for k,v in proxy.items():arrays[prefix+k]=v
 arrays[prefix+'uvs']=uv
 arrays[prefix+'faces']=np.asarray([q for q,t in faces],np.int32)
 arrays[prefix+'uvf']=np.asarray([t for q,t in faces],np.int32)
 pack['assets'][kind].append(dict(name=name,label=name.replace('_',' '),tex=tex,alpha=alpha,color=color,extra=True))
 print(name,nv,tex)
np.savez_compressed(dest/'assets.npz',**arrays)
(dest/'human.json').write_text(json.dumps(pack,separators=(',',':')))
