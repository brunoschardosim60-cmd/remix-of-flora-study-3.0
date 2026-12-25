# foto do GLB final (out.npz) cortado no plano das quatro câmaras; pose 0 fechada 1 aberta (AV)
import sys,os; sys.path.insert(0,'.'); from foto import *
a=sys.argv[sys.argv.index('--')+1:]; off=float(a[0]); op=float(a[1]); so=float(a[2]); dst=a[3]; Z=np.load('out.npz'); K={}
for k in Z.files: n,x=k.split('|'); K.setdefault(n,{})[x]=Z[k]
COL={'aorta':(.62,.2,.17),'pulmonary_trunk':(.25,.34,.6),'superior_vena_cava':(.25,.34,.6),'inferior_vena_cava':(.25,.34,.6),'pulmonary_veins':(.62,.2,.17),'valve':(.85,.72,.55),'chordae':(.9,.82,.7),'fat':(.85,.6,.2),'septum':(.5,.13,.1),'right':(.42,.12,.13),'papil':(.55,.15,.12)}
sc=setup(1000)
for n,d in K.items():
    c=next((c for q,c in COL.items() if q in n),(.5,.13,.1)); v=d['v'].astype(float)
    if 'o' in d: v=v+d['o']*(so if('aortic' in n or 'pulmonary_valve' in n) else op)
    o=obj(n,v,d['f'],c); 
    b=o.modifiers.new('b','BOOLEAN') if 0 else None
    import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); p=mid+nr*off; r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=p.tolist(),plane_no=nr.tolist(),clear_outer=True); ed=[g for g in r['geom_cut'] if isinstance(g,bmesh.types.BMEdge)]
    if len(ed)>2:
        try: bmesh.ops.triangle_fill(bm,edges=ed,use_beauty=True,use_dissolve=False,normal=nr.tolist())
        except Exception as e: print(n,e)
    bm.to_mesh(o.data); bm.free()
camera(sc,mid+np.array([-14,16,0]),nr,ax,dist=430); shot(sc,os.path.abspath(dst))
