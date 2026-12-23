"""Convert selected WildMesh Animated Animals 1.0 FBXs for the local preview."""
import zipfile
import io
from pathlib import Path
import sys
import bpy
from wildmesh import LOCAL, MODELS, inspect_glb

actions = {'Walk':'walk', 'Stand_Breathing_01':'idle', 'Stand_Eating_01':'eat',
           'Lying_Breathing_01':'rest', 'Trans_Stand_to_Lying':'lieDown',
           'Trans_Lying_to_Stand':'getUp', 'Run':'run'}


def convert(name, species):
    folder = LOCAL / 'inbox' / name
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if species=='white-tailed-deer-doe':
        bpy.ops.import_scene.fbx(filepath=str(LOCAL/'inbox/Doe/Doe Animated.fbx'))
        doe = next(o for o in bpy.context.scene.objects if o.type=='MESH')
        source = doe.parent
        world = doe.matrix_world.copy()
        doe.parent = None
        doe.matrix_world = world
        bpy.data.objects.remove(source,do_unlink=True)
    bpy.ops.import_scene.fbx(filepath=str(folder / (name+' Animated.fbx')))
    rig = next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    if species=='white-tailed-deer-doe':
        for o in list(bpy.context.scene.objects):
            if o.type=="MESH" and o!=doe: bpy.data.objects.remove(o,do_unlink=True)
        doe.parent = rig
        doe.matrix_parent_inverse = rig.matrix_world.inverted()
        doe.matrix_basis = world
        for mod in doe.modifiers:
            if mod.type=='ARMATURE': mod.object=rig
    rig.animation_data_clear()
    for action in list(bpy.data.actions):
        parts = action.name.split('|')
        if parts[0]!='RigRoot' or parts[1] not in actions:
            bpy.data.actions.remove(action)
        else:
            action.name = actions[parts[1]]
            action.use_fake_user = True
    rig.animation_data_create().action = bpy.data.actions['idle']
    for action in bpy.data.actions:
        track = rig.animation_data.nla_tracks.new()
        track.name = action.name
        track.strips.new(action.name, 1, action)
        track.mute = True
    bpy.context.scene.frame_set(1)
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH': continue
        for index,mat in enumerate(obj.data.materials):
            verts = set(v for face in obj.data.polygons if face.material_index==index for v in face.vertices)
            if not verts: continue
            ys = [(obj.matrix_world@obj.data.vertices[v].co).y for v in verts]
            tree = mat.node_tree
            bs = next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
            base = bs.inputs['Base Color']
            tex = base.links[0].from_node
            print('MAT',name,mat.name,round(min(ys),2),round(max(ys),2),tex.name,tex.image.name,flush=True)
            if species=='black-bear' and tex.image.size[0]>512:
                part = 'Head' if max(ys)<0 else 'Body'
                tex.image = bpy.data.images.load(str(folder/('Black Bear '+part+'.png')))
            if tex.image.size[0]>1024:
                tex.image.scale(1024,1024)
                tex.image.pack()
            for socket in ('Alpha','Roughness','Metallic','Normal'):
                for link in list(bs.inputs[socket].links): tree.links.remove(link)
            bs.inputs['Alpha'].default_value=1
            bs.inputs['Roughness'].default_value=.85
            bs.inputs['Metallic'].default_value=0
            mat.use_backface_culling=False
    out = LOCAL / (species+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_animation_mode='ACTIONS',
                              export_image_format='JPEG', export_jpeg_quality=88, export_frame_range=False, export_anim_single_armature=True)
    clips = inspect_glb(out)
    print('EXPORT',species,clips,flush=True)
    assert set(clips)==set(actions.values())
    MODELS.mkdir(exist_ok=True)
    out.replace(MODELS/out.name)


def import_pack(archive):
    pairs = [('Moose','moose'), ('Bear','walking-brown-bear'), ('Bear','black-bear'),
             ('Deer','white-tailed-deer-buck'), ('Deer','white-tailed-deer-doe'), ('Elk','red-deer-stag')]
    with zipfile.ZipFile(archive) as outer:
        for name in ('Bear','Deer','Doe','Moose','Elk'):
            inner = next(n for n in outer.namelist() if n.startswith(name+' 1.0/') and n.endswith('.zip'))
            folder = LOCAL/'inbox'/name
            folder.mkdir(exist_ok=True,parents=True)
            with zipfile.ZipFile(io.BytesIO(outer.read(inner))) as files:
                for file in (name+' Animated.fbx', *(['Black Bear Body.png','Black Bear Head.png'] if name=='Bear' else [])):
                    (folder/file).write_bytes(files.read(file))
    for pair in pairs:
        convert(*pair)


if __name__=='__main__':
    if len(sys.argv)==2 and sys.argv[1].lower().endswith('.zip'):
        import_pack(Path(sys.argv[1]))
    else:
        for pair in sys.argv[1:]:
            convert(*pair.split(':'))
