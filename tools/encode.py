from pathlib import Path
import gzip,base64
for ext in ('blend','fbx'):
 raw=Path('/tmp/template.'+ext).read_bytes().replace(b'/home/agent',b'/'+b'\0'*10)
 Path('tools/'+ext+'.txt').write_bytes(base64.encodebytes(gzip.compress(raw)))
