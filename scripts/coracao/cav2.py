import sys; sys.path.insert(0,'.')
from base import load; from grid import *
M=load(); h=1.0; Z=np.load('nih1.npz'); S={k:Z[k] for k in Z.files}
def winding(v,f,P):
    out=np.zeros(len(P)); A,B,C=v[f[:,0]],v[f[:,1]],v[f[:,2]]
    for i in range(0,len(P),400):
        p=P[i:i+400,None]; a=A-p;b=B-p;c=C-p
        la=np.sqrt((a*a).sum(2));lb=np.sqrt((b*b).sum(2));lc=np.sqrt((c*c).sum(2))
        num=(a*np.cross(b,c)).sum(2); den=la*lb*lc+(a*b).sum(2)*lc+(b*c).sum(2)*la+(c*a).sum(2)*lb
        out[i:i+400]=(2*np.arctan2(num,den)).sum(1)/(4*np.pi)
    return out
hs=2.5; n=dims(hs); G=np.stack(np.meshgrid(*[LO[i]+np.arange(n[i])*hs for i in range(3)],indexing='ij'),-1)
from concurrent.futures import ThreadPoolExecutor
def up(a,n1):  # interpola 2mm -> 1mm
    g=np.stack(np.meshgrid(*[LO[i]+np.arange(n1[i])*h for i in range(3)],indexing='ij'),-1); return sample(a,hs,g)
def cavity(name):
    v,f=M[name]; a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]]; nn=np.cross(b-a,c-a); nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9; ctr=(a+b+c)/3
    # orientação: para fora do tecido
    s=1; rv=name=='right_ventricle'
    hit=np.zeros(len(f),bool)
    for t in np.arange(4,75,0.8): 
        p=ctr+s*nn*t; ok=((p>LO)&(p<HI)).all(1); d=sample(S[name],h,p); hit|=ok&((abs(d)<0.7) if rv else (d<0))
    g=f[hit]; lo,hi=v.min(0)-4,v.max(0)+4
    m=((G>lo)&(G<hi)).all(-1); w=np.zeros(G.shape[:3]); w[m]=winding(v,g,G[m])*-s
    print(name,'internas',hit.mean().round(2),'w',w.min().round(2),w.max().round(2),'vol ml',(w>0.5).sum()*hs**3/1000)
    return up(w,dims(h))
names=['left_ventricle','right_ventricle','left_cardiac_atrium','right_cardiac_atrium']
with ThreadPoolExecutor(4) as ex: pass
old=dict(np.load('cav1.npz')); W={}
if 1:
    W['right_ventricle']=cavity('right_ventricle')
out={}
for k in names:
    if k not in W: out[k]=old[k]; continue
    v,f=mesh(0.5-W[k],h); 
    out[k]=dense(v,f,h,30.); print(k,out[k].min(),out[k].max())
np.savez('cav1.npz',**out)
mit,tri=M['mitral_valve'][0].mean(0),M['tricuspid_valve'][0].mean(0); apex=np.array([104.5,416.9,-33.7]); ax=apex-(mit+tri)/2; nr=np.cross(ax,tri-mit); nr/=np.linalg.norm(nr)
if nr[2]<0: nr=-nr
def cut(p0,n,down,size=165,res=1.7):
    n=n/np.linalg.norm(n); d=down-n*down.dot(n); d/=np.linalg.norm(d); r=np.cross(n,d); N=int(size*res); g=(np.arange(N)-N/2)/res; Y,X=np.meshgrid(g,g,indexing='ij'); P=p0+X[...,None]*r+Y[...,None]*d
    im=np.full((N,N,3),20.); col=dict(zip(names,[(150,40,40),(50,50,150),(190,90,90),(90,110,190)]))
    for k in names:
        s=sample(out[k],h,P); im[s<0]=col[k]
    for k,a in S.items():
        s=sample(a,h,P); im[abs(s)<0.5]=(255,255,0) if 'valve' in k else (255,255,255) if 'papil' in k else (230,150,60) if 'septum' in k else (200,200,200)
    return im
mid=(mit+tri+apex)/3; al=ax/np.linalg.norm(ax)
png('cav.png',np.concatenate([np.concatenate([cut(mid+nr*t,nr,ax) for t in(-24,-12,0,12,24)],1),np.concatenate([cut(np.array([35,440,z]),np.array([0,0,1.]),np.array([0,-1.,0])) for z in(-90,-72,-56,-40,-25)],1),np.concatenate([cut((mit+tri)/2+al*t,-al,np.array([0,-1.,0])) for t in(-22,-5,15,35,55)],1)],0))
