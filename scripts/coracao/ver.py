import sys; sys.path.insert(0,'.'); from grid import *
def cutimg(fields,p0,n,down,size=165,res=2.6,H=1.):
    n=n/np.linalg.norm(n); d=down-n*down.dot(n); d/=np.linalg.norm(d); r=np.cross(n,d); M=int(size*res); g=(np.arange(M)-M/2)/res; Yy,Xx=np.meshgrid(g,g,indexing='ij'); P=p0+Xx[...,None]*r+Yy[...,None]*d
    im=np.full((M,M,3),20.); ok=((P>LO)&(P<HI)).all(-1)
    for F,c in fields: im[(sample(F,H,P)<0)&ok]=c
    return im
mit,tri,apex=np.array([27.4,439.8,-69.2]),np.array([10.5,424.5,-43.]),np.array([104.5,416.9,-33.7]); ax=apex-(mit+tri)/2; nr=np.cross(ax,tri-mit); nr/=np.linalg.norm(nr); nr*=np.sign(nr[2]); mid=(mit+tri+apex)/3
if __name__=='__main__':
    Q=np.load('campo.npz'); H=float(Q['H'])
    F=[(Q['solid'],(170,70,60)),(Q['lv'],(120,20,20)),(Q['rv'],(30,40,110)),(Q['la'],(150,50,50)),(Q['ra'],(50,70,140)),(Q['ao'],(255,80,80)),(Q['pu'],(80,130,255)),(Q['cs'],(0,220,220))]
    png('campo.png',np.concatenate([np.concatenate([cutimg(F,mid+nr*t,nr,ax,H=H) for t in(-14,0,14,28)],1),np.concatenate([cutimg(F,np.array([30,450,z]),np.array([0,0,1.]),np.array([0,-1.,0]),H=H) for z in(-90,-68,-52,-30)],1)],0))
