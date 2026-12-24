"""从 animaJS 源码抽取动物园需要的物种和运动代码，生成 docs/anima/。

用法 python3 scripts/anima-pack.py /path/to/animaJS
需要该检出中的 src/、LICENSE、THIRD_PARTY.md 和对应的 assets/*.glb。
只读取文件，不运行 animaJS 的任何脚本。
"""
import json
import re
import struct
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'docs' / 'anima'
SHIM = Path(__file__).with_name('anima-three-r128.js')
# 园内 ID，animaJS 物种，资源包
PACKS = {
    'deer': 'red-deer-stag=red-deer fallow-deer roe-deer sika-deer',
    'highlands': 'moose=eurasian-elk reindeer chamois mouflon',
    'cattle': 'asian-water-buffalo=water-buffalo',
    'boars': 'wild-boar',
    'predators': 'gray-wolf=wolf walking-brown-bear=brown-bear eurasian-lynx=lynx european-wildcat=wildcat raccoon',
    'carnivores': 'red-fox',
    'mustelids': 'european-badger=badger pine-marten winter-stoat=stoat',
    'burrows': 'mountain-hare',
    'woodlandEdge': 'european-brown-hare=brown-hare european-hedgehog=hedgehog red-squirrel',
    'raptors': 'barn-owl tawny-owl eurasian-eagle-owl=eagle-owl peregrine-falcon=peregrine',
    'riverside': 'grey-heron white-stork common-kingfisher=kingfisher',
    'waterbirds': 'mallard-duck=mallard white-swan=mute-swan canada-goose',
    'farmland': 'barn-swallow ring-necked-pheasant=pheasant',
    'farmBirds': 'peacock=indian-peacock',
    'poultry': 'wild-turkey=turkey',
}
SPECIES = [(zoo, key or zoo, 'animals-' + pack) for pack, row in PACKS.items()
           for zoo, _, key in (item.partition('=') for item in row.split())]
ENTRY = {'wildlife-motion.js': ['makeWildlifePose'], 'batching.js': ['makeAnimalGroup'],
         'catalog.js': ['insectLibrary'], 'frame.js': ['makeSurface'],
         'life-profiles.js': ['wildlifeProfiles'],
         'wildlife-gaits.js': ['pivotRadius', 'strideLength']}
# animal-motion.js 按物种类别分派。其余类别的运动代码不打包。
MOTIONS = {'ungulates.js', 'carnivores.js', 'birds.js', 'animals.js', 'mustelids.js', 'woodland.js'}
# animaJS 的野生水鸟只有游水动作，园内它们在岸上活动。
# 沿用同库家鸭和家鹅的步行，两者骨架部件相同。
PATCHES = {
    'gamebirds.js': [
        ("new Set(['domestic-duck',", "new Set(['mallard','mute-swan','canada-goose','domestic-duck',"),
        ("  'runner-duck':{stride:1.04", "  mallard:{stride:.812,step:.281,lift:.029,bob:.009,glide:.21,flap:.731,windup:.154},\n"
         "  'mute-swan':{stride:.5,step:.332,lift:.075,bob:.012,glide:.28,flap:.798,windup:.211},\n"
         "  'canada-goose':{stride:.612,step:.332,lift:.057,bob:.012,glide:.28,flap:.798,windup:.211},\n"
         "  'runner-duck':{stride:1.04")],
}


def read_glb(path):
    data = path.read_bytes()
    if data[:4] != b'glTF':
        raise ValueError(f'{path} 不是 GLB')
    size = struct.unpack_from('<I', data, 12)[0]
    head = 20 + size
    length = struct.unpack_from('<I', data, head)[0]
    return json.loads(data[20:head]), data[head + 8:head + 8 + length]


def extract(key, near, far, target):
    """把同一物种的近景和远景网格写成一个双场景 GLB。"""
    out = {'asset': None, 'scene': 0, 'scenes': [], 'nodes': [], 'meshes': [],
           'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': []}
    blob = bytearray()
    for lod, (doc, binary) in enumerate((near, far)):
        out['asset'] = out['asset'] or doc['asset']
        if doc.get('extensionsRequired') or doc.get('images'):
            raise ValueError('暂不支持带扩展或贴图的资源包')
        maps = {'accessors': {}, 'materials': {}}

        def accessor(i):
            if i not in maps['accessors']:
                item = dict(doc['accessors'][i])
                view = dict(doc['bufferViews'][item['bufferView']])
                blob.extend(b'\0' * (-len(blob) % 4))
                start = view.get('byteOffset', 0)
                data = binary[start:start + view['byteLength']]
                view.update(buffer=0, byteOffset=len(blob))
                blob.extend(data)
                item['bufferView'] = len(out['bufferViews'])
                out['bufferViews'].append(view)
                maps['accessors'][i] = len(out['accessors'])
                out['accessors'].append(item)
            return maps['accessors'][i]

        def material(i):
            if i not in maps['materials']:
                maps['materials'][i] = len(out['materials'])
                out['materials'].append(doc['materials'][i])
            return maps['materials'][i]

        scene = json.loads(json.dumps(next(
            s for s in doc['scenes'] if s['extras']['key'] == key)))
        nodes = []
        for n in scene['nodes']:
            node = dict(doc['nodes'][n])
            mesh = json.loads(json.dumps(doc['meshes'][node['mesh']]))
            for prim in mesh['primitives']:
                prim['attributes'] = {k: accessor(v) for k, v in prim['attributes'].items()}
                prim['indices'] = accessor(prim['indices'])
                prim['material'] = material(prim['material'])
            node['mesh'] = len(out['meshes'])
            out['meshes'].append(mesh)
            nodes.append(len(out['nodes']))
            out['nodes'].append(node)
        scene['nodes'] = nodes
        if scene['extras'].get('lod', 0) != lod:
            raise ValueError(f'{key} 的细节层级不符')
        out['scenes'].append(scene)
    blob.extend(b'\0' * (-len(blob) % 4))
    out['buffers'] = [{'byteLength': len(blob)}]
    text = json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode()
    text += b' ' * (-len(text) % 4)
    total = 28 + len(text) + len(blob)
    target.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, total, len(text), b'JSON') + text +
                       struct.pack('<I4s', len(blob), b'BIN\0') + blob)


IMPORT = re.compile(r"^import\s*\{([^}]*)\}\s*from\s*'([^']+)';?[ \t]*$", re.M)
EXPORT = re.compile(r'^export (async function|function|const|let|class) ([\w$]+)', re.M)


def bundle(src):
    """按依赖顺序把 ES 模块合成一个普通脚本。"""
    done, chunks = {}, []

    def visit(name, trail=()):
        if name in done:
            return
        if name in trail:
            raise ValueError('循环依赖 ' + ' → '.join((*trail, name)))
        text = (src / name).read_text()
        for old, new in PATCHES.get(name, []):
            if text.count(old) != 1:
                raise ValueError(f'{name} 的结构已变化 {old}')
            text = text.replace(old, new)
        names = [m[1] for m in EXPORT.findall(text)]

        def link(match):
            fields = ','.join(f.strip().replace(' as ', ':') for f in match[1].split(',') if f.strip())
            if match[2] == 'three':
                return f'const {{{fields}}}=three;'
            dep = match[2].removeprefix('./')
            if name == 'animal-motion.js' and dep not in MOTIONS:
                return f'const {{{fields}}}={{}};'
            visit(dep, (*trail, name))
            return f'const {{{fields}}}={ident(dep)};'

        text = EXPORT.sub(r'\1 \2', IMPORT.sub(link, text))
        left = re.search(r'^\s*(import|export)\b.*', text, re.M)
        if left:
            raise ValueError(f'{name} 有未处理的语句 {left.group()}')
        done[name] = names
        chunks.append(f'// animaJS/src/{name}\nconst {ident(name)}=(()=>{{\n{text}\n'
                      f'return {{{",".join(names)}}}\n}})();\n')

    def ident(name):
        return 'm_' + re.sub(r'\W', '_', name.removesuffix('.js'))

    for name in ENTRY:
        visit(name)
    picks = ',\n'.join(f'{", ".join(f"{n}:{ident(m)}.{n}" for n in names)}' for m, names in ENTRY.items())
    return ''.join(chunks), picks


def main(root):
    OUT.mkdir(exist_ok=True)
    packs = {}
    for zoo, key, pack in SPECIES:
        if pack not in packs:
            packs[pack] = [read_glb(root / 'assets' / (pack + end)) for end in ('.glb', '-far.glb')]
        extract(key, *packs[pack], OUT / (zoo + '.glb'))
        print(zoo, '←', key, f'{(OUT / (zoo + ".glb")).stat().st_size / 1e6:.2f} MB')
    code, picks = bundle(root / 'src')
    license_text = (root / 'LICENSE').read_text().strip()
    text = (f'/* animaJS https://github.com/maxliebscher/animaJS\n{license_text}\n'
            '由 scripts/anima-pack.py 生成，请勿手改。运动数据来源见 THIRD_PARTY.md。 */\n'
            f"window.AnimaMotion=(()=>{{'use strict';\n{SHIM.read_text()}\n{code}\nreturn {{\n{picks}\n}}\n}})();\n")
    (OUT / 'motion.js').write_text(text)
    (OUT / 'LICENSE.txt').write_text(license_text + '\n')
    (OUT / 'THIRD_PARTY.md').write_text((root / 'THIRD_PARTY.md').read_text())
    print('motion.js', f'{len(text.encode()) / 1e3:.0f} KB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]).expanduser().resolve())
