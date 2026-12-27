"""Bouwt het lichaam en de kleren van de zombie (maten in dm, y omhoog, z naar voren)."""
import numpy as np,json,mh
from scipy.ndimage import gaussian_filter,gaussian_filter1d,maximum_filter1d
from scipy.spatial import cKDTree
from headfit import v1,vt,G,toPhoto,hy
rng=np.random.default_rng(4)
V=v1.copy()
sk=json.load(open(mh.D+'rigs/default.mhskel'));wj=json.load(open(mh.D+'rigs/default_weights.mhw'))['weights']
bones=sk['bones'];J=lambda b,e='head':V[sk['joints'][bones[b][e]]].mean(0)
# ---- vingers tot een klauw krommen ----
names=list(bones);bi={b:i for i,b in enumerate(names)}
WM=np.zeros((len(V),len(names)))
for b,l in wj.items():
    if l:a=np.array(l);WM[a[:,0].astype(int),bi[b]]=a[:,1]
s=WM.sum(1,keepdims=True);WM/=np.where(s>0,s,1)
def rot(ax,a):
    ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
jh={b:J(b) for b in names};M={b:np.eye(4) for b in names}
for S,sg in(('L',1),('R',-1)):
    w=jh['wrist.'+S];n=np.cross(jh['finger2-1.'+S]-w,jh['finger5-1.'+S]-w)*sg;n/=np.linalg.norm(n)   # handrug/palm
    for k,cur in zip(range(1,6),[(.15,.35,.5),(.25,.75,.6),(.35,.85,.65),(.45,.95,.7),(.5,1.05,.7)]):
        for j in range(1,4):
            b=f'finger{k}-{j}.{S}';d=J(b,'tail')-jh[b];ax=np.cross(d,n)
            if k==1:ax=np.cross(d,jh['finger3-1.'+S]-jh['finger1-1.'+S]);ax=-ax if 0 else ax
            a=cur[j-1]*(1 if S=='L' else .8)*(-1 if k>1 else 1);R=np.eye(4);R[:3,:3]=rot(ax,a*CURL if (CURL:=1) else 0);T=np.eye(4);T[:3,3]=jh[b];Ti=np.eye(4);Ti[:3,3]=-jh[b]
            p=bones[b]['parent'];M[b]=M.get(p,np.eye(4))@T@R@Ti
MM=np.stack([M[b] for b in names]);A=np.einsum('vb,bij->vij',WM,MM);A[s[:,0]==0]=np.eye(4)
V=np.einsum('vij,vj->vi',A,np.c_[V,np.ones(len(V))])[:,:3]
# ---- eigen, klein skelet ----
B=['hips','spine','chest','neck','head','jaw','clavL','armL','foreL','handL','fingL','clavR','armR','foreR','handR','fingR','thighL','shinL','footL','thighR','shinR','footR','hairL','hairR','hairB']
PAR=dict(spine='hips',chest='spine',neck='chest',head='neck',jaw='head',thighL='hips',shinL='thighL',footL='shinL',thighR='hips',shinR='thighR',footR='shinR',hairL='head',hairR='head',hairB='head')
for S in 'LR':PAR.update({'clav'+S:'chest','arm'+S:'clav'+S,'fore'+S:'arm'+S,'hand'+S:'fore'+S,'fing'+S:'hand'+S})
B_=lambda n:B.index(n)
def anc(b):
    while b:yield b;b=bones[b]['parent']
def cls(b):
    S=b[-1] if b[-2:] in('.L','.R') else ''
    for a in anc(b):
        r=a.split('.')[0]
        if r=='jaw':return'jaw'
        if r=='head':return'head'
        if r.startswith('neck'):return'neck'
        if r.startswith('finger') and not r.startswith('finger1'):return'fing'+S
        if r=='wrist':return'hand'+S
        if r.startswith('lowerarm'):return'fore'+S
        if r.startswith('upperarm'):return'arm'+S
        if r in('shoulder01','clavicle'):return'clav'+S
        if r in('foot',):return'foot'+S
        if r.startswith('lowerleg'):return'shin'+S
        if r.startswith('upperleg'):return'thigh'+S
        if r in('spine01','spine02'):return'chest'
        if r in('spine03','spine04'):return'spine'
        if r in('spine05','root','pelvis'):return'hips'
W0=np.zeros((len(V),len(B)))
for i,b in enumerate(names):W0[:,B_(cls(b))]+=WM[:,i]
JP=dict(hips=[0,1.15,0],spine=J('spine04'),chest=J('spine02'),neck=J('neck01'),head=J('head'),jaw=J('jaw'))
for S in 'LR':JP.update({'clav'+S:J('clavicle.'+S),'arm'+S:J('upperarm01.'+S),'fore'+S:J('lowerarm01.'+S),'hand'+S:J('wrist.'+S),'fing'+S:J('finger3-1.'+S),'thigh'+S:J('upperleg01.'+S),'shin'+S:J('lowerleg01.'+S),'foot'+S:J('foot.'+S)})
hc=JP['head']
JP.update(hairL=[.75,7.75,.55],hairR=[-.75,7.75,.55],hairB=[0,7.6,-.55]);JP={k:np.array(x,float) for k,x in JP.items()}
fb,fbt=mh.tri(G['body']);body=np.unique(fb)
tree=cKDTree(V[body])
def bodyW(p,allow=None,k=10):
    d,i=tree.query(p,k=k);w=1/(d+.05)**2;w/=w.sum(1,keepdims=True)
    o=(W0[body[i]]*w[...,None]).sum(1)
    if allow is not None:
        m=np.zeros(len(B));m[[B_(a) for a in allow]]=1;o=o*m;z=o.sum(1)<1e-3;o[z,B_(allow[0])]=1
    return o/o.sum(1,keepdims=True)
armw=W0[:,[B_(x+S) for S in'LR' for x in('arm','fore','hand','fing')]].sum(1)
headw=W0[:,[B_('head'),B_('jaw')]].sum(1)
parts=[]
def grid(P,rect,name,wrap=False,flip=False,uv=None,W=None):
    """P: (nv,nu,3); rij 0 = v 0. rect in atlaspixels x0,y0,w,h"""
    nv,nu=P.shape[:2];i=np.arange(nv*nu).reshape(nv,nu);a,b,c,d=i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,1:].ravel(),i[1:,:-1].ravel()
    F=np.concatenate([np.stack([a,b,c],1),np.stack([a,c,d],1)]);F=F[:,::-1] if flip else F
    U,Vv=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv)) if uv is None else uv
    x,y,w,h=rect;q=3
    t=np.stack([x+q+U*(w-2*q),y+q+(1-Vv)*(h-2*q)],-1).reshape(-1,2)
    N=mh.normals(P.reshape(-1,3),F).reshape(nv,nu,3)
    if wrap:n=N[:,0]+N[:,-1];n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;N[:,0]=N[:,-1]=n
    parts.append(dict(name=name,V=P.reshape(-1,3),F=F,T=t,N=N.reshape(-1,3),W=W.reshape(-1,len(B)),rect=rect));return parts[-1]
def fill(R,wrap=True):
    m=np.isfinite(R)&(R>0);X=np.where(m,R,0.);W_=m.astype(float);out=X.copy()
    for s in(1,2,4,8,16):
        md=('nearest','wrap' if wrap else 'nearest');a=gaussian_filter(X,s,mode=md);b=gaussian_filter(W_,s,mode=md);bad=~m&(b>1e-3);out[bad]=a[bad]/b[bad];m=m|bad
    return out
def noise(shape,sc,wrapu=True):
    n=gaussian_filter(rng.standard_normal(shape),sc,mode=('nearest','wrap' if wrapu else 'nearest'));return n/(n.std()+1e-9)
# ---- romp ----
torso=fb[(armw[fb].max(1)<.55)&(headw[fb].max(1)<.5)]
ys=np.linspace(-1,7,40);zc=[]
for y in ys:
    a=V[body];a=a[(abs(a[:,1]-max(y,.6))<.25)&(abs(a[:,0])<.6)&(armw[body]<.3)];zc.append((a[:,2].min()+a[:,2].max())/2)
zc=gaussian_filter1d(zc,2);Zc=lambda y:np.interp(y,ys,zc)
Y1=4.7;VB=.62;HEM=-.45;ELM=np.radians(63)
def torsoDirs(u,v):
    y=HEM+(Y1-HEM)*np.minimum(v/VB,1);el=np.clip((v-VB)/(1-VB),0,1)*ELM
    O=np.stack([0*u,y,Zc(y)],-1);D=np.stack([np.sin(u)*np.cos(el),np.sin(el),np.cos(u)*np.cos(el)],-1);return O,D
NU,NV=145,90
U,Vv=np.meshgrid(np.linspace(0,2*np.pi,NU)[:-1],np.linspace(0,1,NV))
O,D=torsoDirs(U,Vv);R=mh.rays(V,torso,O.reshape(-1,3),D.reshape(-1,3),4).reshape(U.shape);R[R<0]=np.nan
R=fill(R);R0=gaussian_filter(R,(1.2,1.5),mode=('nearest','wrap'))
Rm=maximum_filter1d(R0,17,axis=1,mode='wrap');Rj=.35*R0+.65*np.minimum(Rm,R0+.45)
hang=np.clip((.33-Vv)/.33,0,1);Rw=Rj[NV//3][None];Rj=np.where(Vv<.33,np.maximum(Rj,Rw*(.97+.06*hang)),Rj)   # onder de taille valt de stof recht naar beneden
Rj=gaussian_filter(Rj,(2,2.5),mode=('nearest','wrap'))
from scipy.interpolate import RegularGridInterpolator
def ringf(R):
    uu=np.linspace(0,2*np.pi,NU);X=np.concatenate([R,R[:,:1]],1);I=RegularGridInterpolator((np.linspace(0,1,NV),uu),X,bounds_error=False,fill_value=None)
    return lambda u,v:I(np.stack([np.clip(v,0,1),np.mod(u,2*np.pi)],-1))
fj=ringf(Rj);f0=ringf(R0)
def onT(f,u,v,off):
    O,D=torsoDirs(u,v);return O+D*(f(u,v)+off)[...,None]
TW=['hips','spine','chest','neck','clavL','clavR','armL','armR','thighL','thighR']
def torsoW(p):
    w=bodyW(p,TW);t=np.clip((.9-p[:,1])/1.3,0,1)*.45   # panden volgen half de heup, half het been
    side=np.clip(p[:,0]/.8+.5,0,1);h=np.zeros_like(w);h[:,B_('hips')]=1-t;h[:,B_('thighL')]=t*side;h[:,B_('thighR')]=t*(1-side)
    k=np.clip((1.6-p[:,1])/.8,0,1)[:,None];w=w*(1-k)+h*k
    return w
def smoothW(w,sh,s=1.5,wrap=False):
    w=gaussian_filter(w.reshape(*sh,-1),(s,s,0),mode=('nearest','wrap' if wrap else 'nearest','nearest'));return (w/w.sum(-1,keepdims=True)).reshape(-1,len(B))
gap=lambda v:np.radians(np.interp(v,[0,.12,.36,.5,.7,.9,1],[24,17,11,19,27,31,36]))
nu,nv=84,52
s,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv));g=gap(v);u=g+s*(2*np.pi-2*g)
rag=np.interp(np.linspace(0,1,nu),np.linspace(0,1,41),rng.uniform(-.012,.012,41)+np.where(rng.random(41)<.14,.03,0));v2=v+rag*np.clip(1-v*10,0,1)
wr=noise((nv,nu),(5,2.2),False)*.035+noise((nv,nu),(1.6,4),False)*.03*np.exp(-((v-.36)/.12)**2)+.07*np.sin(u*7+noise((nv,nu),9,False))*np.clip(.3-v,0,1)*2
P=onT(fj,u,v2,.27+wr+.12*np.clip(.25-v,0,1)*2);P[...,2]+=.25*np.clip(.35-v,0,1)*np.exp(-((s-0)/.12)**2)+.25*np.clip(.35-v,0,1)*np.exp(-((s-1)/.12)**2)
RECT=dict(head=(0,0,1024,1024),jacket=(1024,0,1024,720),cap=(1024,720,640,200),capbrim=(1664,720,384,100),lapelL=(1664,820,192,204),lapelR=(1856,820,192,204),collar=(1024,920,640,104),
 sleeveL=(0,1024,420,560),sleeveR=(420,1024,420,560),legL=(840,1024,360,720),legR=(1200,1024,360,720),shirt=(1560,1024,488,560),handL=(0,1584,300,300),handR=(300,1584,300,300),
 shoeL=(1560,1584,244,240),shoeR=(1804,1584,244,240),hair=(600,1584,140,460),teethU=(0,1884,200,100),teethL=(200,1884,200,100),eyeL=(400,1884,90,90),eyeR=(490,1884,90,90),flesh=(740,1744,100,100),flap=(860,1760,160,90),panel=(1040,1760,500,280))
grid(P,RECT['jacket'],'jacket',W=smoothW(torsoW(P.reshape(-1,3)),(nv,nu)))
# revers en kraag
for S,sg in(('L',1),('R',-1)):
    t,v=np.meshgrid(np.linspace(0,1,8),np.linspace(.37,.95,30));q=(v-.37)/.58
    w=.02+.92*np.minimum(q/.72,1)**.8*np.where(q>.80,np.where(q<.86,.62,.8),1)
    u=gap(v)+t*w/np.maximum(fj(gap(v),v)*np.cos(np.clip((v-VB)/(1-VB),0,1)*ELM),.5)
    off=.30+.10*np.sin(np.pi*np.minimum(t*1.0,1)*.62)+wr.mean()
    P=onT(fj,sg*u,v,off+.02);grid(P,RECT['lapel'+S],'lapel',flip=sg<0,W=smoothW(torsoW(P.reshape(-1,3)),(30,8)))
t,s=np.meshgrid(np.linspace(0,1,48),np.linspace(0,1,7));g=np.radians(33);u=g+t*(2*np.pi-2*g);vv=1.0-.12*(1-s);P=onT(fj,u,vv,.38+0*s)
back=np.clip(-np.cos(u)*.7+.5,0,1);P[...,1]+=(.05+.32*back)*s**1.5;P[...,0]*=1-.0*s
grid(P,RECT['collar'],'collar',W=smoothW(torsoW(P.reshape(-1,3)),(7,48)))
# klepjes van de zakken
for sg in(1,-1):
    a,b=np.meshgrid(np.linspace(0,1,8),np.linspace(0,1,4));u=sg*np.radians(42+38*a);v=.255+.075*b;P=onT(fj,u,v,.33+.05*(1-b)+wr.mean());grid(P,RECT['flap'],'flap',flip=sg<0,W=torsoW(P.reshape(-1,3)))
# shirt
nu,nv=44,48
s,v=np.meshgrid(np.linspace(-1,1,nu),np.linspace(0,1,nv));u=s*np.radians(np.interp(v,[0,.5,1],[62,62,95]))
vs=.10+.88*v;neck=np.interp(abs(s),[0,.35,1],[.045,.02,0]);vs=vs-neck*np.clip(v*4-3,0,1)
R1=gaussian_filter(np.maximum(R0,gaussian_filter(R0,(5,6),mode=('nearest','wrap'))),(1.5,2.5),mode=('nearest','wrap'));fs=ringf(R1)
fold=noise((nv,nu),(4,1.6),False)*.025+.05*np.sin(s*9+v*5+noise((nv,nu),8,False)*1.2)*np.clip(1-v*1.1,0,1)
P=onT(fs,u,vs,.10+fold);grid(P,RECT['shirt'],'shirt',W=smoothW(torsoW(P.reshape(-1,3)),(nv,nu)))
# ---- buizen: mouwen, broekspijpen ----
def tube(path,ts,tris,maxd,nu,ref,off,sm=(1.2,1.5),mx=9):
    path=np.array(path);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path,axis=0),axis=1))];t=np.array(ts)*L[-1]
    ex=np.vstack([path[0]-(path[1]-path[0]),path,path[-1]+(path[-1]-path[-2])]);Le=np.r_[-L[1],L,L[-1]+(L[-1]-L[-2])]
    fine=np.linspace(t[0]-.5,t[-1]+.5,200);C=np.stack([np.interp(fine,Le,ex[:,k]) for k in range(3)],1);C=gaussian_filter1d(C,7,axis=0,mode='nearest')
    c=np.stack([np.interp(t,fine,C[:,k]) for k in range(3)],1);d=np.stack([np.interp(t,fine,np.gradient(C[:,k])) for k in range(3)],1);d/=np.linalg.norm(d,axis=1,keepdims=True)
    e1=ref-(d@ref)[:,None]*d;e1/=np.linalg.norm(e1,axis=1,keepdims=True);e2=np.cross(d,e1)
    a=np.linspace(0,2*np.pi,nu)[:-1];D=np.cos(a)[None,:,None]*e1[:,None]+np.sin(a)[None,:,None]*e2[:,None];Or=np.repeat(c[:,None],nu-1,1)
    R=mh.rays(V,tris,Or.reshape(-1,3),D.reshape(-1,3),maxd).reshape(len(t),nu-1);R[R<0]=np.nan;R=fill(R);Rm=maximum_filter1d(R,mx,axis=1,mode='wrap');R=gaussian_filter(.5*R+.5*np.minimum(Rm,R+.2),sm,mode=('nearest','wrap'))
    R=R+off(np.array(ts)[:,None],a[None]);P=Or+D*R[...,None];return np.concatenate([P,P[:,:1]],1)
for S,sg in(('L',1),('R',-1)):
    arm=fb[(W0[fb][...,[B_(x+S) for x in('arm','fore','clav')]].sum(-1).min(1)>.35)]
    ts=np.linspace(-.02,.965,40);nu=29;nz=noise((40,nu-1),(1.3,3))
    el=lambda t:np.exp(-((t-.50)/.11)**2)
    cuff=noise((1,nu-1),(0.1,1.2))*.05
    f=lambda t,a:.26+.10*t+nz*(.022+.03*el(t))+.022*np.sin(t*62+a*1.0+nz*.5)*el(t)
    sh=JP['arm'+S]+np.array([-.28*sg,.28,0]);P=tube([sh,JP['fore'+S],JP['hand'+S]],ts,arm,1.05,nu,np.array([0,0,-1.]),f)
    P[-1]+=(P[-1]-P[-2])*np.r_[cuff[0],cuff[0][:1]][:,None]*6
    w=bodyW(P.reshape(-1,3),['clav'+S,'arm'+S,'fore'+S,'chest'],16);grid(P,RECT['sleeve'+S],'sleeve',wrap=True,W=smoothW(w,(40,nu),1.6))
    leg=fb[(W0[fb][...,[B_('thigh'+S),B_('shin'+S),B_('hips')]].sum(-1).min(1)>.4)&((V[fb][...,0]*sg).min(1)>-.12)]
    nv=44;ts=np.linspace(-.07,.985,nv);nz=noise((nv,nu-1),(1.5,2.6))
    kn=lambda t:np.exp(-((t-.48)/.07)**2)+1.3*np.exp(-((t-.95)/.08)**2)
    f=lambda t,a:.10+.22*np.clip(t*1.4-.3,0,1)+nz*(.02+.05*kn(t))+.05*np.sin(t*95+nz)*kn(t)*.8
    P=tube([[sg*.98,1.0,.02],JP['shin'+S]+[0,0,-.02],JP['foot'+S]],ts,leg,1.6,nu,np.array([0,0,-1.]),f)
    w=bodyW(P.reshape(-1,3),['hips','thigh'+S,'shin'+S],16);grid(P,RECT['leg'+S],'leg',wrap=True,W=smoothW(w,(nv,nu),1.6))
    # schoen
    ft=fb[(W0[fb][...,[B_('foot'+S),B_('shin'+S)]].sum(-1).min(1)>.4)&(V[fb][...,1].max(1)<-6.5)];x=JP['foot'+S][0];fv=V[np.unique(ft)];z0,z1=fv[:,2].min(),fv[:,2].max();toe=fv[fv[:,2]>z1-.6].mean(0)
    sg_=lambda t,a:.10+0*t*a
    P=tube([[x,-7.85,z0+.12],[(x+toe[0])/2,-7.9,(z0+z1)/2],[toe[0],-7.98,z1-.05]],np.linspace(0,1,24),ft,1.15,25,np.array([0,1.,0]),sg_,(1.5,1.5),5)
    c=P[:,:-1].mean(1,keepdims=True);e=np.linspace(0,1,24)[:,None,None];k=np.sqrt(np.clip(1-np.clip((e-.86)/.14,0,1)**2.5,0,1))*np.sqrt(np.clip(1-np.clip((.1-e)/.1,0,1)**2.5,0,1));P=c+(P-c)*np.maximum(k,.02)
    P[...,2]=z0-.15+(P[...,2]-P[...,2].min())/(np.ptp(P[...,2]))*(z1-z0+.45);P[...,1]=np.maximum(P[...,1],-8.33)
    grid(P,RECT['shoe'+S],'shoe',wrap=True,W=np.tile(np.eye(len(B))[B_('foot'+S)],(24*25,1)))
# ---- hoofd en handen uit het lichaam ----
def sub(tris,tt,uvf,name,W):
    key=np.stack([tris.ravel(),tt.ravel()],1);uq,inv=np.unique(key,axis=0,return_inverse=True);n=mh.normals(V,ALLF)
    parts.append(dict(name=name,V=V[uq[:,0]],F=inv.reshape(-1,3),T=uvf(vt[uq[:,1]] if tt is not None else None,uq[:,0]),N=n[uq[:,0]],W=W[uq[:,0]],src=uq[:,0]))
ALLF=fb;tuv=vt[fbt].mean(1);cen=V[fb].mean(1)
def warp1(x,c,h,g=.62):s=(x-c)/h;return .5+.5*np.sign(s)*np.abs(np.clip(s,-1,1))**g
def huv(t,i):
    x,y,w,h=RECT['head'];a=(t[:,0]-.638)/(.996-.638);b=warp1(1-t[:,1],.515,.36);return np.stack([x+4+b*(w-8),y+4+a*(h-8)],1)   # b: links-rechts, a: boven-onder
top=(cen[:,1]>5.75)&(abs(cen[:,0])<1.25)&(armw[fb].max(1)<.2)
skin=top&(tuv[:,0]>.64)&(1-tuv[:,1]>.17)&(1-tuv[:,1]<.86);inner=(cen[:,1]>6.5)&(abs(cen[:,0])<1.0)&~((tuv[:,0]>.64)&(1-tuv[:,1]>.17)&(1-tuv[:,1]<.86))&(1-tuv[:,1]>.3)
neckf=top&~skin&~inner
Wh=W0.copy()
sub(fb[skin],fbt[skin],huv,'head',Wh)
fl=lambda t,i:np.array(RECT['flesh'][:2])+50+0*V[i][:,:2]
sub(fb[inner],fbt[inner],fl,'flesh',Wh)
# hals onder de kin loopt in de lichaamsvlakken door: eigen vlakke projectie rondom
if neckf.any():
    def nuv(t,i):
        x,y,w,h=RECT['panel'];p=V[i];a=np.arctan2(p[:,0],p[:,2]-.1);return np.stack([x+4+(a/np.pi*.5+.5)*(w-8),y+4+np.clip((7.6-p[:,1])/2.0,0,1)*(h-8)],1)
    tr=fb[neckf];p=V[tr];an=np.arctan2(p[...,0],p[...,2]-.1);ok=np.ptp(an,axis=1)<np.pi;sub(tr[ok],fbt[neckf][ok],nuv,'neck',Wh)
for S,sg in(('L',1),('R',-1)):
    m=(W0[fb][...,[B_('hand'+S),B_('fing'+S)]].sum(-1).max(1)>.02)&(1-tuv[:,1]>.79);tt=vt[fbt[m]].reshape(-1,2);lo,hi=tt.min(0),tt.max(0)
    def hu(t,i,S=S,lo=lo,hi=hi):
        x,y,w,h=RECT['hand'+S];q=(t-lo)/(hi-lo);return np.stack([x+4+q[:,0]*(w-8),y+4+(1-q[:,1])*(h-8)],1)
    sub(fb[m],fbt[m],hu,'hand'+S,W0)
    m2=(W0[fb][...,[B_('hand'+S),B_('fing'+S)]].sum(-1).max(1)>.02)&~(1-tuv[:,1]>.79)|((W0[fb][...,B_('fore'+S)].min(1)>.3)&(W0[fb][...,B_('hand'+S)].max(1)>.01)&(1-tuv[:,1]<.79))
    x,y,w,h=RECT['hand'+S]
    if m2.any():sub(fb[m2],fbt[m2],lambda t,i:np.stack([np.full(len(i),RECT['flesh'][0]+20.),np.full(len(i),RECT['flesh'][1]+20.)],1),'wristflesh',W0)
def planar(name,rn,bone,wm=None):
    tr=mh.tri(G[name])[0];i=np.unique(tr);lo,hi=V[i].min(0),V[i].max(0);global ALLF;o=ALLF;ALLF=tr
    x,y,w,h=RECT[rn];W=np.tile(np.eye(len(B))[B_(bone)],(len(V),1))
    sub(tr,tr*0,lambda t,k:np.stack([x+4+(V[k][:,0]-lo[0])/(hi[0]-lo[0])*(w-8),y+4+(hi[1]-V[k][:,1])/(hi[1]-lo[1])*(h-8)],1),rn,W);parts[-1]['box']=(lo,hi);ALLF=o

from headfit import toMesh
def teeth(rn,bone,ya,yb_):
    # gebit: gebogen rij tanden, precies achter de lippen op de plek van de foto
    s,t=np.meshgrid(np.linspace(-1,1,57),np.linspace(0,1,6));fx=682+s*138;fy=ya+(yb_-ya)*t+s*14+(0 if bone=='jaw' else 0)*s
    q=toMesh(np.stack([fx/4+320,fy/4+70],-1).reshape(-1,2)).reshape(6,57,2);lz=ZL-.05-.50*np.abs(s)**2.2+.035*np.abs(np.sin(s*np.pi*4.5))**.5+.05*np.sin(t*np.pi)*(1 if bone=='jaw' else 1)
    P=np.stack([q[...,0],q[...,1],lz],-1);x,y,w,h=RECT[rn];i=P.reshape(-1,3);lo,hi=i.min(0),i.max(0)
    grid(P[::-1],RECT[rn],rn,W=np.tile(np.eye(len(B))[B_(bone)],(57*6,1)));e=parts[-1];v=e['V'];e['T']=np.stack([x+4+(v[:,0]-lo[0])/(hi[0]-lo[0])*(w-8),y+4+(hi[1]-v[:,1])/(hi[1]-lo[1])*(h-8)],1);e['box']=(lo,hi)
_m=(abs(V[:,0]-toMesh(np.array([[685/4+320,1100/4+70]]))[0,0])<.08)&(abs(V[:,1]-toMesh(np.array([[685/4+320,1105/4+70]]))[0,1])<.08)&(np.arange(len(V))<13380);ZL=V[_m][:,2].max();print('lip z',ZL)
teeth('teethU','head',955,1034);teeth('teethL','jaw',1036,1108)
planar('helper-l-eye','eyeL','head');planar('helper-r-eye','eyeR','head')
tr=mh.tri(G['helper-tongue'])[0];ALLF=tr;sub(tr,tr*0,fl,'flesh',np.tile(np.eye(len(B))[B_('jaw')],(len(V),1)));ALLF=fb
# ---- pet ----
# rand: volgt het voorhoofd, voorkant hoog, achterkant laag
hd=fb[headw[fb].min(1)>.5];a=np.linspace(np.pi,3*np.pi,65)
yb=lambda a:8.50+.16*np.cos(a)-.05*np.sin(a)      # band
def headR(a,y):
    O=np.stack([0*a,y,0*a+.42],-1);D=np.stack([np.sin(a),0*a,np.cos(a)],-1);r=mh.rays(V,hd,O.reshape(-1,3),D.reshape(-1,3),2).reshape(a.shape);return r
rb=gaussian_filter1d(np.minimum(headR(a[:-1],yb(a[:-1])),1.15),2,mode='wrap');rb=np.r_[rb,rb[0]]
prof=np.array([[-.10,-.02],[.0,.0],[.10,.05],[.30,.05],[.47,.24],[.50,.42],[.40,.60],[.22,.76],[-.08,.90],[-.45,.98],[-.8,1.01],[-1.,1.02]]);tt=np.linspace(0,1,len(prof));tq=np.linspace(0,1,22);pr=gaussian_filter1d(np.interp(tq,tt,prof[:,0]),.7,mode='nearest');ph=gaussian_filter1d(np.interp(tq,tt,prof[:,1]),.7,mode='nearest')
AA,_=np.meshgrid(a,tq);cap=[]
nzc=noise((22,64),(2,4));nzc=np.c_[nzc,nzc[:,:1]]*.035
for k in range(22):
    puff=1+.45*np.clip(-np.sin(a),0,1)+.15*np.clip(-np.cos(a),0,1)-.25*np.clip(np.cos(a),0,1)     # pet hangt naar zijn rechterkant
    r=np.where(pr[k]>0,rb+.05+pr[k]*puff,(rb+.05)*(1+pr[k]));q=np.clip(tq[k]*4,0,1);r=r+nzc[k]*q*(1-np.clip(tq[k]*4-3,0,1))+.02*np.cos(a*8)*q*-1*(pr[k]>-.7)
    y=yb(a)*(1-tq[k]*.55)+8.52*tq[k]*.55+ph[k]*(1.0+.12*np.sin(a))-.20*np.clip(-np.sin(a),0,1)*q*np.clip(2.4-tq[k]*3,0,1)+.10*np.clip(np.cos(a),0,1)*q
    cap.append(np.stack([np.sin(a)*r,y,.42+np.cos(a)*r],-1))
P=np.array(cap);P[-1]=P[-1].mean(0)
WH=lambda n:np.tile(np.eye(len(B))[B_('head')],(n,1))
grid(P,RECT['cap'],'cap',wrap=True,W=WH(P.shape[0]*P.shape[1]))
s,t=np.meshgrid(np.linspace(-1,1,33),np.linspace(0,1,6));aa=s*np.radians(66);ri=np.interp(aa+2*np.pi,a,rb)
ext=.62*np.sqrt(np.clip(1-np.abs(s)**2.6,0,1));Pt=[]
for side in(0,1):
    r=ri+.03+t*ext;y=yb(aa)+.11-.38*t*(1-.2*np.abs(s))*np.sqrt(np.clip(1-np.abs(s)**3,0,1))-.10*(np.abs(s)**2)*t+(.06 if side==0 else -.0)*(1-t**6)
    Pt.append(np.stack([np.sin(aa)*r,y,.42+np.cos(aa)*r],-1))
P=np.concatenate([Pt[1],Pt[0][::-1]],0);grid(P,RECT['capbrim'],'brim',W=WH(P.shape[0]*P.shape[1]))
# knoopje
# ---- dreadlocks ----
JK=[p for p in parts if p['name'] in('jacket','sleeve','collar','lapel')];jv=np.vstack([p['V'] for p in JK]);jn=np.vstack([p['N'] for p in JK]);jt=cKDTree(jv)
hv=V[body][headw[body]>.5];hn=mh.normals(V,fb)[body][headw[body]>.5];ht=cKDTree(hv)
def dread(a0,a1,y0,y1,r,seed,out):
    R=np.random.default_rng(seed);n=21;t=np.linspace(0,1,n);y=y0+(y1-y0)*t**1.05
    a=a0+(a1-a0)*np.clip(t*2.2,0,1)**1.3;rad=np.interp(t,[0,.12,.3,1],[.92,1.12+out*.4,1.15+out,1.2+out]);x=np.sin(a)*rad;z=np.interp(t,[0,.4,1],[.42,.3,.25])+np.cos(a)*rad*np.interp(t,[0,.4,1],[1,1,1.05])
    p=np.stack([x,y,z],1);ph=R.uniform(0,6,4);fr=R.uniform(1.2,2.4,2)
    am=np.clip(t*3,0,1)*.09;p[:,0]+=am*np.sin(t*fr[0]*6+ph[0]);p[:,2]+=am*np.sin(t*fr[1]*6+ph[1])
    for it in range(14):
        for T,Vv,Nn,mg in((jt,jv,jn,r+.05),(ht,hv,hn,r*.6)):
            d,i=T.query(p,k=4);sd=((p[:,None]-Vv[i])*Nn[i]).sum(-1).mean(1);m=(d[:,0]<.9)&(sd<mg);p[m]+=Nn[i][m].mean(1)*(mg-sd[m])[:,None]*.8
        q=gaussian_filter1d(p,1.0,axis=0,mode='nearest');p[2:-1]=.5*p[2:-1]+.5*q[2:-1]
    p[:,1]=np.minimum(p[:,1],y0)
    d=np.gradient(p,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;rf=np.array([.3,.1,1.]);e1=rf-(d@rf)[:,None]*d;e1/=np.linalg.norm(e1,axis=1,keepdims=True);e2=np.cross(d,e1)
    m=6;an=np.linspace(0,2*np.pi,m);rr=r*(1+.16*np.sin(t*40+ph[2])+.12*np.sin(t*23+ph[3]))*np.interp(t,[0,.06,.85,1],[.8,1,.85,.18])
    P=p[:,None]+rr[:,None,None]*(np.cos(an)[None,:,None]*e1[:,None]+np.sin(an)[None,:,None]*e2[:,None])
    hb='hairL' if p[n//2,0]>.35 and abs(a0)<2.1 else 'hairR' if p[n//2,0]<-.35 and abs(a0)<2.1 else 'hairB'
    w=np.zeros((n,m,len(B)));k=np.clip((t-.04)/.3,0,1)[:,None];w[...,B_('head')]=1-k;w[...,B_(hb)]=k
    x0,y0_,ww,hh=RECT['hair'];sw=ww/4;c=R.integers(0,4);grid(P,(x0+c*sw,y0_,sw,hh),'hair',wrap=True,W=w,uv=(np.meshgrid(np.linspace(0,1,m),1-t)[0],np.meshgrid(np.linspace(0,1,m),1-t)[1]))
k=0
for sg in(1,-1):
    for j in range(14):                          # bossen voor de schouders
        q=j/13;dread(sg*np.radians(80+42*q+rng.uniform(-3,3)),sg*np.radians(34+44*q+rng.uniform(-5,5)),8.62-.25*q+rng.uniform(-.05,.05),rng.uniform(2.6,4.6)+(.6 if j%3==0 else 0),rng.uniform(.085,.135),100+k,.04+.16*(j%3));k+=1
for j in range(17):                              # achterop
    q=(j+.5)/17;an=np.radians(118+124*q);dread(an,np.radians(125+110*q),8.35+rng.uniform(-.1,.1),rng.uniform(3.4,5),rng.uniform(.10,.15),200+j,.05+.15*(j%2))
if __name__=='__main__':
    import cv2
    VV=[];FF=[];C=[];o=0;pal={}
    for p in parts:
        VV.append(p['V']);FF.append(p['F']+o);o+=len(p['V']);c=dict(jacket=(120,120,125),sleeve=(110,110,120),lapel=(150,150,150),collar=(150,150,150),shirt=(70,90,130),leg=(60,75,110),hair=(170,130,80),cap=(100,100,100),brim=(130,130,130),shoe=(90,60,40)).get(p['name'],(210,170,150));C.append(np.tile(c,(len(p['V']),1)).astype(float));print(p['name'],len(p['F']),end=' ')
    VV=np.vstack(VV);FF=np.vstack(FF);C=np.vstack(C);print('\ntris',len(FF),VV.min(0),VV.max(0))
    cv2.imwrite(mh.OUT+'g.png',np.hstack([mh.shade(VV,FF,640,1000,np.array([0,.4,0]),52,y,C) for y in(0,40,180)])[:,:,::-1])
    H=[mh.shade(V,fb,500,600,V[fb[W0[fb][...,B_('hand'+S)].min(1)>.5]].mean((0,1)),260,y) for S in 'LR' for y in(0,180)];cv2.imwrite(mh.OUT+'g3.png',np.hstack(H)[:,:,::-1])
    cv2.imwrite(mh.OUT+'g2.png',np.hstack([mh.shade(VV,FF,700,1000,np.array([0,6.7,0]),170,y,C) for y in(0,-45,120)])[:,:,::-1])
