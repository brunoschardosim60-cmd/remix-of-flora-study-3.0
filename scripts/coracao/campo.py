# Monta o coração por dentro como um campo de distância e salva campos em npz
import sys,time; sys.path.insert(0,'.')
from base import load; from grid import *; import grid
H=float(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 1.0
T0=time.time(); say=lambda *a: print('%5.0fs'%(time.time()-T0),*a,flush=True)
rng=np.random.default_rng(7); V=lambda *a: np.array(a,float); un=lambda v: np.asarray(v,float)/np.linalg.norm(v)
N=dims(H); X=(LO[0]+np.arange(N[0])*H)[:,None,None].astype(np.float32); Y=(LO[1]+np.arange(N[1])*H)[None,:,None].astype(np.float32); Zz=(LO[2]+np.arange(N[2])*H)[None,None,:].astype(np.float32)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def blur(a,s):
    r=int(np.ceil(2.5*s)); w=np.exp(-.5*(np.arange(-r,r+1)/s)**2); w/=w.sum()
    for ax in range(3):
        p=[(0,0)]*3; p[ax]=(r,r); b=np.pad(a,p,mode='edge'); o=np.zeros_like(a)
        for i,wi in enumerate(w): o+=np.float32(wi)*np.take(b,range(i,i+a.shape[ax]),axis=ax) if 0 else np.float32(wi)*b[tuple(slice(i,i+a.shape[ax]) if q==ax else slice(None) for q in range(3))]
        a=o
    return a
def resample(a,h0):
    if h0==H: return a
    out=np.empty(N,np.float32); gy,gz=np.meshgrid(LO[1]+np.arange(N[1])*H,LO[2]+np.arange(N[2])*H,indexing='ij')
    for i in range(N[0]): out[i]=sample(a,h0,np.stack([np.full_like(gy,LO[0]+i*H),gy,gz],-1))
    return out
def chain(F,pts,rad,k=0.,pad=6.):
    """une em F uma corrente de cones arredondados"""
    pts=np.asarray(pts,float); rad=np.broadcast_to(rad,(len(pts),)) if np.ndim(rad)==0 else np.asarray(rad,float)
    for a,b,ra,rb in zip(pts[:-1],pts[1:],rad[:-1],rad[1:]):
        m=max(ra,rb)+pad; lo=np.maximum(0,np.floor((np.minimum(a,b)-m-LO)/H).astype(int)); hi=np.minimum(N,np.ceil((np.maximum(a,b)+m-LO)/H).astype(int)+1)
        if (hi<=lo).any(): continue
        s=tuple(slice(l,u) for l,u in zip(lo,hi)); x,y,z=X[s[0]]-a[0],Y[:,s[1]]-a[1],Zz[:,:,s[2]]-a[2]; d=b-a; L=max(1e-6,d@d)
        t=np.clip((x*d[0]+y*d[1]+z*d[2])/L,0,1); q=np.sqrt((x-t*d[0])**2+(y-t*d[1])**2+(z-t*d[2])**2)-(ra+(rb-ra)*t)
        F[s]=smin(F[s],q,k) if k else np.minimum(F[s],q)
    return F
FAR=lambda: np.full(N,30.,np.float32)
def curve(P,n=24):
    P=np.asarray(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]
    for i in range(1,len(Q)-2):
        for t in np.linspace(0,1,n,endpoint=False):
            a,b,c,d=Q[i-1:i+3]; out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(out+[P[-1]])
def at(F,p): return float(sample(F,H,np.asarray(p,float)[None])[0])
def grad(F,p,e=None):
    e=e or H; p=np.atleast_2d(p); return np.stack([(sample(F,H,p+np.eye(3)[i]*e)-sample(F,H,p-np.eye(3)[i]*e)) for i in range(3)],-1)/(2*e)
# --- referências
VAL={'mitral':dict(C=V(27.4,439.8,-69.2),A=un(V(.81,-.506,.294)),R=15.),'tric':dict(C=V(10.5,424.5,-43.),A=un(V(.94,-.15,.29)),R=18.),
     'aort':dict(C=V(18.5,458.5,-53.),A=un(V(-.45,.86,.10)),R=11.5),'pulm':dict(C=V(22.,477.,-28.),A=un(V(-.1,.97,-.2)),R=12.)}
CAV=np.load('cav1.npz'); NIH=np.load('nih1.npz')
lv0=resample(CAV['left_ventricle'],1.); rv0=resample(CAV['right_ventricle'],1.); la0=resample(CAV['left_cardiac_atrium'],1.); ra0=resample(CAV['right_cardiac_atrium'],1.)
lvw=resample(NIH['left_ventricle'],1.); say('lidos',N)
lv=blur(lv0,1.8/H)-2.6; rv=blur(rv0,1.1/H)-.6; la=blur(la0,2.2/H)-.6; ra=blur(ra0,2.2/H)-.6
# --- óstios e vias de saída
m,t,ao,pu=(VAL[k] for k in('mitral','tric','aort','pulm'))
def bore(F,v,back,fwd,r0,r1,k=5): return chain(F,[v['C']-v['A']*back,v['C'],v['C']+v['A']*fwd],[r0,v['R']-.5,r1],k)
la1=bore(la.copy(),m,12,2,m['R']+1,m['R']-1); lv1=bore(lv.copy(),m,2,12,m['R']-1,m['R']+1)
ra1=bore(ra.copy(),t,10,2,t['R']+1,t['R']-1); rv1=bore(rv.copy(),t,2,9,t['R']-1,t['R']-1)
lv1=chain(lv1,curve([V(48,440,-58),V(33,449,-55),ao['C'],ao['C']+ao['A']*4]),12.,4); 
rv1=chain(rv1,curve([V(30,452,-22),V(24,466,-24),pu['C'],pu['C']+pu['A']*3]),12.4,4)
# --- vasos: lúmen
VES={}
AOc=curve([ao['C'],ao['C']+ao['A']*10,V(7,482,-51),V(2,495,-53),V(3,511,-57)]); PUc=curve([pu['C'],pu['C']+pu['A']*10,V(23,497,-31),V(29,508,-41)])
SV=curve([V(-14,460,-64),V(-20,477,-66),V(-23,492,-67),V(-24,511,-67)]); IV=curve([V(-13,418,-64),V(-18,404,-69),V(-21,393,-72),V(-22,380,-73)])
RPA=curve([V(29,508,-41),V(28,511,-54),V(22,512,-70)]); LPA=curve([V(29,508,-41),V(42,512,-52),V(58,511,-66)])
PV={'lspv':curve([V(30,480,-84),V(44,488,-92),V(60,496,-100)]),'lipv':curve([V(27,471,-92),V(40,481,-103),V(54,488,-114)]),'rspv':curve([V(-8,480,-84),V(-26,486,-90),V(-45,491,-95)]),'ripv':curve([V(-6,466,-90),V(-24,464,-97),V(-43,461,-104)])}
say('cavidades')
def sinus(v,c,H1):
    s=np.linalg.norm(c-c[0],axis=1); return v['R']+3.6*np.exp(-((s-8)/5.)**2)
aoL=chain(FAR(),AOc,sinus(ao,AOc,0)); puL=chain(chain(chain(FAR(),PUc,sinus(pu,PUc,0)*.98),RPA,8.6,3),LPA,9.,3)
svL=chain(FAR(),SV,9.5); ivL=chain(FAR(),IV,11.5); pvL={k:chain(FAR(),c,np.linspace(7.4,6.4,len(c))) for k,c in PV.items()}
pvA=np.minimum.reduce(list(pvL.values()))
la2=smin(la1,pvA,5); ra2=smin(smin(ra1,svL,4),ivL,4)
# seio coronário: caminha pelo sulco, à mesma distância do VE e do AE
O_LV=smin(blur(lvw,.9/H),lv,3); O_LV=np.minimum(O_LV,lv-9.5)
cs=curve([V(-2,419,-62),V(10,421,-76),V(24,430,-92),V(36,442,-102)],6)
for _ in range(60):
    for F,g in((O_LV,5.2),(la2,7.)):
        q=cs[4:]; G=grad(F,q); e=sample(F,H,q)-g; cs[4:]-=.35*np.clip(e,-3,3)[:,None]*G/(np.linalg.norm(G,axis=1)[:,None]+1e-6)
    cs[1:-1]=.5*cs[1:-1]+.25*(cs[:-2]+cs[2:])
csL=chain(FAR(),cs,np.linspace(5.2,3.6,len(cs))); say('seio',cs[::6].round(0).tolist())
# --- separação mínima entre cavidades
def keep(c,others,g): 
    for o in others: c=smax(c,-(o-g),2)
    return c
lv1=keep(lv1,[aoL+3.5],0) if 0 else lv1
rv1=keep(rv1,[lv1],5.5); rv1=keep(rv1,[aoL],3.4)
la2=keep(la2,[aoL],2.6); ra2=keep(ra2,[aoL,lv1],3.); ra2=keep(ra2,[la2],2.8); puL=keep(puL,[aoL],2.6); la2=keep(la2,[puL],2.6); rv2=rv1
csL=keep(csL,[la2,lv1],1.6)
# fossa oval: cova rasa no septo entre os átrios, vista pelo átrio direito
mm=(ra2<4)&(la2<4)&(np.abs(ra2-la2)<1.2); ii=np.argwhere(mm)*H+LO; fo=ii[(ii[:,1]>436)&(ii[:,1]<466)]; FO=fo.mean(0); fn=un(grad(ra2,FO,2)[0]); say('fossa',FO.round(1),fn.round(2),at(ra2,FO),at(la2,FO),len(fo))
ra2=smin(ra2,chain(FAR(),[FO-fn*1.5,FO-fn*1.4],8.)*1.0+ (0) if 0 else ra2,1)
qx,qy,qz=X-FO[0],Y-FO[1],Zz-FO[2]; al=qx*fn[0]+qy*fn[1]+qz*fn[2]; rr=np.sqrt(np.maximum(0,qx*qx+qy*qy+qz*qz-al*al)); wall=(ra2+la2)
ra2=ra2-2.2*np.exp(-(rr/7.5)**4)*(np.abs(al)<9)+1.5*np.exp(-((rr-9.5)/2.)**2)*(np.abs(al)<9)
ra2=keep(ra2,[la2],1.1)
# --- por fora
O_RV=smin(blur(rv0,3.2/H)-3.9,rv-3.2,2.); O_RV=smin(O_RV,chain(FAR(),curve([V(30,452,-22),V(24,466,-24),pu['C']]),15.6),4)
O_AT=smin(la2-2.6,ra2-2.2,7.); O_LA=la2-2.6; O_RA=ra2-2.2
O_VE=smin(O_LV,O_RV,7.); O_VE=smin(O_VE,lv1-5.,3); O_VE=smin(O_VE,rv1-3.2,3)
VW={'aorta':aoL-2.2,'pulm':puL-1.8,'svc':svL-1.5,'ivc':ivL-1.5,'cs':csL-1.7}
out=smin(O_VE,O_AT,2.5); 
for k in VW: out=smin(out,VW[k],5. if k=='cs' else 2.)
out=blur(out,.7/H) if H<.9 else out
blood=np.minimum.reduce([lv1,rv2,la2,ra2,aoL,puL,svL,ivL,csL]); say('paredes')
# pontas dos vasos cortadas retas
def capend(F,c,over=0): 
    d=un(c[-1]-c[-4]); return (X-c[-1][0])*d[0]+(Y-c[-1][1])*d[1]+(Zz-c[-1][2])*d[2]
ends=[(AOc,17),(SV,13),(IV,15),(RPA,12),(LPA,12)]+[(c,10) for c in PV.values()]+[(cs,7)]
solid=smax(out,-blood,.5)
exec(open('detalhe.py',encoding='utf8').read())
for c,r in ends:
    pl=capend(None,c); near=np.sqrt((X-c[-1][0])**2+(Y-c[-1][1])**2+(Zz-c[-1][2])**2)<r+3
    solid=np.where(near,np.maximum(solid,pl+1.5),solid)
say('sólido')
lab_=blur(la0,3/H); rab_=blur(ra0,3/H)
big=blur(smin(O_VE,smin(O_AT,csL-3.,4),17.),2.2/H)+1.1; fat=smax(big,-(out-.15),.6); fat=np.where((np.minimum(lab_,rab_)<24)&(np.minimum(aoL,puL)>4),fat,9.)
np.savez('campo.npz',lv=lv1,rv=rv2,la=la2,ra=ra2,ao=aoL,pu=puL,sv=svL,iv=ivL,cs=csL,pv=pvA,out=out,solid=solid,fat=fat,lvb=lv,rvb=rv,lab=la,rab=ra,O_VE=O_VE,O_AT=O_AT,H=H,pap=PAPF,mod=MODF,trab=TRAB,FO=FO,fn=fn,csc=cs,AOc=AOc,PUc=PUc,SV=SV,IV=IV,LPA=LPA,RPA=RPA,**{'PV_'+k:c for k,c in PV.items()})
say('fim')
