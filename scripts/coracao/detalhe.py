# trabéculas, papilares em cone, banda moderadora, crista terminal e pectíneos (roda dentro de campo.py)
import pickle
APEX=V(98.,419.,-37.); Alv=un(APEX-m['C'])
def project(F,p,g,it=8):
    p=np.atleast_2d(np.asarray(p,float)).copy()
    for _ in range(it):
        G=grad(F,p); e=sample(F,H,p)-g; p-=np.clip(e,-4,4)[:,None]*G/(np.linalg.norm(G,axis=1)[:,None]**2+.15)
    return p
def ray(F,p,d,mx=70,g=0.):
    p=np.asarray(p,float); d=un(d)
    for s in np.arange(0,mx,.5):
        if at(F,p+d*s)>g: return p+d*s
    return p+d*mx
def rede(F,keepf,spacing,r0,r1,along,offs,stretch=.55,nb=3,lift=0.):
    vs,_=mesh(F,H); w=keepf(vs); vs=vs[rng.random(len(vs))<w*.999+0.]; vs=vs[rng.permutation(len(vs))]
    met=np.eye(3)-np.outer(along,along)*(1-stretch); P=[]; cell={}; sp=spacing
    for v in vs:
        q=met@v; k=tuple((q//sp).astype(int)); ok=True
        for a in range(-1,2):
            for b in range(-1,2):
                for c in range(-1,2):
                    for u in cell.get((k[0]+a,k[1]+b,k[2]+c),()):
                        if ((u-q)**2).sum()<sp*sp: ok=False;break
                    if not ok:break
                if not ok:break
            if not ok:break
        if ok: cell.setdefault(k,[]).append(q); P.append(v)
    P=np.array(P); Q=P@met.T; E=set()
    for i in range(len(P)):
        d=((Q-Q[i])**2).sum(1); 
        for j in np.argsort(d)[1:nb+1]:
            if d[j]<(2.4*sp)**2: E.add((min(i,j),max(i,j)))
    out=[]
    for i,j in E:
        a,b=P[i],P[j]; ts=np.linspace(0,1,6); c=a+(b-a)*ts[:,None]+rng.normal(0,.35,(6,3)); o=offs(c); free=rng.random()<lift
        c=project(F,c,o-(np.sin(ts*np.pi)*rng.uniform(1.5,3.2) if free else 0)); r=rng.uniform(r0,r1); rr=r*(1-.32*np.sin(ts*np.pi))*(.72 if free else 1); out.append((c,rr))
    return out
wn=lambda x: x/ (x.sum() or 1)
TRAB=FAR()
sm=lambda x,a,b: np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
Llv=np.linalg.norm(APEX-m['C']); lvfr=lambda p:((p-m['C'])@Alv)/Llv
near=lambda F,p,d: np.clip(1-sample(F,H,p)/d,0,1)
# VE: finas e densas perto da ponta, lisas no alto do septo e na saída da aorta
klv=lambda p: sm(lvfr(p),.30,.58)*(1-.75*(sample(rv,H,p)<20)*(1-sm(lvfr(p),.5,.75)))*(np.linalg.norm(p-ao['C'],axis=1)>30)
for c,r in rede(lv1,klv,6.2,1.0,1.7,Alv,lambda p:-.15-.5*sm(lvfr(p),.4,.9),.5,3,.16): chain(TRAB,c,r,1.0)
for c,r in rede(lv1,lambda p: sm(lvfr(p),.62,.85),5.2,.7,1.15,Alv,lambda p:-1.6-.6*sm(lvfr(p),.6,.9),.6,2,.35): chain(TRAB,c,r,.8)
Arv=un(V(80,402,-28)-t['C']); rvo=lambda p: sm(p[:,1],446,456)
krv=lambda p: (1-rvo(p))*sm((p-t['C'])@Arv,4,20)*(np.linalg.norm(p-pu['C'],axis=1)>24)
for c,r in rede(rv1,krv,7.6,1.3,2.2,Arv,lambda p:np.full(len(p),-.3),.55,3,.14): chain(TRAB,c,r,1.2)
for c,r in rede(rv1,lambda p: krv(p)*sm((p-t['C'])@Arv,22,45),6.4,.9,1.4,Arv,lambda p:np.full(len(p),-1.7),.6,2,.3): chain(TRAB,c,r,.9)
say('trabéculas')
# átrio direito: crista terminal entre as cavas, pectíneos em pente para a frente
PEC=FAR(); ra_c=V(-11,440,-56)
cr=[]; 
for y in np.linspace(470,410,14): cr.append(ray(ra2,V(-10,y,-52),V(-1.,0,-.12),40)) 
cr=project(ra2,np.array(cr),-.2); chain(PEC,cr,np.linspace(2.2,1.7,len(cr)),1.); CRISTA=cr
for i,y in enumerate(np.linspace(467,412,15)):
    a=cr[int(round(i/14*13))]; pts=[]
    for f in np.linspace(0,1,9):
        ang=np.deg2rad(6+112*f); d=V(-np.cos(ang),(-.22+.1*np.sin(i*2.1))*f,np.sin(ang)); pts.append(ray(ra2,V(-9,y,-50),d,45))
    pts=project(ra2,np.vstack([a[None],np.array(pts)[1:]]),-.1); chain(PEC,pts,np.linspace(1.45,.75,len(pts)),.8)
    if i%2: chain(PEC,project(ra2,np.array([pts[4],(pts[4]+pts[6])/2+V(0,-2.,0),pts[6]+V(0,-3.6,0)]),-.1),.8,.8)
# --- papilares
PAPF=FAR(); PAPS={}
e_m=V(2.3,18.,-6.6); e_m=un(e_m-m['A']*(e_m@m['A'])); f_m=un(ao['C']-m['C']-m['A']*((ao['C']-m['C'])@m['A'])); f_m=un(f_m-e_m*(f_m@e_m))
def pap(name,F,tip,heads,dirw,rb,rt,roots,cav,bend=0.):
    base=ray(F,tip+dirw*3,dirw,70,.3)+un(dirw)*2.; f=np.linspace(0,1,8)[:,None]; mid=base+(tip-base)*f; side=un(np.cross(dirw,V(0,1,.3))); mid+=side*np.sin(f*np.pi)*bend
    G=FAR(); chain(G,mid,rb+(rt-rb)*np.linspace(0,1,8)**.8,1.); tips=[]
    for h in heads:
        s=mid[4]+(h-mid[-1])*.35; chain(G,curve([s,(s+h)/2+(h-mid[-1])*.15,h],4),np.linspace(rt*1.05,rt*.42,9),1.6); tips.append(h)
    for q in roots: # raízes que se abrem na parede
        b2=ray(F,mid[1],un(un(dirw)+q),40,.2)+un(un(dirw)+q)*1.2; chain(G,[mid[2],(mid[1]+b2)/2,b2],[rb*.62,rb*.55,rb*.6],2.5)
    np.minimum(PAPF,G,out=PAPF); PAPS[name]=dict(field=len(PAPS),tips=np.array(tips),base=base,tip=tip,G=G)
for nm,sg,ek,dk in(('antlat',1,9.5,.95),('posmed',-1,7.,.24)):
    top=m['C']+m['A']*25+e_m*sg*ek+f_m*(-2.); d=un(m['A']*1.0+e_m*sg*dk-f_m*.12)
    hs=[top-m['A']*1.5+f_m*3.6,top+e_m*sg*1.5,top-m['A']*.6-f_m*3.6+e_m*sg*.6]
    pap(nm,lv1,top,hs,d,6.2,3.5,[f_m*.45,-f_m*.5,e_m*sg*.4],lv1,1.2)
tp=t; At=t['A']
an=V(33,425,-25); pap('ant',rv1,an,[an+V(-1.5,3,1),an+V(-2,-1.5,0),an+V(.5,1,2.4)],un(V(.95,-.42,.42)),4.6,2.6,[V(0,.5,0),V(0,-.4,.2)],rv1,.8)
po=V(27,412,-33.5); pap('pos',rv1,po,[po+V(-1,1,-1),po+V(-.6,.6,1.6)],un(V(.72,-.7,.05)),3.3,2.,[V(.3,0,.4)],rv1)
se=V(31,429,-37.5); pap('med',rv1,se,[se+V(-1,.6,.4),se+V(-.6,-1.2,.2)],un(V(.45,.12,-.9)),2.6,1.5,[V(.2,.5,0)],rv1)
say('papilares',{k:(v['tip'].round(0).tolist(),v['base'].round(0).tolist()) for k,v in PAPS.items()})
# banda moderadora: do septo à base do papilar anterior
MODF=FAR(); ab=PAPS['ant']['base']; s0=ray(rv1,(ab+PAPS['ant']['tip'])/2+V(3,5,-2),V(.05,.35,-1),60)+V(0,.4,-1.2)
MB=curve([s0,(s0*.6+ab*.4)+V(-1.5,1.5,0),(s0*.25+ab*.75)+V(-2.,1.,-1.5),ab+V(-2,1,-1.5)],6); chain(MODF,MB,2.3+.9*np.abs(np.linspace(-1,1,len(MB)))**2,1.); say('banda',s0.round(0),ab.round(0))
TR=np.minimum(TRAB,PEC); solid=smin(solid,smax(TR,out+.6,1.),1.5); PM=np.minimum(PAPF,MODF); solid=smin(solid,smax(PM,out+.8,1.),2.4)
# ondulação muito leve do músculo
def noise(s,a,seed):
    q=np.random.default_rng(seed); o=np.zeros(N,np.float32)
    for _ in range(9):
        k=un(q.normal(size=3))*2*np.pi/s*q.uniform(.7,1.4); o+=np.sin(k[0]*X+k[1]*Y+k[2]*Zz+q.uniform(0,6.3))
    return o*a/3
vw=np.clip((np.minimum(la2,ra2)-np.minimum(lv1,rv1))/6,0,1); solid=solid+noise(9,.22,1)*vw+noise(4.4,.10,2)*vw
pickle.dump(dict(VAL=VAL,PAPS={k:{a:b for a,b in v.items() if a!='G'} for k,v in PAPS.items()},MB=MB,CR=CRISTA,e_m=e_m,f_m=f_m),open('pecas.pkl','wb'))
np.savez('paps.npz',**{k:v['G'] for k,v in PAPS.items()}); say('detalhes')
