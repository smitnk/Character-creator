import hashlib,json,subprocess,concurrent.futures,pathlib,sys
folder=pathlib.Path('build/body-data')
folder.mkdir(exist_ok=True,parents=True)
url="https://github.com/smitnk/Img-2-3d/releases/download/body-assets-v1/"
def get(file):
 path=folder/file
 def valid():
  return path.exists() and (hashlib.sha256(path.read_bytes()).hexdigest()==('a0f0e48446cb6bac91a83b97070ba16ccd99fa56112668f385a8b87dbc82387c' if file=='body_info.json' else info[file]['sha256']))
 if not valid():
  subprocess.run(['curl']+sys.argv[1:]+['-fsSL','--retry','3',url+file,'-o',str(path)],check=True)
  assert valid(),file
get('body_info.json')
info=json.loads((folder/'body_info.json').read_text())['files']
with concurrent.futures.ThreadPoolExecutor(10) as pool:
 list(pool.map(get,[f for f in info if not f.startswith('thumb')]))
from zipfile import ZipFile
packs=pathlib.Path('build/packs')
packs.mkdir(exist_ok=True)
def download(source,file,sha):
 if not file.exists():
  subprocess.run(['curl']+sys.argv[1:]+['-fsSL','--retry','3',source,'-o',str(file)],check=True)
 assert hashlib.sha256(file.read_bytes()).hexdigest()==sha,file
download('https://raw.githubusercontent.com/smitnk/Img-2-3d/2a10773e08ce9de706c8c19f3bd542da60f8188e/tools/bodypack/build_assets.py',packs/'build_assets.py','07a0a2b4ff58ca832c3a3a92213dd32c21660a1a67994e180d8074d6a0dfb01e')
for n,h in [('shirts01','a5a723b0e84a109bb190fcfeac7f1de4138d875da3e30fe5b3340eac9f38bcd3'),('pants01','e4e0ec60db34f279be291a83cfd7b342a7c5cf09bb7676682a5f39f4f6ac4ad9'),('hair01','49445d69848a313ec41a9970f6a0fe4bcf925c9f1c6ef40a76f119c2e07940c9')]:
 download(f'https://files.makehumancommunity.org/asset_packs/{n}/{n}_cc0.zip',packs/(n+'.zip'),h)
 ZipFile(packs/(n+'.zip')).extractall(packs/'extra')
