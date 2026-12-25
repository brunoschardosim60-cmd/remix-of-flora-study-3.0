# foto rápida em Blender da malha, com corte
import sys,bpy,mathutils; sys.path.insert(0,'.'); from grid import *; from ver import *
def setup(size=900):
    sc=bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=True
    try:
        p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='OPTIX'; p.get_devices(); [setattr(d,'use',True) for d in p.devices]; sc.cycles.device='GPU'
    except Exception as e: print('cpu',e)
    sc.render.resolution_x=size; sc.render.resolution_y=int(size*1.15); w=bpy.data.worlds.new('w'); sc.world=w; w.color=(.18,.2,.22); sc.view_settings.view_transform='Standard'
    return sc
def obj(name,v,f,col,rough=.45,smooth=True,sss=0):
    me=bpy.data.meshes.new(name); me.from_pydata([],[],[]); me.vertices.add(len(v)); me.vertices.foreach_set('co',np.asarray(v,np.float32).ravel()); me.loops.add(len(f)*3); me.loops.foreach_set('vertex_index',np.asarray(f,np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,len(f)*3,3,dtype=np.int32)); me.update(); me.validate()
    if smooth: me.shade_smooth()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); m=bpy.data.materials.new(name); m.use_nodes=True; m.node_tree.nodes.get('Principled BSDF') or m.node_tree.links.new(m.node_tree.nodes.new('ShaderNodeBsdfPrincipled').outputs[0],(m.node_tree.nodes.get('Material Output') or m.node_tree.nodes.new('ShaderNodeOutputMaterial')).inputs[0]); b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; me.materials.append(m); return o
def camera(sc,target,n,down,dist=420,lens=70):
    n=n/np.linalg.norm(n); up=-(down-n*down.dot(n)); up/=np.linalg.norm(up); r=np.cross(up,n); M=mathutils.Matrix(np.stack([r,up,n,target+n*dist],1).tolist()+[[0,0,0,1]]) if 0 else mathutils.Matrix([[r[i],up[i],n[i],(target+n*dist)[i]] for i in range(3)]+[[0,0,0,1]])
    c=bpy.data.cameras.new('c'); c.lens=lens; c.clip_end=2000; o=bpy.data.objects.new('c',c); o.matrix_world=M; sc.collection.objects.link(o); sc.camera=o
    for d,e,sz in((-r*140+up*160+n*330,2.6e6,120),(r*190+up*30+n*200,1.1e6,160)):
        l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=sz; lo=bpy.data.objects.new('l',l); lo.matrix_world=mathutils.Matrix.Translation((target+d).tolist())@mathutils.Vector((-d).tolist()).to_track_quat('-Z','Y').to_matrix().to_4x4(); sc.collection.objects.link(lo)
def shot(sc,path): sc.render.filepath=path; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    Q=np.load('campo.npz'); H=float(Q['H']); off=float(sys.argv[-1]) if len(sys.argv)>1 and sys.argv[-1].replace('-','').replace('.','').isdigit() else 5
    import os; N=dims(H); g=[LO[i]+np.arange(N[i])*H for i in range(3)]; P=(g[0][:,None,None]*nr[0]+g[1][None,:,None]*nr[1]+g[2][None,None,:]*nr[2])-(mid@nr)-off
    v,f=mesh(np.maximum(Q['solid'],P).astype(np.float32),H); print(len(f)); sc=setup(); obj('s',v,f[:,::-1],(.62,.17,.13)); camera(sc,mid+V0 if 0 else mid+np.array([-12,14,0]),nr,ax); shot(sc,os.path.abspath('foto.png'))
