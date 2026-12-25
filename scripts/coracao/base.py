# Lê o modelo NIH em numpy e gera grades de distância (mm) com openvdb
import json, struct, numpy as np, openvdb as vdb, sys, os
ROOT='C:/Users/Bruno/Documents/Playground/flora-equipe/orgaos/public/medicine/models/nih-hra-heart-interior-v1.glb'
def load(path=ROOT):
    b=open(path,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl]); off=20+jl+8; d=b[off:]
    T={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32}; N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); n=N[a['type']]
        t=T[a['componentType']]; st=v.get('byteStride')
        if st and st!=n*np.dtype(t).itemsize:
            raw=np.frombuffer(d,np.uint8,count=st*a['count'],offset=o).reshape(-1,st)[:,:n*np.dtype(t).itemsize].copy()
            return raw.view(t).reshape(-1,n)
        return np.frombuffer(d,t,count=n*a['count'],offset=o).reshape(-1,n)
    out={}
    for n in j['nodes']:
        if n.get('mesh') is None: continue
        p=j['meshes'][n['mesh']]['primitives'][0]
        v=acc(p['attributes']['POSITION']).astype(np.float64)*1000; f=acc(p['indices']).reshape(-1,3).astype(np.int64)
        u,inv=np.unique(np.round(v,4),axis=0,return_inverse=True); f=inv.reshape(-1)[f]
        f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,2]!=f[:,0])]
        out[n['name'].replace('VH_F_','')]=(u,f)
    return out
if __name__=='__main__':
    for k,(v,f) in load().items():
        e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1); _,c=np.unique(e,axis=0,return_counts=True)
        a=v[f[:,0]];b=v[f[:,1]];cc=v[f[:,2]]; vol=np.einsum('ij,ij->i',a,np.cross(b,cc)).sum()/6000
        # componentes
        par=np.arange(len(v))
        def find(x):
            while par[x]!=x: par[x]=par[par[x]]; x=par[x]
            return x
        for x,y,z in f:
            r=find(x); par[find(y)]=r; par[find(z)]=find(r)
        roots=[find(i) for i in range(len(v))]; u,cn=np.unique(roots,return_counts=True)
        print('%-36s v%6d f%6d abertas %4d >2 %4d vol %.1f ml comps %s'%(k,len(v),len(f),(c==1).sum(),(c>2).sum(),vol,sorted(cn)[::-1][:6]), v.min(0).round(),v.max(0).round())
