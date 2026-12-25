import sys; sys.path.insert(0,'.')
from base import load; from grid import *
M=load(); h=1.0
S={k:dense(v,f,h) for k,(v,f) in M.items()}
np.savez('nih1.npz',**S)
C={k:v.mean(0) for k,(v,f) in M.items()}
for k,c in C.items(): print(k,c.round(1))
mit,tri=C['mitral_valve'],C['tricuspid_valve']
# ponta: ponto do VE mais longe da mitral
v=M['left_ventricle'][0]; apex=v[np.argmax(np.linalg.norm(v-mit,axis=1))]; print('apex',apex)
ax=apex-(mit+tri)/2; n=np.cross(ax,tri-mit); n/=np.linalg.norm(n); print('n',n)
col={'left_ventricle':(170,50,40),'right_ventricle':(80,60,170),'interventricular_septum':(200,120,60),'left_cardiac_atrium':(220,90,90),'right_cardiac_atrium':(90,130,210),'mitral_valve':(255,255,0),'tricuspid_valve':(0,255,0),'aortic_valve':(255,0,255),'pulmonary_valve':(0,255,255)}
def cut(p0,n,down,size=170,res=1.6):
    n=n/np.linalg.norm(n); d=down-n*down.dot(n); d/=np.linalg.norm(d); r=np.cross(d,n)  # d para baixo, n para quem olha
    N=int(size*res*1); g=(np.arange(N)-N/2)/res; Y,X=np.meshgrid(g,g,indexing='ij'); P=p0+X[...,None]*r+Y[...,None]*d
    im=np.full((N,N,3),20.)
    for k,a in S.items():
        s=sample(a,h,P); m=s<0; im[m]=col.get(k,(255,255,255))
        im[(abs(s)<0.35)]=np.array(col.get(k,(255,255,255)))*0.45
    return im
mid=(mit+tri+apex)/3; tiles=[]
if n[2]<0:n=-n
for t in (-16,-8,0,8,16): tiles.append(cut(mid+n*t,n,ax))
row1=np.concatenate(tiles,1)
row2=np.concatenate([cut(np.array([35,440,z]),np.array([0,0,1.]),np.array([0,-1.,0])) for z in(-80,-65,-50,-38,-25)],1)
al=ax/np.linalg.norm(ax)
row3=np.concatenate([cut((mit+tri)/2+al*t,-al,np.array([0,-1.,0])) for t in(-14,0,15,32,50)],1)
png('fatias.png',np.concatenate([row1,row2,row3],0))
