# folhetos finos, válvulas em meia-lua e cordas tendíneas; pose fechada + deslocamento de abertura
SOL=lambda p: sample(S,H,p)
def march(c,d,lo,hi,df,skip=None):
    for r in np.arange(lo,hi,.25):
        if SOL((c+d*r)[None])[0]<0: return r
    return df
def smoothc(a,k,per=True):
    for _ in range(k): a=(np.roll(a,1)+2*a+np.roll(a,-1))/4
    return a
def bez(p0,p1,p2,p3,s): s=s[...,None]; return p0*(1-s)**3+3*p1*s*(1-s)**2+3*p2*s*s*(1-s)+p3*s**3
def gridn(P,per):
    du=(np.roll(P,-1,0)-np.roll(P,1,0)) if per else np.gradient(P,axis=0); dv=np.gradient(P,axis=1); n=nrm(np.cross(du,dv)); L=np.linalg.norm(np.cross(du,dv),axis=-1)
    if not per:  # nas pontas degeneradas usa o vizinho
        for i in(0,-1): n[i]=n[1 if i==0 else -2]
    return n
def shell(PC,PO,th,per,up,fibf):
    """casca de duas faces a partir de duas poses da mesma grade (u,s)"""
    nu,ns=PC.shape[:2]; nc,no=gridn(PC,per),gridn(PO,per); 
    sg=np.sign((nc*up).sum(-1).mean()) or 1; nc,no=nc*sg,no*sg; T=th[...,None]
    c=[PC+nc*T,PC-nc*T]; o=[PO+no*T,PO-no*T]; v=np.concatenate([x.reshape(-1,3) for x in c]); w=np.concatenate([x.reshape(-1,3) for x in o]); n=np.concatenate([nc.reshape(-1,3),-nc.reshape(-1,3)]); m=np.concatenate([no.reshape(-1,3),-no.reshape(-1,3)])
    i,j=np.meshgrid(np.arange(nu if per else nu-1),np.arange(ns-1),indexing='ij'); i2=(i+1)%nu; a,b,cc,d=[(x*ns+y).ravel() for x,y in((i,j),(i2,j),(i2,j+1),(i,j+1))]; K0=nu*ns
    top=np.concatenate([np.stack([a,b,cc],1),np.stack([a,cc,d],1)]); 
    t0=top[len(top)//3]; fnv=np.cross(v[t0[1]]-v[t0[0]],v[t0[2]]-v[t0[0]]); 
    if fnv@n[t0[0]]<0: top=top[:,::-1]
    bot=top[:,::-1]+K0; ii=np.arange(nu if per else nu-1); rim=[]
    for jj,fl in((ns-1,False),(0,True)):
        x,y=ii*ns+jj,((ii+1)%nu)*ns+jj; q=np.concatenate([np.stack([x,y,y+K0],1),np.stack([x,y+K0,x+K0],1)])
        rim.append(q if fl else q[:,::-1])
    f=np.concatenate([top,bot]+rim); s=np.zeros((len(v),4),np.uint8); s[:,1]=255; s[:,3]=255; ss=np.tile(np.tile(np.linspace(0,1,ns),nu),2); s[:,2]=np.clip(fibf(ss)*255,0,255); s[:,0]=(40*(1-ss)).astype(np.uint8)
    return dict(v=v,n=n,f=f,s=s,o=w-v,t=m-n)
ANCH={}
NS=17; sarr=np.linspace(0,1,NS)
def avvalve(name,e,f,cusps,Lc,NU=210):
    """cusps: [(ang ini, ang fim, comprimento)] em graus"""
    v=VAL[name]; C,A=v['C'],v['A']; th=np.linspace(0,2*np.pi,NU,endpoint=False); D=np.cos(th)[:,None]*e+np.sin(th)[:,None]*f
    R=np.array([march(C+A*.5,d,8,v['R']*1.5,v['R']) for d in D]); R=np.minimum(R,np.median(R)*1.18); R=smoothc(R,14); say(name,'anel',R.min().round(1),R.max().round(1))
    base=C+D*(R+1.3)[:,None]; L=np.zeros(NU); EC=np.zeros((NU,3)); 
    for a0,a1,Lm in cusps:
        w=(np.rad2deg(th)-a0)%360; m=w<=(a1-a0)+1e-6; u=w[m]/(a1-a0); k=np.sin(np.pi*u)**.62; L[m]=Lc+(Lm-Lc)*k
        q=1-np.abs(2*u-1); com=lambda an: C+(np.cos(np.deg2rad(an))*e+np.sin(np.deg2rad(an))*f)*(np.interp(np.deg2rad(an%360),th,R)-1.5)
        c0,c1=com(a0),com(a1); cen=C+v.get('off',0)*f; q2=(q**.85)[:,None]; EC[m]=np.where((u<.5)[:,None],c0,c1)*(1-q2)+cen*q2+A*(3.+4.5*q[:,None])
        # cada folheto fica do seu lado da linha de encontro
        mid=np.deg2rad((a0+a1)/2); EC[m]+= (np.cos(mid)*e+np.sin(mid)*f)*.45
    L=L+.55*np.sin(th*13+1)+.4*np.sin(th*7.+.5); L=smoothc(L,3); EC=np.stack([smoothc(EC[:,i],2) for i in range(3)],1)
    EO=C+D*(R*.80-.4*np.sin(th*9))[:,None]+A*L[:,None]
    PC=bez(base[:,None],(base*.55+EC*.45)[:,None]-A*2.6,EC[:,None]-A*(4.+0*L[:,None,None])*.9,EC[:,None],sarr[None]*np.ones((NU,1)))
    PO=bez(base[:,None],base[:,None]+(A*L[:,None]*.38-D*.6)[:,None],EO[:,None]-(A*L[:,None]*.32-D*.9)[:,None],EO[:,None],sarr[None]*np.ones((NU,1)))
    tk=.34+.16*sarr**3-.05*(sarr>.97); tk=np.broadcast_to(tk,(NU,NS)); d=shell(PC,PO,tk,True,-A,lambda s:.55*(1-s)**2+.25*s**4)
    return d,dict(th=th,PC=PC,PO=PO)
def semilunar(name,ref):
    v=VAL[name]; C,A,R0=v['C'],v['A'],v['R']; e=un(ref-A*(ref@A)); f=np.cross(A,e); Hc=13.5; nu=37; acc=[]
    for k in range(3):
        u=np.linspace(0,1,nu); ph=np.deg2rad(120*k+120*u); D=np.cos(ph)[:,None]*e+np.sin(ph)[:,None]*f; h=Hc*np.abs(2*u-1)**2.0-1.5
        r=np.array([march(C+A*hh,d,6,R0*1.6,R0) for hh,d in zip(h,D)]); r=np.minimum(r,R0*1.42); r[1:-1]=(r[:-2]+2*r[1:-1]+r[2:])/4; base=C+D*(r+.7)[:,None]+A*h[:,None]
        q=(1-np.abs(2*u-1)); cen=C+A*(Hc-5.); mid=np.deg2rad(120*k+60); dm=np.cos(mid)*e+np.sin(mid)*f; q1=(q**.9)[:,None]
        EC=np.where((u<.5)[:,None],base[0],base[-1])*(1-q1)+cen*q1+A*(np.sin(q*np.pi)*-.6)[:,None]+dm*.4*np.minimum(1,q*6)[:,None]
        ro=np.interp(u,[0,1],[r[0],r[-1]])*(1-.24*np.sin(np.pi*u)**.8); EO=C+D*(ro+.7*(1-np.sin(np.pi*u)))[:,None]+A*(Hc-1.5+.0*u-2.*np.sin(np.pi*u))[:,None]
        one=np.ones((nu,1)); wq=np.sin(np.pi*u)[:,None,None]
        PC=bez(base[:,None],(base*.62+EC*.38)[:,None]-A*4.2*wq-dm*0,(base*.12+EC*.88)[:,None]-A*4.6*wq,EC[:,None],sarr[None]*one)
        PO=bez(base[:,None],(base*.7+EO*.3)[:,None]-D[:,None]*.8*wq,(base*.3+EO*.7)[:,None]-D[:,None]*.5*wq,EO[:,None],sarr[None]*one)
        tk=np.broadcast_to(.30+.14*sarr**6,(nu,NS))+.35*np.exp(-((u-.5)/.05)**2)[:,None]*np.exp(-((sarr-1)/.08)**2)[None]
        acc.append(shell(PC,PO,tk,False,A,lambda s:.5*(1-s)**2+.2*s**6))
    o=0; fs=[]
    for d in acc: fs.append(d['f']+o); o+=len(d['v'])
    return {**{x:np.concatenate([d[x] for d in acc]) for x in 'vnsot'},'f':np.concatenate(fs)}
class Tubes:
    def __init__(s): s.v=[];s.n=[];s.f=[];s.o=[];s.t=[];s.k=0
    def add(s,pc,po,r,seg=6):
        fr=[]
        for p in(pc,po):
            t=nrm(np.gradient(p,axis=0)); up=V3(.31,.2,.93); a=nrm(np.cross(t,up)); b=np.cross(t,a); fr.append((p,a,b))
        g=np.linspace(0,2*np.pi,seg,endpoint=False); X=[]; NN=[]
        for p,a,b in fr: d=np.cos(g)[None,:,None]*a[:,None]+np.sin(g)[None,:,None]*b[:,None]; NN.append(d.reshape(-1,3)); X.append((p[:,None]+d*r[:,None,None]).reshape(-1,3))
        n=len(pc); i,j=np.meshgrid(np.arange(n-1),np.arange(seg),indexing='ij'); j2=(j+1)%seg; a,b,c,d=[(x*seg+y).ravel()+s.k for x,y in((i,j),(i,j2),(i+1,j2),(i+1,j))]; f=np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)])
        caps=[[s.k,s.k+q+1,s.k+q] for q in range(1,seg-1)]+[[s.k+(n-1)*seg,s.k+(n-1)*seg+q,s.k+(n-1)*seg+q+1] for q in range(1,seg-1)]; f=np.concatenate([f,np.array(caps)])
        t0=f[0]-s.k; q=np.cross(X[0][t0[1]]-X[0][t0[0]],X[0][t0[2]]-X[0][t0[0]]); f=f[:,::-1] if q@NN[0][t0[0]]<0 else f
        s.v.append(X[0]);s.o.append(X[1]-X[0]);s.n.append(NN[0]);s.t.append(NN[1]-NN[0]);s.f.append(f);s.k+=len(X[0])
    def get(s): v=np.concatenate(s.v); sh=np.zeros((len(v),4),np.uint8); sh[:,1]=255; sh[:,2]=70; sh[:,3]=255; return dict(v=v,n=np.concatenate(s.n),f=np.concatenate(s.f),o=np.concatenate(s.o),t=np.concatenate(s.t),s=sh)
V3=lambda *a: np.array(a,float)
def cords(T,g,tips,base,lo,hi,count,heads):
    """tips: pontas do papilar; ângulos de lo a hi (graus) na borda"""
    th=np.rad2deg(g['th']); 
    def edge(a,s):
        i=int(round((a%360)/360*len(th)))%len(th); j=int(round(s*(NS-1))); return g['PC'][i,j],g['PO'][i,j]
    A=np.linspace(lo,hi,count)+rng.normal(0,1.2,count); grp=np.array_split(np.arange(count),max(1,round(count/2.6)))
    for q,ix in enumerate(grp):
        fr=(np.mean(A[ix])-lo)/(hi-lo); tip=tips[heads(fr)]; root=tip+(base-tip)/np.linalg.norm(base-tip)*1.6+rng.normal(0,.35,3)
        ends=[edge(A[i],1. if (n%3 or len(ix)<3) else .74) for n,i in enumerate(ix)]; mc=np.mean([x[0] for x in ends],0); mo=np.mean([x[1] for x in ends],0); w=rng.uniform(.50,.66); bc=root+(mc-root)*w; bo=root+(mo-root)*(w+.02)
        t=np.linspace(0,1,7)[:,None]; sl=nrm(np.cross(mo-root,V3(.2,.5,.8)))*rng.choice([-1,1])*1.1
        T.add(root+(bc-root)*t,root+(bo-root)*t+sl*np.sin(t*np.pi),np.linspace(.60,.44,7))
        for c,o in ends:
            c2=c+(c-bc)/np.linalg.norm(c-bc)*.4; o2=o+(o-bo)/np.linalg.norm(o-bo)*.4; r=np.array([.42,.33,.30,.28,.29,.36,.55]); T.add(bc+(c2-bc)*t,bo+(o2-bo)*t+sl*.5*np.sin(t*np.pi),r)
e,ff_=K['e_m'],K['f_m']; VAL['mitral']['off']=-2.6
d,gm=avvalve('mitral',e,ff_,[(0,180,21.),(180,360,13.5)],5.5); OUT['VH_F_mitral_valve']=d
PP=K['PAPS']; T=Tubes(); pick=lambda fr: 0 if fr>.62 else 2 if fr<.36 else 1
cords(T,gm,PP['antlat']['tips'],PP['antlat']['base'],-80,80,15,pick)
cords(T,gm,PP['posmed']['tips'],PP['posmed']['base'],260,100,15,pick); OUT['VH_F_chordae_mitral']=T.get()
A=VAL['tric']['A']; es=VAL['mitral']['C']-VAL['tric']['C']; es=un(es-A*(es@A)); fs=np.cross(A,es); fs=fs if fs@V3(0,1,.3)>0 else -fs; VAL['tric']['off']=0.
d,gt=avvalve('tric',es,fs,[(-58,60,13.),(60,205,20.),(205,302,15.)],5.); OUT['VH_F_tricuspid_valve']=d
T=Tubes(); cords(T,gt,PP['ant']['tips'],PP['ant']['base'],245,105,14,lambda f: min(2,int(f*3))); cords(T,gt,PP['pos']['tips'],PP['pos']['base'],335,255,8,lambda f: int(f>.5)); cords(T,gt,PP['med']['tips'],PP['med']['base'],20,96,7,lambda f:int(f>.5)); OUT['VH_F_chordae_tricuspid']=T.get()
OUT['VH_F_aortic_valve']=semilunar('aort',VAL['mitral']['C']-VAL['aort']['C']); OUT['VH_F_pulmonary_valve']=semilunar('pulm',V3(.3,0,-1.))
CR=K['CR']; ANCH.update(fossa=Q['FO']-Q['fn']*0+0,seio=Q['csc'][3],crista=CR[7],pectineos=march and CR[7]+0)
