from pathlib import Path
import base64,json,mimetypes,shutil
dest=Path('dist/server');dest.mkdir(parents=True,exist_ok=True)
assets={'/'+str(p.relative_to('web')):[mimetypes.guess_type(p)[0] or 'application/octet-stream',base64.b64encode(p.read_bytes()).decode()] for p in Path('web').rglob('*') if p.is_file()}
(dest/'index.js').write_text('const assets='+json.dumps(assets)+';\n'+Path('worker/main.js').read_text())
Path('dist/.openai').mkdir(exist_ok=True);shutil.copy('.openai/hosting.json','dist/.openai/')
