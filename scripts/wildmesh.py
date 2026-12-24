"""Offline model preparation and localhost preview for the staged zoo."""
import argparse
import json
import re
import struct
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'docs'
LOCAL = ROOT / '.wildmesh'
MODELS = LOCAL / 'models'
IDS = {p.stem for p in (SITE / 'atlas').glob('*.glb')}


# Embedded species use a separate rig outside the halls and safari.
IDS.update({'white-tailed-deer-doe','giraffe','african-elephant','plains-zebra','white-rhinoceros',
            'african-lion','sumatran-tiger','baby-orangutan','two-toed-sloth',
            'toucan','polar-bear','emperor-penguin'})
ALIASES = {'puma': 'mountain-lion', 'reddeermale': 'red-deer-stag',
           'chamoismale': 'chamois', 'brownbear': 'walking-brown-bear'}


def scan(folder):
    # Suggest only. A filename is insufficient to verify species or license.
    names = {name.replace('-', ''): name for name in IDS}
    names.update(ALIASES)
    for path in sorted(folder.rglob('*')):
        if path.suffix.lower() not in ('.fbx', '.blend', '.glb') or not path.is_file():
            continue
        key = re.sub('[^a-z0-9]', '', path.stem.lower())
        key = re.sub('^(wildmesh3d|wildmesh|wm)', '', key)
        print(path, '→', names.get(key, '需人工确认'))


def inspect_glb(path):
    with path.open('rb') as f:
        magic, version, size, length, kind = struct.unpack('<4sIII4s', f.read(20))
        if (magic, version, size, kind) != (b'glTF', 2, path.stat().st_size, b'JSON'):
            raise ValueError('需要 GLB 2.0')
        data = json.loads(f.read(length))
    for item in data.get('images', []) + data.get('buffers', []):
        if 'uri' in item and not item['uri'].startswith('data:'):
            raise ValueError('请先嵌入外部贴图和缓冲区')
    clips = [a.get('name', 'animation_'+str(i)) for i, a in enumerate(data.get('animations', []))]
    if not data.get('meshes') or not clips:
        raise ValueError('缺少网格或动画，保留原动物')
    return clips


def install(species, source):
    if species not in IDS:
        raise ValueError('未知物种 ID')
    MODELS.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=LOCAL) as folder:
        output = Path(folder) / (species+'.glb')
        ext = source.suffix.lower()
        if ext == '.glb':
            output.write_bytes(source.read_bytes())
        elif ext in ('.blend', '.fbx'):
            import bpy
            bpy.ops.wm.read_factory_settings(use_empty=True)
            if ext == '.blend':
                bpy.ops.wm.open_mainfile(filepath=str(source.resolve()), use_scripts=False)
            else:
                bpy.ops.import_scene.fbx(filepath=str(source.resolve()), use_image_search=True)
            bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB',
                                      export_animations=True, export_animation_mode='ACTIONS')
        else:
            raise ValueError('支持 GLB / FBX / BLEND')
        print(species, inspect_glb(output), flush=True)
        output.replace(MODELS / output.name)


def preview():
    config = LOCAL / 'animals.json'
    settings = json.loads(config.read_text()) if config.exists() else {}
    active = {}
    for path in MODELS.glob('*.glb'):
        if path.stem in IDS and not path.is_symlink():
            try:
                clips = inspect_glb(path)
            except (ValueError, OSError, struct.error) as exc:
                print(path.name, '保留原动物', exc)
                continue
            options = settings.get(path.stem, {})
            if options.get('enabled', True):
                active[path.stem] = options
                print(path.stem, clips, flush=True)
    html = (SITE / 'index.html').read_text()
    js = json.dumps(active).replace('<', r'<')
    html = html.replace('<script src="wildmesh.js">', '<script>window.minestLocalModels='+js+';</script><script src="wildmesh.js">')
    return html.encode(), active


def enable_imports(html):
    def patch(old, new):
        nonlocal html
        if html.count(old) != 1:
            raise ValueError('页面结构已变化 '+old)
        html = html.replace(old, new)
    patch('</head>', '<script src="wildmesh.js"></script><script src="anima-zoo.js"></script></head>')
    patch('<summary>Mint 模型与授权</summary><div>',
          '<summary>动物模型与授权</summary><div>'
          '<p><a style="color:#eedcaa" href="https://github.com/maxliebscher/animaJS" target="_blank" rel="noopener">animaJS</a> · 37 种动物的模型与动作 · MIT · <a style="color:#eedcaa" href="anima/THIRD_PARTY.md" target="_blank" rel="noopener">第三方声明</a></p>')
    patch('<strong>游览操作</strong>', """<div id="wmPanel" hidden style="padding:12px 0 16px;margin-bottom:14px;border-bottom:1px solid #ffffff38">
<strong>WildMesh 动物模型</strong>
<p id="wmStatus" role="status"></p>
<p>选择转换好的 GLB 文件，可一次导入 6 个。模型仅保存在此浏览器，导入后自动刷新。</p>
<input id="wmInput" type="file" multiple accept=".glb" aria-label="选择本地动物模型" style="width:100%;margin-bottom:8px">
<button id="wmReset" hidden>恢复原版</button>
<a href="https://github.com/peckzou/minest-3d/blob/main/scripts/WildMesh.md" target="_blank" rel="noopener" style="color:inherit">转换说明 ↗</a>
</div><strong>游览操作</strong>""")
    patch('fetchAtlasModel(p.id).then(slot.parse,slot.fail)',
          'WildMesh.load(p.id).then(scene=>scene?{scene}:fetchAtlasModel(p.id)).then(slot.parse,slot.fail)')
    patch('loader.parse(modelBytes(data).buffer,\'\',g=>{',
          "(data.scene ? cb=>cb(data) : (cb,fail)=>loader.parse(modelBytes(data).buffer,'',cb,fail))(g=>{")
    for vector in ('vec()', 'V()'):
        expr='new T.Box3().setFromObject(model),size=box.getSize('+vector+'),center=box.getCenter'
        patch(expr, 'model.wildBox||'+expr)
    patch('    prepareWildModel(T,model,p);','    if(!model.wildClips)prepareWildModel(T,model,p);')
    patch('if(n.isMesh&&!n.userData.rigid)motions.push','if(!model.wildClips&&n.isMesh&&!n.userData.rigid)motions.push')
    patch('const feet=wildRig(T,root,p,size,s);','const feet=WildMesh.animator(model,p)||wildRig(T,root,p,size,s);')
    for expr in ('g.scene','template','skin.model'):
        patch(expr+'.clone(true)', 'WildMesh.clone('+expr+')')
    patch('const model=WildMesh.clone(template);',
          'const model=WildMesh.clone(i%3 && g.scene.wildDoe || template);')
    patch('const model=WildMesh.clone(skin.model);',
          'const model=WildMesh.clone(p.variant && skin.model.wildDoe || skin.model);')
    patch('h.residents.push({id,a:source,label,seed,family,',
          'h.residents.push({id,variant:k%3,a:source,label,seed,family,')
    patch('function releaseGallery(group){',
          'function releaseGallery(group){if(group.wildDoe)releaseGallery(group.wildDoe);')
    patch(' function release(root){root.traverse(',
          ' function release(root){if(root.children[0]?.wildDoe)release(root.children[0].wildDoe);root.traverse(')
    patch('function galleryFigure(a){', '''async function galleryFigure(a){
 const replacement=await WildMesh.load(a.id||stationAssets[a.station]);
 if(replacement)return replacement;''')
    patch('if(p.a.id)prepareWildModel','if(p.a.id&&!model.wildClips)prepareWildModel')
    patch('if(p.a.id||stationAssets[p.a.station])model.traverse',
          'if(!model.wildClips&&(p.a.id||stationAssets[p.a.station]))model.traverse')
    feet = re.search(r'const feet=p.wild\?rigSafari[^;]+;', html).group()
    patch(feet, 'const feet=WildMesh.animator(model,p)||('+feet[11:-1]+');')
    return html


def serve(port, launch=False):
    page, active = preview()
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args):
            super().__init__(*args, directory=str(SITE))

        def send_head(self):
            import io
            path = urlsplit(self.path).path
            if path in ('/', '/index.html', '/Minest-Zoo.html'):
                data, mime = page, 'text/html;charset=utf-8'
            elif path.startswith('/_wildmesh/'):
                species = Path(path).stem
                if species not in active or path != '/_wildmesh/'+species+'.glb':
                    return self.send_error(404)
                data, mime = (MODELS / (species+'.glb')).read_bytes(), 'model/gltf-binary'
            else:
                return super().send_head()
            self.send_response(200)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            return io.BytesIO(data)
    with ThreadingHTTPServer(('127.0.0.1', port), Handler) as server:
        print(f'http://127.0.0.1:{server.server_port}/  {len(active)} 个本地替换', flush=True)
        if launch:
            import webbrowser
            webbrowser.open(f'http://127.0.0.1:{server.server_port}/#visit=white-tailed-deer-buck')
        server.serve_forever()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--install', nargs=2, metavar=('ID', 'FILE'))
    parser.add_argument('--scan', type=Path)
    parser.add_argument('--list', action='store_true')
    parser.add_argument('--open', action='store_true')
    parser.add_argument('--port', type=int, default=18765)
    args = parser.parse_args()
    if args.install:
        install(args.install[0], Path(args.install[1]))
    elif args.scan:
        scan(args.scan)
    elif args.list:
        print(*sorted(IDS), sep='\n')
    else:
        serve(0 if args.open else args.port, args.open)
