"""Stage the tested offline build as a static GitHub Pages site."""
import base64
from wildmesh import enable_imports
import hashlib
import json
from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[1]
source = root / 'outputs'
site = root / 'docs'
site.mkdir(exist_ok=True)

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Expected exactly one match for {old!r}')
    return text.replace(old, new, 1)

fetch_glb = """async function fetchAtlasModel(id) {
 const response = await fetch('atlas/' + encodeURIComponent(id) + '.glb');
 if (!response.ok) throw Error('HTTP ' + response.status + ' loading ' + id);
 return new Uint8Array(await response.arrayBuffer());
}
"""
decode = (root / 'work/decode.js').read_text()
walk_script = """   const script=document.createElement('script');script.src='atlas/'+p.id+'.js';"""
atlas_page = (root / 'work/atlas.tpl').read_text()
atlas_script = next(line for line in atlas_page.splitlines() if "script.src='atlas/" in line)
indoor = (root / 'work/indoor.js').read_text()
gallery_start = indoor.index(' return new Promise((resolve,reject)=>{')
gallery_end = indoor.index('\n}', gallery_start)
online_gallery = """ return fetchAtlasModel(a.id).then(bytes=>new Promise((resolve,reject)=>{
  new T.GLTFLoader().parse(bytes.buffer,'',g=>resolve(g.scene),reject);
 }))"""

zoo = (source / 'Minest-Zoo.html').read_text()
zoo = replace_once(zoo, decode, fetch_glb + decode.replace(
    'function modelBytes(encoded){', 'function modelBytes(encoded){\n if(encoded instanceof Uint8Array)return encoded;'))
zoo = replace_once(zoo, walk_script, '')
zoo = replace_once(zoo, 'pending--;script.remove();pump()', 'pending--;pump()')
zoo = replace_once(zoo, 'script.onerror=slot.fail;document.body.append(script)', 'fetchAtlasModel(p.id).then(slot.parse,slot.fail)')
zoo = replace_once(zoo, indoor[gallery_start:gallery_end], online_gallery)
(site / 'index.html').write_text(replace_once(replace_once(enable_imports(zoo), "function frame(now){if($('distribution').open||$('museum').open)", "function frame(now){if($('distribution').open||$('museum').open||$('fossilHall')?.open)"), '</body></html>', '<script src="prehistoric.js?v=2"></script>\n</body></html>'))
(site / 'Minest-Zoo.html').write_text(
    '<meta charset="utf-8"><script>location.replace("./"+location.search+location.hash)</script>'
    '<a href="./">打开 Minest 3D 动物园</a>')

atlas = (source / 'Animals.html').read_text()
atlas = replace_once(atlas, decode, fetch_glb)
atlas = replace_once(atlas, atlas_script,
    " fetchAtlasModel(item.id).then(bytes=>showModel(item,bytes)).catch(()=>{"
    "if(requested===item)$('[role=status]').textContent='无法加载模型'});")
atlas = replace_once(atlas,
    "window.readAnimal=(id,encoded)=>{\n const item=requested;if(item.id!==id)return;\n const bytes=modelBytes(encoded);",
    "function showModel(item,bytes){\n if(requested!==item)return;")
(site / 'Animals.html').write_text(atlas)

manifest = json.loads((source / 'models/manifest.json').read_text())
assets = [asset for asset in manifest['assets'] if asset.get('collection') == 'atlas']
(site / 'atlas').mkdir(exist_ok=True)
for asset in assets:
    name = Path(asset['file']).stem
    wrapper = (source / 'atlas' / f'{name}.js').read_bytes()
    _, recorded_name, _, encoded, _ = wrapper.split(b'"')
    assert recorded_name.decode() == name
    data = base64.b64decode(encoded, validate=True)
    assert hashlib.sha256(data).hexdigest() == asset['sha256'], name
    (site / 'atlas' / asset['file']).write_bytes(data)

(site / 'garden').mkdir(exist_ok=True)
for name in [*(f'{i}.js' for i in range(143)), 'ProcThreeTree-LICENSE.txt']:
    shutil.copy2(source / 'garden' / name, site / 'garden' / name)
(site / 'models').mkdir(exist_ok=True)
shutil.copy2(source / 'models/manifest.json', site / 'models/manifest.json')
for name in ['Minest-Continents.csv', 'Minest-Habitat-Plants.csv']:
    shutil.copy2(source / name, site / name)
(site / '.nojekyll').touch()
files = [path for path in site.rglob('*') if path.is_file()]
size = sum(path.stat().st_size for path in files)
assert size < 1_000_000_000 and max(path.stat().st_size for path in files) < 100 * 2**20
print(f'{len(files)} files, {size:,} bytes, {len(assets)} verified animal models')
