import numpy as np, openvdb as vdb
LO=np.array([-52.,374.,-122.]); HI=np.array([118.,535.,10.])
def dims(h): return np.ceil((HI-LO)/h).astype(int)+1
def dense(v,f,h=0.8,band=14.):
    tr=vdb.createLinearTransform(voxelSize=h); tr.postTranslate(tuple(float(x) for x in LO))
    g=vdb.FloatGrid.createLevelSetFromPolygons(v.astype(np.float32),triangles=f.astype(np.uint32),transform=tr,halfWidth=band/h)
    n=dims(h); a=np.empty(n,np.float32); g.copyToArray(a); return a
def redist(a,h,band=12.):
    """distância de verdade a partir de qualquer campo com zero na superfície"""
    v,f=mesh(a,h); return dense(v,f,h,band)
def mesh(a,h,iso=0.,adapt=0.):
    g=vdb.FloatGrid(float(max(1e-3,a.max()))); g.copyFromArray(a.astype(np.float32)); tr=vdb.createLinearTransform(voxelSize=h); tr.postTranslate(tuple(float(x) for x in LO)); g.transform=tr
    r=g.convertToPolygons(iso,adapt); p,t,q=r if len(r)==3 else (r[0],np.empty((0,3)),r[1])
    q=np.asarray(q); f=np.concatenate([np.asarray(t).reshape(-1,3),q[:,[0,1,2]],q[:,[0,2,3]]]) if len(q) else np.asarray(t)
    return np.asarray(p,dtype=np.float64),f.astype(np.int64)
def sample(a,h,p):
    q=(p-LO)/h; n=np.array(a.shape); q=np.clip(q,0,n-1.001); i=q.astype(int); w=q-i; out=0
    for dx in(0,1):
        for dy in(0,1):
            for dz in(0,1):
                out=out+a[i[...,0]+dx,i[...,1]+dy,i[...,2]+dz]*np.where(dx,w[...,0],1-w[...,0])*np.where(dy,w[...,1],1-w[...,1])*np.where(dz,w[...,2],1-w[...,2])
    return out
def png(path,img):
    import zlib,struct
    img=np.clip(img,0,255).astype(np.uint8); H,W,_=img.shape; raw=np.concatenate([np.zeros((H,1),np.uint8),img.reshape(H,-1)],1).tobytes()
    c=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    open(path,'wb').write(b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',W,H,8,2,0,0,0))+c(b'IDAT',zlib.compress(raw,6))+c(b'IEND',b''))
