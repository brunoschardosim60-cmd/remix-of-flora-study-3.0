# Do campo à malha final: simplifica, separa por estrutura, faz valvas e cordas e grava o GLB com Draco
import sys,bpy,pickle,time,json,struct,os; sys.path.insert(0,'.'); from grid import *
from foto import obj
import ctypes
T0=time.time(); say=lambda *a: print('%5.0fs'%(time.time()-T0),*a,flush=True)
Q=np.load('campo.npz'); G=np.load('paps.npz'); K=pickle.load(open('pecas.pkl','rb')); H=float(Q['H']); S=Q['solid']; un=lambda v: np.asarray(v,float)/np.linalg.norm(v)
TRI=int(sys.argv[-1]) if sys.argv[-1].isdigit() else 300000
src=open('campo.py').read(); ns={}; code=src.split("def resample")[0].split("def smin")[1]; exec("import numpy as np\ndef smin"+code,ns); blur=ns['blur']; smin=ns['smin']
rng=np.random.default_rng(3)
def deci(v,f,n):
    if len(f)<=n: return v,f
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    o=obj('d',v,f,(1,1,1)); md=o.modifiers.new('d','DECIMATE'); md.ratio=n/len(f); md.use_collapse_triangulate=True; me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
    vv=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',vv); ff=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',ff); return vv.reshape(-1,3).astype(float),ff.reshape(-1,3).astype(np.int64)
def grad(F,p,h=H,e=None): e=e or h*.8; return np.stack([sample(F,h,p+np.eye(3)[i]*e)-sample(F,h,p-np.eye(3)[i]*e) for i in range(3)],-1)
def nrm(a): return a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
def orient(v,f,F,h):  # triângulos com a frente para fora (campo crescente)
    c=v[f].mean(1); n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); s=(n*grad(F,c,h)).sum(1); return f if np.median(np.sign(s))>0 else f[:,::-1]
def clip(M,phi):
    """divide a malha onde phi=0; devolve (phi<0, phi>0). M=(v,n,f)"""
    v,n,f=M
    if not len(f): return M,M
    d=phi(v); d=np.where(np.abs(d)<1e-6,1e-6,d); neg=d<0; k=neg[f].sum(1); A=[f[k==3]]; B=[f[k==0]]; mix=(k==1)|(k==2); m=f[mix]
    if len(m):
        E=np.sort(np.concatenate([m[:,[0,1]],m[:,[1,2]],m[:,[2,0]]]),1); E=E[neg[E[:,0]]!=neg[E[:,1]]]; E=np.unique(E,axis=0); key=E[:,0]*len(v)+E[:,1]; t=d[E[:,0]]/(d[E[:,0]]-d[E[:,1]]); nv=v[E[:,0]]+(v[E[:,1]]-v[E[:,0]])*t[:,None]; nn=nrm(n[E[:,0]]+(n[E[:,1]]-n[E[:,0]])*t[:,None]); base=len(v)
        ix=lambda a,b: base+np.searchsorted(key,np.minimum(a,b)*len(v)+np.maximum(a,b))
        one=neg[m].sum(1)==1; lone=np.where(one[:,None],neg[m],~neg[m]).argmax(1); r=np.arange(len(m)); a,b,c=m[r,lone],m[r,(lone+1)%3],m[r,(lone+2)%3]; ab,ac=ix(a,b),ix(a,c)
        tip=np.stack([a,ab,ac],1); q1=np.stack([ab,b,c],1); q2=np.stack([ab,c,ac],1)
        A+= [tip[one],q1[~one],q2[~one]]; B+=[tip[~one],q1[one],q2[one]]; v=np.vstack([v,nv]); n=np.vstack([n,nn])
    def pack(L):
        f=np.concatenate(L); u,i=np.unique(f,return_inverse=True); return v[u],n[u],i.reshape(-1,3)
    return pack(A),pack(B)
def join(L):
    L=[m for m in L if len(m[2])]; o=0; v=[];n=[];f=[]
    for a,b,c in L: v.append(a);n.append(b);f.append(c+o);o+=len(a)
    return (np.vstack(v),np.vstack(n),np.vstack(f)) if L else (np.zeros((0,3)),np.zeros((0,3)),np.zeros((0,3),int))
SS=blur(S,.55/H)
v,f=mesh(S,H); f=orient(v,f,S,H); say('bruto',len(f))
# tira migalhas soltas
par=None
import collections
def comps(v,f):
    lab=np.arange(len(v))
    while True:
        m=lab[f].min(1); new=lab.copy(); np.minimum.at(new,f.ravel(),np.repeat(m,3)); new=new[new]
        if (new==lab).all(): return lab
        lab=new
lab=comps(v,f); cnt=np.bincount(lab[f[:,0]],minlength=len(v)); f=f[cnt[lab[f[:,0]]]>4000]; u,i=np.unique(f,return_inverse=True); v,f=v[u],i.reshape(-1,3); say('sem migalhas',len(f))
v,f=deci(v,f,TRI); f=orient(v,f,S,H); n=nrm(grad(SS,v)); 
gn=np.zeros_like(v); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(gn,f[:,i],fn) for i in range(3)]; gn=nrm(gn); bad=(gn*n).sum(1)<.55; n[bad]=gn[bad]; say('simplificada',len(f),'normais trocadas',bad.mean().round(3))
N=dims(H); gx,gy,gz=[LO[i]+np.arange(N[i])*H for i in range(3)]; gx,gy,gz=gx[:,None,None],gy[None,:,None],gz[None,None,:]
def plane(p,d): return (gx-p[0])*d[0]+(gy-p[1])*d[1]+(gz-p[2])*d[2]
VAL=K['VAL']; lab_,rab_,lvb_,rvb_=[blur(Q[k],2.2/H) for k in('lab','rab','lvb','rvb')]; cav=np.minimum(Q['lv'],Q['rv'])
def tube(F,c,i,w,r=1e9): d=un(c[i+1]-c[i]); near=np.sqrt((gx-c[i][0])**2+(gy-c[i][1])**2+(gz-c[i][2])**2); return np.where(near<r,np.maximum(F-w,-plane(c[i],d)),9.)
def mx(*a): return np.maximum.reduce([np.broadcast_to(x,tuple(N)).astype(np.float32) for x in a])
sp=[]
ao,pu=VAL['aort'],VAL['pulm']
sp.append(('VH_F_aorta',mx(Q['ao']-3.3,-plane(ao['C'],ao['A']))))
sp.append(('VH_F_pulmonary_trunk',mx(Q['pu']-3.,-plane(pu['C'],pu['A']))))
sp.append(('VH_F_superior_vena_cava',mx(Q['sv']-3.,-plane(Q['SV'][26],un(Q['SV'][27]-Q['SV'][26])))))
sp.append(('VH_F_inferior_vena_cava',mx(Q['iv']-3.,-plane(Q['IV'][24],un(Q['IV'][25]-Q['IV'][24])))))
pv=np.full(tuple(N),9.,np.float32)
for k in('lspv','lipv','rspv','ripv'):
    c=Q['PV_'+k]; i=len(c)//3; pv=np.minimum(pv,tube(Q['pv'],c,i,2.9,34))
sp.append(('VH_F_pulmonary_veins',pv))
o0=Q['csc'][2]; sp.append(('VH_F_coronary_sinus',mx(Q['cs']-2.6,11-np.sqrt((gx-o0[0])**2+(gy-o0[1])**2+(gz-o0[2])**2))))
for k in('antlat','posmed','ant','pos','med'): sp.append(('VH_F_papillary_muscle_of_heart_'+k,mx(G[k]-1.7,cav+.9)))
sp.append(('VH_F_moderator_band',mx(Q['mod']-1.5,Q['rv']+.9)))
avs=np.minimum(lab_,rab_)-np.minimum(lvb_,rvb_)
sp.append(('ATRIA',avs)); sp.append(('VH_F_interventricular_septum',lvb_+rvb_-15.5)); sp.append(('VH_F_left_ventricle',lvb_-rvb_))
pool=(v,n,f); parts={}; done=[]
def region(name,phi,pool,done):
    P=lambda p: sample(phi,H,p); a,b=clip(pool,P); sv,sf=mesh(phi[::2,::2,::2],H*2); 
    if len(sf):
        sv,sf=deci(sv,sf,max(3000,len(sf)//6)); sf=orient(sv,sf,phi,H); m=(sv,nrm(grad(phi,sv)),sf); m=clip(m,lambda p: sample(S,H,p)+.02)[0]
        for q in done: m=clip(m,lambda p: sample(q,H,p))[1]
        a=join([a,m]); b=join([b,(m[0],-m[1],m[2][:,::-1])])
    return a,b
for name,phi in sp:
    a,pool=region(name,phi,pool,done); done=done+[phi]
    if name=='ATRIA':
        la,ra=region('la',lab_-rab_,a,done[:-1]+[-phi]); parts['VH_F_left_cardiac_atrium']=la; parts['VH_F_right_cardiac_atrium']=ra
    else: parts[name]=a
parts['VH_F_right_ventricle']=pool
say({k:len(p[2]) for k,p in parts.items()})
# gordura do sulco
fv,ff=mesh(Q['fat'],H); ff=orient(fv,ff,Q['fat'],H); l=comps(fv,ff); c=np.bincount(l[ff[:,0]],minlength=len(fv)); ff=ff[c[l[ff[:,0]]]>1500]; u,i=np.unique(ff,return_inverse=True); fv,ff=deci(fv[u],i.reshape(-1,3),26000); ff=orient(fv,ff,Q['fat'],H); parts['FLORA_fat']=(fv,nrm(grad(blur(Q['fat'],.8/H),fv)),ff); say('gordura',len(ff))
# --- oclusão e pesos de cor
h1=1.; rv_,rf_=mesh(S[::2,::2,::2],H*2); DD=dense(rv_,rf_,h1,16.) if 1 else None
if sample(DD,h1,np.array([[55.,435.,-60.]]))[0]<0: DD=-DD
blood=np.minimum.reduce([Q[k] for k in('lv','rv','la','ra','ao','pu','sv','iv','cs')])
def shade(v,n,name):
    oc=np.zeros(len(v))
    for d,w in((1.4,.34),(3.2,.33),(6.5,.3),(11.,.18)): oc+=w*np.clip((d-sample(DD,h1,v+n*d))/d,0,1)
    b=sample(blood,H,v); inn=np.clip(1-(b-.2)/.9,0,1); o=sample(Q['out'],H,v); epi=np.clip(1+o/1.2,0,1)*(1-inn)
    fib=np.zeros(len(v))
    for k in('mitral','tric'):
        q=v-VAL[k]['C']; al=q@VAL[k]['A']; r=np.sqrt(np.maximum(0,(q*q).sum(1)-al*al)); fib=np.maximum(fib,np.exp(-(al/2.3)**2)*np.clip(1-abs(r-VAL[k]['R']-1)/6,0,1))
    q=v-Q['FO']; al=q@Q['fn']; r=np.sqrt(np.maximum(0,(q*q).sum(1)-al*al)); fib=np.maximum(fib,.8*np.exp(-(r/7)**4)*(abs(al)<7))
    fib=fib*inn; A=np.stack([oc,inn,fib,1-epi],1); joint=(sample(S,H,v)<-.2)&(name!='FLORA_fat'); A[joint]=[0,0,1,1]
    return np.clip(A*255,0,255).round().astype(np.uint8)
OUT={k:dict(v=p[0],n=p[1],f=p[2],s=shade(p[0],p[1],k)) for k,p in parts.items() if len(p[2])}
exec(open('valvas.py',encoding='utf8').read())
# --- grava
import pathlib; dll=ctypes.cdll.LoadLibrary('C:/Program Files/Blender Foundation/Blender 5.2/5.2/scripts/addons_core/io_scene_gltf2/bf_intern_draco_bridge.dll')
P,U32,SZ,CP,BO=ctypes.c_void_p,ctypes.c_uint32,ctypes.c_size_t,ctypes.c_char_p,ctypes.c_bool
for fnm,res,arg in(('encoderCreate',P,[U32]),('encoderRelease',None,[P]),('encoderSetCompressionLevel',None,[P,U32]),('encoderSetQuantizationBits',None,[P]+[U32]*5),('encoderSetIndices',None,[P,SZ,U32,P]),('encoderSetAttribute',U32,[P,CP,SZ,CP,P,BO]),('encoderEncode',BO,[P,ctypes.c_uint8]),('encoderGetEncodedVertexCount',U32,[P]),('encoderGetEncodedIndexCount',U32,[P]),('encoderGetByteLength',ctypes.c_uint64,[P]),('encoderCopy',None,[P,P])): g=getattr(dll,fnm); g.restype=res; g.argtypes=arg
def draco(d,normal_bits=9):
    e=dll.encoderCreate(len(d['v'])); ids={}; keepb=[]; att=[('POSITION',5126,'VEC3',(d['v']/1000).astype('<f4'),False),('NORMAL',5126,'VEC3',d['n'].astype('<f4'),False),('_SHADE',5121,'VEC4',d['s'],True)]
    if 'o' in d: att+=[('_OPEN',5126,'VEC3',(d['o']/1000).astype('<f4'),False),('_TURN',5126,'VEC3',d['t'].astype('<f4'),False)]
    for nme,ct,ty,a,no in att: b=a.tobytes(); keepb.append(b); ids[nme]=dll.encoderSetAttribute(e,nme.encode(),ct,ty.encode(),b,no)
    b=d['f'].astype('<u4').tobytes(); dll.encoderSetIndices(e,5125,d['f'].size,b); dll.encoderSetCompressionLevel(e,7); dll.encoderSetQuantizationBits(e,13,normal_bits,10,8,11); assert dll.encoderEncode(e,0)
    L=dll.encoderGetByteLength(e); o=bytes(L); dll.encoderCopy(e,o); nv,ni=dll.encoderGetEncodedVertexCount(e),dll.encoderGetEncodedIndexCount(e); dll.encoderRelease(e); return o,ids,nv,ni,[(x[0],x[1],x[2],x[4]) for x in att]
J=dict(asset=dict(version='2.0',generator='Flora Medicina: cavidades do NIH 3D / HRA, detalhes por campo de distância'),extensionsUsed=['KHR_draco_mesh_compression'],extensionsRequired=['KHR_draco_mesh_compression'],scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],buffers=[]); B=b''
tot=0
for k,d in OUT.items():
    o,ids,nv,ni,att=draco(d); tot+=ni//3; J['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=len(o))); B+=o+b'\0'*(-len(o)%4); A={}
    for nme,ct,ty,no in att:
        a=dict(componentType=ct,count=nv,type=ty); 
        if no: a['normalized']=True
        if nme=='POSITION': a['min']=(d['v'].min(0)/1000).tolist(); a['max']=(d['v'].max(0)/1000).tolist()
        A[nme]=len(J['accessors']); J['accessors'].append(a)
    J['accessors'].append(dict(componentType=5125,count=ni,type='SCALAR')); J['meshes'].append(dict(primitives=[dict(attributes=A,indices=len(J['accessors'])-1,extensions=dict(KHR_draco_mesh_compression=dict(bufferView=len(J['bufferViews'])-1,attributes=ids)))])); J['nodes'].append(dict(name=k,mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
J['buffers']=[dict(byteLength=len(B))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
dst=os.environ.get('GLB','coracao.glb'); open(dst,'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(j)+8+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+B)
np.savez('out.npz',**{k+'|'+a:x for k,d in OUT.items() for a,x in d.items()}); say('glb',os.path.getsize(dst),'triângulos',tot,{k:len(d['f']) for k,d in OUT.items()})
json.dump({k:[round(float(y),2) for y in x] for k,x in ANCH.items()},open('ancoras.json','w')); print(open('ancoras.json').read())
