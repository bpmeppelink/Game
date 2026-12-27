"""De vier zombies van buiten en die in de stoel in huis. Gebruikt lichaam, skelet en gereedschap van geo.py en tex.py, maar het
gezicht en de huid zijn helemaal verzonnen en berekend: er komt geen foto aan te pas.
   python3 buiten.py <terras1|terras2|terras3|trompet|stoel> [uitvoer zonder .glb]"""
import sys,os
os.environ.setdefault('ZOMBIE_REF','')
import types,numpy as np,cv2,json,struct,mh
from scipy.ndimage import gaussian_filter,gaussian_filter1d,map_coordinates
HERE=os.path.dirname(os.path.abspath(__file__));LOOK=sys.argv[1]
JEANS=((30,40,62),(88,104,130))
L=dict(
 terras1=dict(seed=11,body=(.62,.38,0,.35),face=[('head/head-rectangular',.5),('nose/nose-hump-incr',.6),('nose/nose-point-down',.4),('chin/chin-width-incr',.4),('cheek/{s}-cheek-volume-decr',.9),('cheek/{s}-cheek-bones-incr',.5),('mouth/mouth-laugh-lines-in',.7)],
   outer='jas',outc=(150,126,88),shirt=(92,84,72),sleeve=.965,jeans=JEANS,shoe=(120,66,42),sole=(150,140,125),hair=((20,18,17),(74,70,66)),style='kort',beard=.16,beardc=(44,38,34),lens=(1,0),skin=(150,130,116)),
 terras2=dict(seed=23,body=(.35,.65,0,.5),face=[('head/head-oval',.7),('nose/nose-scale-vert-decr',.4),('nose/nose-width2-incr',.5),('chin/chin-height-incr',.3),('forehead/forehead-scale-vert-incr',.4),('cheek/{s}-cheek-volume-decr',.4)],
   outer=None,shirt=(188,152,34),sleeve=.36,jeans=((26,32,46),(66,78,98)),shoe=(38,42,50),sole=(150,146,138),hair=((92,44,18),(196,116,58)),style='golf',beard=1,beardc=((78,30,12),(176,86,38)),lens=(0,0),skin=(166,130,116)),
 terras3=dict(seed=37,body=(.5,.5,0,.75),face=[('head/head-round',.6),('head/head-fat-incr',.3),('nose/nose-volume-incr',.4),('nose/nose-hump-decr',.3),('chin/chin-jaw-drop-incr',.4),('forehead/forehead-trans-forward',.3),('mouth/mouth-scale-horiz-incr',.4)],
   outer=None,shirt=(40,44,68),sleeve=.70,jeans=JEANS,shoe=(74,44,34),sole=(120,100,82),hair=None,style='kaal',beard=.10,beardc=(60,50,44),lens=(0,0),skin=(160,132,120)),
 trompet=dict(seed=53,body=(.42,.58,.45,.05),face=[('head/head-triangular',.5),('head/head-scale-vert-incr',.3),('nose/nose-point-width-decr',.4),('nose/nose-scale-depth-incr',.4),('cheek/{s}-cheek-volume-decr',1.),('cheek/{s}-cheek-bones-incr',.4),('chin/chin-prominent-incr',.4)],
   outer='vest',outc=(34,37,42),shirt=(186,150,62),sleeve=.80,jeans=((20,21,24),(58,60,64)),shoe=(40,34,30),sole=(60,54,48),hair=((104,72,40),(206,166,108)),style='warrig',beard=.45,beardc=((92,48,26),(160,98,58)),lens=(1,0),skin=(156,130,114)),
 stoel=dict(seed=74,body=(.55,.45,0,2.1),face=[('head/head-round',.5),('head/head-fat-incr',.8),('neck/neck-double-incr',.8),('neck/neck-scale-horiz-incr',.5),('nose/nose-width2-incr',.5),('nose/nose-volume-incr',.3),('chin/chin-width-incr',.5),('mouth/mouth-scale-horiz-incr',.3),('forehead/forehead-scale-vert-incr',.4),('eyes/{s}-eye-bag-incr',.7),
     ('cheek/{s}-cheek-volume-incr',.9),('stomach/stomach-pregnant-incr',.5),('torso/torso-scale-horiz-incr',.35),('hip/hip-scale-horiz-incr',.3),('stomach/stomach-tone-decr',.6),('armslegs/{s}-upperarm-fat-incr',.6),('armslegs/{s}-lowerarm-fat-incr',.5),('armslegs/{s}-upperleg-fat-incr',.3)],
   outer=None,shirt=(88,86,58),sleeve=.33,jeans=((44,40,34),(88,80,64)),shoe=(66,48,34),sole=(52,46,40),hair=None,style='kaal',beard=.12,beardc=(70,62,54),lens=None,buik=True,skin=(160,152,136)))[LOOK]
# ---- lichaam en gezicht ----
v,vt,G=mh.load();old,yng,thin,heavy=L['body'];av=1-thin
T=[('macrodetails/caucasian-male-old',old),('macrodetails/caucasian-male-young',yng)]
for a,w in(('old',old),('young',yng)):T+=[(f'macrodetails/universal-male-{a}-averagemuscle-minweight',w*thin),(f'macrodetails/universal-male-{a}-averagemuscle-averageweight',w*av*(1-heavy*.6)),(f'macrodetails/universal-male-{a}-averagemuscle-maxweight',w*av*heavy*.6)]
E_='expression/units/caucasian/'
T+=[(E_+'mouth-open',.62 if LOOK!='trompet' else .4),(E_+'mouth-upward-retraction',.45),(E_+'nose-compression',.6),(E_+'eyebrows-left-down',.6),(E_+'eyebrows-right-down',.6)]
for n,w in L['face']:T+=[(n.format(s=s),w) for s in(('l','r') if '{s}' in n else ('',))]
for n,w in T:mh.target(v,n,w)
f0_=np.unique(mh.tri(G['body'])[0])
if L.get('buik'):   # zware romp: buik en heupen verder naar buiten, het meest aan de voorkant
    y=v[:,1]-v[f0_][:,1].min()-8.21;x_,z_=v[:,0],v[:,2]-.1;g=np.exp(-((y-2.7)/1.75)**2)*np.clip((2.6-np.abs(x_))/.7,0,1);fr=np.clip(z_/(np.hypot(x_,z_)+.3)*.5+.5,0,1);k=1+g*(.24+.10*fr)
    v[:,0]=x_*(1+g*.36);v[:,2]=.1+z_*k+g*fr*.15
v[:,1]+=-8.33+.12-v[f0_][:,1].min();hy=v[f0_][:,1].max()-1.3
sys.modules['headfit']=types.SimpleNamespace(v1=v,vt=vt,G=G,toPhoto=None,hy=hy)
geo=open(HERE+'/geo.py').read();tex=open(HERE+'/tex.py').read();cut=lambda s,a,b:s[s.index(a):s.index(b,s.index(a))]
exec(geo[:geo.index('gap=lambda v')]);exec(cut(geo,'def tube(',"for S,sg in(('L',1)"));rng=np.random.default_rng(L['seed'])
RECT=dict(head=(0,0,1024,1024),outer=(1024,0,1024,720),lensL=(1024,724,190,190),lensR=(1218,724,190,190),frame=(1412,724,80,80),shirt=(1560,1024,488,560),collar=(1024,920,640,104),legL=(840,1024,360,720),legR=(1200,1024,360,720),
 handL=(0,1584,300,300),handR=(300,1584,300,300),shoeL=(1560,1584,244,240),shoeR=(1804,1584,244,240),hair=(600,1584,140,220),beard=(600,1804,140,220),teethU=(0,1884,200,100),teethL=(200,1884,200,100),eyeL=(400,1884,90,90),eyeR=(490,1884,90,90),flesh=(740,1744,100,100),panel=(1040,1760,500,280),neckband=(1500,724,520,60))
cutS=L['sleeve'];hs=int(560*np.clip(cutS+.02,.2,1)) if cutS<.95 else 560
for k,S in enumerate('LR'):RECT['sleeve'+S]=(420*k,1024,420,hs);RECT['arm'+S]=(420*k,1024+hs,420,560-hs)
Wb=lambda n,b:np.tile(np.eye(len(B))[B_(b)],(n,1))
# ---- kleren ----
def rags(n,am,p=.14):return np.interp(np.linspace(0,1,n),np.linspace(0,1,41),rng.uniform(-am,am,41)+np.where(rng.random(41)<p,am*2.5,0))
if L['outer']:
    vest=L['outer']=='vest';gap=lambda v:np.radians(np.interp(v,[0,.12,.36,.5,.7,.9,1],[30,25,22,26,30,34,42] if vest else [34,30,24,24,27,30,34]))
    nu,nv=84,52;s,vv=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv));g=gap(vv);u=g+s*(2*np.pi-2*g);v2=vv+rags(nu,.012)*np.clip(1-vv*10,0,1)
    wr=noise((nv,nu),(5,2.2),False)*.035+noise((nv,nu),(1.6,4),False)*.035*np.exp(-((vv-.36)/.14)**2)+.08*np.sin(u*7+noise((nv,nu),9,False))*np.clip(.3-vv,0,1)*2
    P=onT(fj,u,v2,.27+wr+.2*np.clip(.25-vv,0,1));P[...,2]+=.22*np.clip(.35-vv,0,1)*(np.exp(-(s/.12)**2)+np.exp(-((s-1)/.12)**2))
    grid(P,RECT['outer'],'jacket',W=smoothW(torsoW(P.reshape(-1,3)),(nv,nu)))
    t,s=np.meshgrid(np.linspace(0,1,56),np.linspace(0,1,8));g=np.radians(30 if not vest else 40);u=g+t*(2*np.pi-2*g)
    if vest:P=onT(fj,u,1.0-.02*(1-s),.27+.10*s);P[...,1]+=.10*s
    else:   # omgeslagen kraag met punten
        fall=np.clip((s-.4)/.6,0,1);pt=np.exp(-((t-.03)/.05)**2)+np.exp(-((t-.97)/.05)**2);P=onT(fj,u,1.0-.02-.0*s,.30+.36*fall+.05*np.sin(np.pi*s));P[...,1]+=.46*np.clip(s/.4,0,1)-fall*(.42+.42*pt)
    grid(P,RECT['collar'],'collar',W=smoothW(torsoW(P.reshape(-1,3)),(8,56)))
R1=gaussian_filter(np.maximum(R0,gaussian_filter(R0,(5,6),mode=('nearest','wrap'))),(1.5,2.5),mode=('nearest','wrap'));fs=ringf(R1 if L['outer'] else np.maximum(R1,.55*R1+.45*gaussian_filter(Rj,(3,4),mode=('nearest','wrap'))))
if L['outer']:
    nu,nv=44,48;s,vv=np.meshgrid(np.linspace(-1,1,nu),np.linspace(0,1,nv));u=s*np.radians(np.interp(vv,[0,.5,1],[66,66,95]));RS='shirt'
else:
    nu,nv=100,60;s,vv=np.meshgrid(np.linspace(-1,1,nu),np.linspace(0,1,nv));u=s*np.pi;RS='outer'
dip=np.interp(np.abs(u),[0,.5,1.4,np.pi],[.05,.03,.0,.0]);lo=.04+(.20*np.exp(-(np.abs(u)/1.0)**4)+.05 if L.get('buik') else 0*u)   # te kort shirt: kruipt aan de voorkant over de buik omhoog
vs=lo+(.99-lo)*vv-dip*np.clip(vv*5-4,0,1)+rags(nu,.010)*np.clip(1-vv*10,0,1)*(0 if L['outer'] else 1)
fold=noise((nv,nu),(4,1.8),False)*.028+.05*np.sin(u*6+vv*5+noise((nv,nu),8,False)*1.2)*np.clip(1-vv*1.1,0,1)
if not L['outer']:fold=fold+(.17 if L.get('buik') else .34)*np.clip((.36-vv)/.36,0,1)**.8;fold[:,-1]=fold[:,0]
P=onT(fs,u,vs,(.10 if L['outer'] else .13)+fold);grid(P,RECT[RS],'shirt',wrap=not L['outer'],W=smoothW(torsoW(P.reshape(-1,3)),(nv,nu)))
if L.get('buik'):   # blote buik onder het shirt uit, en de broeksband eronder
    s,vv=np.meshgrid(np.linspace(-1,1,72),np.linspace(0,1,26));u=s*np.pi;P=onT(f0,u,.12+.32*vv,.02+0*u);grid(P,RECT['shirt'],'buik',wrap=True,W=smoothW(torsoW(P.reshape(-1,3)),(26,72)))
    s,vv=np.meshgrid(np.linspace(-1,1,72),np.linspace(0,1,12));u=s*np.pi;P=onT(f0,u,.05+(.16-.05*np.exp(-(u/.9)**2))*vv,.10+.015*np.sin(u*9)*(1-vv)+.03*(vv>.72));grid(P,RECT['collar'],'band',wrap=True,W=smoothW(torsoW(P.reshape(-1,3)),(12,72)))
a=np.linspace(-1,1,60);t=np.linspace(0,2*np.pi,7);cc=onT(fs,a*np.pi,.99-np.interp(np.abs(a*np.pi),[0,.5,1.4,np.pi],[.05,.03,0,0]),.13+0*a);c0=cc.mean(0);rd=cc-c0;rd/=np.linalg.norm(rd,axis=1,keepdims=True)
P=cc[None]+(np.cos(t)[:,None,None]*rd[None]+np.sin(t)[:,None,None]*np.array([0,1.,0]))*np.array([.035,.075,.035]);grid(P,RECT['neckband'],'collar',W=smoothW(torsoW(P.reshape(-1,3)),(7,60)))   # boordje
for S,sg in(('L',1),('R',-1)):
    arm=fb[(W0[fb][...,[B_(x+S) for x in('arm','fore','clav','hand')]].sum(-1).min(1)>.35)];sh=JP['arm'+S]+np.array([-.28*sg,.28,0]);path=[sh,JP['fore'+S],JP['hand'+S]]
    n=int(40*cutS/.965*.75+10);ts=np.linspace(-.02,cutS,n);nu=29;nz=noise((n,nu-1),(1.3,3));el=lambda t:np.exp(-((t-.50)/.11)**2)+(1.2*np.exp(-((t-cutS+.06)/.06)**2) if cutS<.95 else 0)
    base=.26 if L['outer'] else .15;f=lambda t,a:-.20*np.clip((.07-t)/.09,0,1)**1.5+base+(.10 if L['outer'] else .16)*t+nz*(.022+.03*el(t))+.022*np.sin(t*62+a+nz*.5)*el(t)
    P=tube(path,ts,arm,1.05,nu,np.array([0,0,-1.]),f);cuff=noise((1,nu-1),(0.1,1.2))*.05;P[-1]+=(P[-1]-P[-2])*np.r_[cuff[0],cuff[0][:1]][:,None]*5
    grid(P,RECT['sleeve'+S],'sleeve',wrap=True,W=smoothW(bodyW(P.reshape(-1,3),['clav'+S,'arm'+S,'fore'+S,'chest'],16),(n,nu),1.6))
    if cutS<.95:   # blote onderarm
        ts=np.linspace(cutS-.10,1.0,22);P=tube(path,ts,arm,1.05,25,np.array([0,0,-1.]),lambda t,a:.004+0*t*a,(.6,.6),1);grid(P,RECT['arm'+S],'arm'+S,wrap=True,W=smoothW(bodyW(P.reshape(-1,3),['arm'+S,'fore'+S,'hand'+S],10),(22,25),1.))
    leg=fb[(W0[fb][...,[B_('thigh'+S),B_('shin'+S),B_('hips')]].sum(-1).min(1)>.4)&((V[fb][...,0]*sg).min(1)>-.12)];nu=29;nv=44;ts=np.linspace(-.07,.985,nv);nz=noise((nv,nu-1),(1.5,2.6));kn=lambda t:np.exp(-((t-.48)/.07)**2)+1.3*np.exp(-((t-.95)/.08)**2)
    P=tube([[sg*.98,1.0,.02],JP['shin'+S]+[0,0,-.02],JP['foot'+S]],ts,leg,1.6,nu,np.array([0,0,-1.]),lambda t,a:(.10 if L['outer'] else np.interp(t,[0,.2,.32],[.0,.03,.10]))+.20*np.clip(t*1.4-.3,0,1)+nz*(.02+.05*kn(t))+.04*np.sin(t*95+nz)*kn(t))
    grid(P,RECT['leg'+S],'leg',wrap=True,W=smoothW(bodyW(P.reshape(-1,3),['hips','thigh'+S,'shin'+S],16),(nv,nu),1.6))
    ft=fb[(W0[fb][...,[B_('foot'+S),B_('shin'+S)]].sum(-1).min(1)>.4)&(V[fb][...,1].max(1)<-6.5)];x=JP['foot'+S][0];fv=V[np.unique(ft)];z0,z1=fv[:,2].min(),fv[:,2].max();toe=fv[fv[:,2]>z1-.6].mean(0)
    P=tube([[x,-7.85,z0+.12],[(x+toe[0])/2,-7.9,(z0+z1)/2],[toe[0],-7.98,z1-.05]],np.linspace(0,1,24),ft,1.15,25,np.array([0,1.,0]),lambda t,a:.10+0*t*a,(1.5,1.5),5)
    c=P[:,:-1].mean(1,keepdims=True);e=np.linspace(0,1,24)[:,None,None];k=np.sqrt(np.clip(1-np.clip((e-.86)/.14,0,1)**2.5,0,1))*np.sqrt(np.clip(1-np.clip((.1-e)/.1,0,1)**2.5,0,1));P=c+(P-c)*np.maximum(k,.02)
    P[...,2]=z0-.15+(P[...,2]-P[...,2].min())/(np.ptp(P[...,2]))*(z1-z0+.45);P[...,1]=np.maximum(P[...,1],-8.33);grid(P,RECT['shoe'+S],'shoe',wrap=True,W=Wb(24*25,'foot'+S))
hands=cut(geo,'# ---- hoofd en handen uit het lichaam','\nfrom headfit import toMesh');wp='np.abs(np.clip(s,-1,1))**g';assert wp in hands
exec(hands.replace(wp,'(1-(1-np.abs(np.clip(s,-1,1)))**1.6)'))   # vloeiende verdeling: anders een naad midden op het voorhoofd
for k,rn,bn in(('helper-upper-teeth','teethU','head'),('helper-lower-teeth','teethL','jaw'),('helper-l-eye','eyeL','head'),('helper-r-eye','eyeR','head')):planar(k,rn,bn)
tr=mh.tri(G['helper-tongue'])[0];ALLF=tr;sub(tr,tr*0,fl,'flesh',Wb(len(V),'jaw'));ALLF=fb
# ---- herkenningspunten, haar en baard ----
eye=[V[np.unique(mh.tri(G[k])[0])] for k in('helper-l-eye','helper-r-eye')];EL,ER=eye[0].mean(0),eye[1].mean(0);EY=(EL[1]+ER[1])/2;EZ=eye[0][:,2].max()
tU,tL=[V[np.unique(mh.tri(G[k])[0])] for k in('helper-upper-teeth','helper-lower-teeth')]
hp=[p for p in parts if p['name']=='head'][0];fr=hp['V'];mid=np.abs(fr[:,0])<.05;MY=(tU[:,1].min()+tL[:,1].max())/2;MZ=fr[mid&(np.abs(fr[:,1]-MY)<.35)][:,2].max();up=(EY-MY)/.87   # verhouding t.o.v. het standaardhoofd
if LOOK=='trompet':print('mond',MY,MZ)
def mouthd(p):return np.hypot(p[...,0]/(.30*up),(p[...,1]-MY)/(.27*up if LOOK!='trompet' else .2*up))
ys_=lambda y:(y-EY)/up+8.03
def hairline(p,n=0):
    y=ys_(p[...,1]);z=p[...,2];top={'kort':0,'golf':-.03,'warrig':-.08,'kaal':0}[L['style']];ln=np.interp(z,[-.6,.15,.33,.62,.8,1.05,1.35],[7.15,7.2,7.62,8.12,8.28,8.52+top,8.68+top]);return y-ln+n
def beardm(p):
    y=ys_(p[...,1]);z=p[...,2];hi=np.interp(z,[.55,.68,.95,1.25,1.5],[8.0,7.9,7.45,7.42,7.46]);d=mouthd(p);m=np.minimum(np.minimum((hi-y)*6,(z-.55)*8),(d-1.12)*6);return np.clip(np.minimum(m,(y-6.66)*7),0,1)*(np.abs(p[...,0])<.86)
def tufts(n,mask,comb,Ln,wd,rect,lift):
    """losse plukjes haar: smalle strookjes die in een punt eindigen"""
    F=np.vstack([hp['F']]);A=hp['V'][F];ar=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1);i=rng.choice(len(F),n*6,p=ar/ar.sum());b=rng.dirichlet((1,1,1),n*6);p=(A[i]*b[...,None]).sum(1);N_=(hp['N'][F[i]]*b[...,None]).sum(1);N_/=np.linalg.norm(N_,axis=1,keepdims=True)+1e-9
    k=(rng.random(len(p))<mask(p))&(np.abs(p[:,0])<.88);p,N_=p[k][:n],N_[k][:n];m=len(p);d=comb(p,N_)+rng.normal(0,.28,(m,3));d-=N_*(d*N_).sum(1,keepdims=True);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9
    ln=Ln(p)*rng.uniform(.6,1.25,m);seg=4;t=np.linspace(0,1,seg);side=np.cross(d,N_);lf=lift*rng.uniform(.4,1.5,m);grav=np.array([0,-1.,0])
    VV=[];NN_=[];TT_=[];x,y,w,h=rect;uo=rng.uniform(0,w-22,m)
    for a in t:
        c=p-N_*.012+d*(ln*a)[:,None]+N_*(lf*ln*np.sin(a*1.9))[:,None]+grav*(ln*a*a*.18)[:,None];ww=(wd*(1-a**1.6)+.0015)*rng.uniform(.75,1.3,m)
        for s in(-1,1):VV.append(c+side*(s*ww)[:,None]);q=N_+side*s*.35+d*.15;NN_.append(q/np.linalg.norm(q,axis=1,keepdims=True));TT_.append(np.stack([x+uo+2+(s*.5+.5)*18,np.full(m,y+h-4-a*(h-8))],1))
    VV=np.stack(VV,1);NN_=np.stack(NN_,1);TT_=np.stack(TT_,1);fq=np.array([[2*j+q for q in o] for j in range(seg-1) for o in((0,1,3),(0,3,2))]);FF_=(np.arange(m)[:,None,None]*2*seg+fq[None]).reshape(-1,3)
    jw=np.clip((MY-.05-p[:,1])/.25,0,1)*np.clip((p[:,2]-.5)/.4,0,1);W=np.zeros((m,len(B)));W[:,B_('jaw')]=jw;W[:,B_('head')]=1-jw
    parts.append(dict(name='hair',V=VV.reshape(-1,3),F=FF_,T=TT_.reshape(-1,2),N=NN_.reshape(-1,3),W=np.repeat(W,2*seg,0),rect=rect))
st=L['style']
if L['hair']:
    n,ln,lift={'kort':(1500,.30,.32),'golf':(1700,.34,.5),'warrig':(1700,.42,.75)}[st]
    def comb(p,N_):
        top=np.clip((ys_(p[:,1])-8.35)/.4,0,1)[:,None];sw=np.stack([np.sin(p[:,1]*9+p[:,2]*5),np.cos(p[:,0]*8),np.sin(p[:,0]*7+p[:,2]*6)],1)*(.25 if st=='kort' else .8);back=np.array([.25,.15,-1.]) if st!='warrig' else np.array([.5,.5,.35]);return top*back+(1-top)*np.array([0,-.8,-.55])+sw*top
    tufts(n,lambda p:np.clip(hairline(p,rng.normal(0,.03,len(p)))*9,0,1),comb,lambda p:ln*(.42+.58*np.clip((ys_(p[:,1])-8.1)/.5,0,1)),.030,RECT['hair'],lift)
if L['beard']>.3:
    full=L['beard']==1;tufts(1500 if full else 900,beardm,lambda p,N_:np.array([0,-1.,.25])+np.stack([np.sin(p[:,1]*11)*.35,0*p[:,0],0*p[:,0]],1),lambda p:(.20+.16*np.clip((MY-p[:,1])/.4,0,1))*(1 if full else .42),.022 if full else .014,RECT['beard'],.45)
# ---- zonnebril ----
O_=np.stack(np.meshgrid(np.linspace(-.62,.62,25),np.linspace(EY-.2,EY+.22,9)),-1).reshape(-1,2);hz=mh.rays(V,fb[headw[fb].min(1)>.5],np.c_[O_,np.zeros(len(O_))],np.tile([0,0,1.],(len(O_),1)),3);curve=lambda x:-.42*np.abs(x)**2.2;Z0=np.max(np.where(np.abs(O_[:,0])<.13,0,hz-curve(O_[:,0])))+.035
ang=np.linspace(0,2*np.pi,33);sp=lambda a,p_:np.sign(a)*np.abs(a)**p_
def rim(c,r):   # c: midden, r: 0..1
    x=.262*up*sp(np.cos(ang),.72)*r;y=.185*up*sp(np.sin(ang),.78)*r;y=y-.02*(y<0)*0+.022*up*np.sign(c)*x/.262*(y>0);return np.stack([c+x,EY-.02+y,Z0+curve(c+x)],-1)
def pipe(P,r,rect,W,n=6):
    d=np.gradient(P,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;rf=np.array([.1,.2,1.]);e1=rf-(d@rf)[:,None]*d;e1/=np.linalg.norm(e1,axis=1,keepdims=True);e2=np.cross(d,e1);a=np.linspace(0,2*np.pi,n+1);r=np.broadcast_to(r,(len(P),))
    grid(P[:,None]+r[:,None,None]*(np.cos(a)[None,:,None]*e1[:,None]+np.sin(a)[None,:,None]*e2[:,None]),rect,'bril',wrap=True,W=Wb(len(P)*(n+1),'head'))
if L['lens']:
    for S,sg in(('L',1),('R',-1)):
        c=sg*.315*up;grid(np.stack([rim(c,r)+[0,0,.028*(1-r*r)] for r in(.001,.4,.75,1.)]),RECT['lens'+S],'lens',flip=True,W=Wb(4*33,'head'),uv=(.5+.5*np.outer([.001,.4,.75,1.],np.cos(ang)),.5+.5*np.outer([.001,.4,.75,1.],np.sin(ang))))
        q=rim(c,1.);pipe(np.vstack([q,q[1:2]]),.024*up,RECT['frame'],None);x1=c+sg*.262*up
        zt=Z0+curve(x1)-.06;zs=zt-(zt-.40)*np.array([.25,.5,.75,1.]);side=[max(abs(x1)+.05,mh.rays(V,fb[headw[fb].min(1)>.5],np.array([[0,EY+.09*up,z]]),np.array([[sg*1.,0,0]]),3)[0]+.035) for z in zs]
        pipe(np.array([[x1,EY+.10*up,Z0+curve(x1)],[x1+sg*.05,EY+.10*up,zt]]+[[sg*a,EY+.09*up,z] for a,z in zip(side,zs)]),.026*up,RECT['frame'],None)
    pipe(np.stack([np.linspace(-.075,.075,6)*up,EY+.05*up+.02*np.cos(np.linspace(-1.5,1.5,6)),np.full(6,Z0+.005)],1),.022*up,RECT['frame'],None)
# =================== verf ===================
S=2048;f32=np.float32;col=np.zeros((S,S,3),f32)+.1;hgt=np.zeros((S,S),f32);rgh=np.zeros((S,S),f32)+.9;px=np.full((S,S),1.,f32);rng=np.random.default_rng(L['seed']+1)
exec(cut(tex,'def G_(','# ---- colbert ----'))
mean=np.array(L['skin'],f32)/255
exec(cut(tex,'def bake(','def head():'))
solid=lambda r,c,ro:put(r,np.ones((RECT[r][3],RECT[r][2],3),f32)*lin(c),0*np.ones((RECT[r][3],RECT[r][2]),f32),np.full((RECT[r][3],RECT[r][2]),ro,f32),1.)
def jersey(h,w,c,k=.10):Y,X=np.mgrid[0:h,0:w].astype(f32);kn=.5+.5*np.sin(X*2*np.pi/3.1)*np.sin(Y*2*np.pi/3.6);return lin(c)*(1+k*fbm(h,w,50)+.10*(kn-.5)+.05*N(h,w,.8))[...,None],kn*.18+fbm(h,w,22,3)*1.6
def canvas(h,w,c):Y,X=np.mgrid[0:h,0:w].astype(f32);tw=.5+.5*np.sin((X+Y)*2*np.pi/3.4);wear=sm(.4,1.8,fbm(h,w,28));return np.clip(lin(c)*(.90+.12*tw+.05*N(h,w,.8)+.09*fbm(h,w,45)+.18*wear)[...,None],0,1),tw*.22+fbm(h,w,20,3)*2.0
def knit(h,w,c):
    Y,X=np.mgrid[0:h,0:w].astype(f32);wb=N(h,w,24)*1.2;m=np.mod(X+wb,7);V_=np.sin((Y+np.abs(m-3.5)*1.5)*2*np.pi/5);t=np.clip(1-np.abs(m-3.5)/3.5,0,1)**.5;q=t*(.6+.4*V_);return lin(c)*(.55+.75*q+.10*fbm(h,w,40)+.08*N(h,w,.8))[...,None],q*1.3+fbm(h,w,22,3)*1.5
def splat(c,t,ro,w,h,n,nb,lo=18,hi=34):
    for k in range(n):c,t,ro=blood(c,t,ro,rng.uniform(.05,.95)*w,rng.uniform(.08,.92)*h,rng.uniform(lo,hi))
    for k in range(nb):c,t,ro=blood(c,t,ro,rng.uniform(.05,.95)*w,rng.uniform(.05,.8)*h,rng.uniform(40,95),False)
    return c,t,ro
def garment(r,kind,c,n,nb,mm,fr=None,flip=False,seams=(),am=.8,small=1.):
    x,y,w,h=RECT[r];c,t=dict(jas=canvas,vest=knit,shirt=jersey)[kind](h,w,c);ro=np.full((h,w),.92,f32);X=np.mgrid[0:h,0:w][1].astype(f32)/w
    for q in seams:d=np.abs(X-q)*w;c=c*(1-.4*np.exp(-(d/1.6)**2)[...,None]);t=t-1.6*np.exp(-(d/2.2)**2)+.8*np.exp(-((d-7)/2)**2)
    c,t=grime(c,t,am,50,(58,46,32));c,t,ro=splat(c,t,ro,w,h,n,nb,18*small,34*small)
    if fr:c,t=frayed(c,t,fr)
    put(r,c,t,ro,mm)
    if flip:
        for a in(col,hgt,rgh):a[y:y+h,x:x+w]=a[y:y+h,x:x+w][::-1].copy()
o=L['outer']
if o:
    garment('outer',o,L['outc'],9,5,1.12,'b',seams=(.012,.27,.5,.73,.988));garment('shirt','shirt',L['shirt'],5,6,1.);garment('collar',o,L['outc'],0,2,1.3);garment('neckband','shirt',L['shirt'],0,1,1.2,am=.6)
    x,y,w,h=RECT['outer'];Y,X=np.mgrid[0:h,0:w].astype(f32)
    for q in(.18,.32,.46,.60,.74):   # knopen of drukkers langs de rand
        d=np.hypot(X-24,Y-(1-q)*h);m=sm(8,6.5,d);col[y:y+h,x:x+w]=mix(col[y:y+h,x:x+w],np.ones((h,w,3),f32)*lin((60,52,42) if o=='jas' else (16,16,18)),m);hgt[y:y+h,x:x+w]=hgt[y:y+h,x:x+w]*(1-m)+m*2.4;rgh[y:y+h,x:x+w]=rgh[y:y+h,x:x+w]*(1-m)+.4*m
else:garment('outer','shirt',L['shirt'],10,7,1.1,'b',seams=(.25,.75));garment('neckband','shirt',L['shirt'],0,1,1.2,am=.6)
for s_ in'LR':garment('sleeve'+s_,o or 'shirt',L['outc'] if o else L['shirt'],4 if hs>300 else 1,2,1.15,'b',flip=True)
# ---- spijkerbroek met kapotte knieën ----
def denim(r,sg):
    x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);tw=.5+.5*np.sin((X+Y)*2*np.pi/3.3);sl=cv2.GaussianBlur(rng.standard_normal((h,w)).astype(f32),(0,0),sigmaX=.6,sigmaY=9);sl/=sl.std();a_,b_=L['jeans'];c=mix(lin(a_),lin(b_),np.clip(.38+.25*(tw-.5)+.13*sl+.18*fbm(h,w,45),0,1));ro=np.full((h,w),.9,f32);t=tw*.2+fbm(h,w,22,3)*1.7
    fade=np.exp(-((Y/h-.35)/.22)**2)*np.exp(-((X/w-.5)/.17)**2);c=mix(c,c*1.35+.05,fade*.7)
    for q in(.25,.75):d=np.abs(X/w-q)*w;c=c*(1-.35*np.exp(-(d/1.6)**2)[...,None]);t=t-1.8*np.exp(-(d/2)**2)+np.exp(-((d-5)/2)**2)
    c,t=grime(c,t,.95,50,(64,50,32));c=mix(c,c*.4+lin((66,50,32))*.5,sm(.72,1,Y/h+N(h,w,20)*.05)*.85)
    for cx,cy,rx,ry in[(.5+.03*sg,.475,46,34),(.46,.30,20,9),(.56,.66,18,8)][:(3 if sg>0 else 2)]:   # gat: huid eronder, rafels van wit garen eroverheen
        n=fbm(h,w,10);d=np.hypot((X-cx*w)/rx,(Y-cy*h)/ry)+n*.14;k=sm(1.04,.94,d);sk=lin((150,112,98))*(1+.14*fbm(h,w,12))[...,None];raw=sm(.2,1.3,fbm(h,w,9)+.5-d*.4);sk=mix(sk,lin((96,20,15))*(1+.25*fbm(h,w,4))[...,None],raw);sk=sk*(1-.55*sm(.55,1.,d))[...,None]
        th=(np.abs(np.mod(Y+N(h,w,14)*3+4*np.sin(X/11),9)-4.5)<.75)*(N(h,w,5)>-.3)*sm(.25,.6,d);ed=np.exp(-((d-1.04)/.13)**2);c=mix(c,sk,k);c=mix(c,np.ones_like(c)*lin((168,172,176)),k*th*.75);c=mix(c,np.ones_like(c)*lin((150,156,164)),ed*np.clip(.45+.4*N(h,w,1.2),0,1));t=t*(1-k)-k*2+k*th*2+ed*1.2;ro=ro*(1-k)+.6*k
    c,t,ro=splat(c,t,ro,w,h,1,1);c,t=frayed(c,t,'b',16);put(r,c[::-1],t[::-1],ro[::-1],1.35)
denim('legL',1);denim('legR',-1)
for r in('shoeL','shoeR'):
    x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);c=lin(L['shoe'])*(1+.2*fbm(h,w,18))[...,None];t=fbm(h,w,5)*.5;ro=np.full((h,w),.7,f32);q=np.abs(X/w-.5);s=sm(.27,.24,q);c=mix(c,lin(L['sole'])*np.ones_like(c),s);t=t+s*1.8;ro=ro*(1-s)+.85*s;st_=np.exp(-((q-.30)/.006)**2);c=c*(1-.4*st_)[...,None]
    la=(np.sin(Y*2*np.pi/14)>.6)*sm(.88,.91,np.maximum(X/w,1-X/w))*(Y/h>.42)*(Y/h<.74);c=mix(c,lin((150,142,126))*np.ones_like(c),la.astype(f32));t=t+la*1.4;c,t=grime(c,t,1.1,20,(70,56,38));put(r,c,t,ro,1.2)
# ---- haar ----
def strands(r,c2):
    x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);fb_=cv2.GaussianBlur(rng.standard_normal((h,w)).astype(f32),(0,0),sigmaX=.8,sigmaY=22);fb_/=fb_.std();tone=np.repeat(cv2.GaussianBlur(rng.standard_normal((1,w)).astype(f32),(0,0),6),h,0);tone/=tone.std();k=np.clip(.42+.25*fb_+.22*tone,0,1);c=mix(lin(c2[0]),lin(c2[1]),k);c=c*(.35+.65*sm(0,.45,1-Y/h))[...,None];c=mix(c,lin((52,14,10))*np.ones_like(c),sm(.8,2,tone)*.35);put(r,c,k*2,np.full((h,w),.62,f32),1.)
if L['hair']:strands('hair',L['hair'])
bc=L['beardc'] if isinstance(L['beardc'][0],tuple) else (L['beardc'],L['beardc']);strands('beard',bc)
# ---- huid: alles volgt uit de plek op het lichaam, dus er zijn geen naden ----
g3=lambda P,c,r:np.exp(-(((P-np.asarray(c,f32))/np.asarray(r,f32))**2).sum(-1))
def skin(P3,seed=0,raw=.0):
    d=dead(P3,L['seed']);d2=dead(P3*.7,L['seed']+1);c=np.ones(P3.shape,f32)*mean;c=c*(1+.10*d)[...,None];c=mix(c,c*np.array([.80,.92,.78],f32),sm(.2,1.6,d2)*.8);c=mix(c,c*np.array([.78,.60,.66],f32),sm(.3,1.8,-d2)*.75)
    ve=sm(.09,.0,np.abs(dead(P3*.8,L['seed']+5)*.6));c=mix(c,c*np.array([.62,.60,.76],f32),ve*.42);c=mix(c,c*.55+lin((60,42,26))*.25,sm(.6,1.9,dead(P3,L['seed']+7))*.5);return np.clip(c,0,1),d*.5+ve*.35
def gore(c,h,ro,P3,ctr,r,deep=1.):
    n=dead(P3*1.6,int(abs(ctr[0]*97+ctr[1]*31))%97);d=np.linalg.norm((P3-np.asarray(ctr,f32))/np.asarray(r,f32),axis=-1)+n*.20;halo=sm(1.9,.8,d);k=sm(1.0,.82,d)*deep;ed=sm(1.28,1.0,d)*(1-k);H,W=d.shape
    c=mix(c,c*np.array([.62,.28,.26],f32),halo*.8);fl=lin((96,18,14))*(1+.40*dead(P3*5,3))[...,None];fl=mix(fl,lin((30,4,4))*np.ones_like(fl),sm(.75,.15,d)*.75);fl=fl+(sm(1.3,2.,dead(P3*4,9))*.22)[...,None]*lin((210,170,120));c=mix(c,fl,k);c=mix(c,c*.42,ed*.75);return np.clip(c,0,1),h-k*2.2+ed*.9,ro*(1-k)+.28*k
def face(P3,N3,M):
    c,h=skin(P3);H,W=M.shape;ro=np.full((H,W),.60,f32)+.05*dead(P3*2,4);x,y,z=P3[...,0],P3[...,1],P3[...,2];d=mouthd(P3);front=sm(.5,.9,z);c=np.clip(c+.0,0,1);pore=N(H,W,1.1)*.20+N(H,W,2.6)*.22;h=h+pore
    for s in(1,-1):
        c=mix(c,c*np.array([.42,.34,.38],f32),g3(P3,(s*.31*up,EY-.02,1.3),(.30,.20,.5)));c=mix(c,c*np.array([.66,.58,.56],f32),g3(P3,(s*.60*up,MY+.42*up,.95),(.17,.30,.4))*.9);c=mix(c,c*np.array([1.05,.78,.74],f32),g3(P3,(s*.42*up,EY-.35*up,1.3),(.2,.12,.3))*.5)
        c=mix(c,c*.6,g3(P3,(s*.82*up,EY-.25*up,.45),(.12,.16,.12))*.8)
    c=mix(c,c*np.array([.95,.70,.66],f32),g3(P3,(0,EY-.5*up,1.6),(.16,.16,.3))*.6)
    # rimpels in het voorhoofd en gebarsten lippen
    fw=np.sin((y-EY)*46/up+1.4*np.sin(x*5)+dead(P3,6)*.9)*g3(P3,(0,EY+.42*up,1.25),(.5,.2,.6));h=h+fw*1.3;c=c*(1+.06*fw)[...,None]
    lip=sm(1.34,1.16,d+dead(P3*2,2)*.03)*front;c=mix(c,lin((92,42,38))*(1+.25*dead(P3*4,8))[...,None],lip*.85);h=h+lip*np.sin(np.arctan2(y-MY,x)*46)*.5;c=mix(c,lin((34,7,7))*np.ones_like(c),sm(1.02,.86,d)*front)
    # stoppels, en onder de baard de haarkleur
    bm=beardm(P3)*front;sp_=np.clip(N(H,W,.9)*.6+.35,0,1);am=min(1,L['beard']*1.0+.25);c=mix(c,lin(bc[0])*np.ones_like(c),bm*sp_*am*(1. if L['beard']>.3 else 2.0*.45));h=h+bm*sp_*.5
    ex=(np.abs(x)<.90*up)
    if st=='kaal':hm=sm(-.05,.18,hairline(P3,dead(P3,3)*.03))*(.25+.75*sm(9.0,8.45,ys_(y)+.25*sm(.9,0,z)*0))*ex;c=mix(c,lin((66,54,48))*np.ones_like(c),hm*np.clip(sp_*.7+.1,0,1)*.62);ro=ro-.10*sm(8.6,9.,ys_(y))
    else:hm=sm(-.03,.10,hairline(P3,dead(P3,3)*.035))*ex;c=mix(c,lin(L['hair'][0])*(1+.3*N(H,W,1.2))[...,None],hm*.92);ro=ro*(1-hm)+.85*hm
    # bloed uit de mond, over kin en hals
    n=dead(P3*1.3,12);dr=sm(.2,1.2,dead(np.stack([x*2.6,0*y+.3,z*2.6],-1),14)+.4);bl=sm(1.75,1.2,d+n*.22)*front;bl=np.maximum(bl,dr*sm(.42*up,.2*up,np.abs(x))*sm(MY+.05,MY-.2,y)*sm(5.6,6.6,y)*front);c=mix(c,lin((66,9,7))*(1+.25*n)[...,None],np.clip(bl,0,1)*.80*(1-sm(1.0,.9,d)));ro=ro-.22*np.clip(bl,0,1)
    W_={'terras1':[((.50,EY-.55*up,1.05),(.20,.24,.3)),((-.30,EY+.62*up,1.2),(.16,.10,.3)),((-.66,MY+.25,.8),(.13,.2,.2)),((.28,EY+.75*up,1.1),(.09,.17,.3))],
        'terras2':[((-.40,EY+.55*up,1.2),(.15,.17,.3)),((.52,EY-.42*up,1.05),(.17,.13,.3)),((.12,EY+.7*up,1.25),(.08,.10,.3))],
        'terras3':[((.36,EY+.80*up,1.0),(.24,.20,.35)),((-.42,EY+.48*up,1.2),(.12,.08,.3)),((-.55,EY-.50*up,1.),(.16,.22,.3)),((.62,MY+.2,.85),(.1,.16,.2))],
        'stoel':[((.40,EY+.62*up,1.15),(.17,.13,.3)),((-.62,EY-.35*up,1.),(.15,.24,.3)),((-.12,EY+.92*up,1.0),(.13,.15,.35))],
        'trompet':[((-.46,EY-.60*up,1.1),(.26,.32,.4)),((.22,EY+.55*up,1.25),(.15,.10,.3)),((.60,MY+.1,.85),(.13,.2,.2))]}[LOOK]
    for q,r in W_:c,h,ro=gore(c,h,ro,P3,q,np.array(r)*up)
    for s in range(5):   # schrammen
        a=rng.uniform(-.7,.7),rng.uniform(EY-.6,EY+.9);an=rng.uniform(-.9,.9);u_=(x-a[0])*np.cos(an)+(y-a[1])*np.sin(an);w_=-(x-a[0])*np.sin(an)+(y-a[1])*np.cos(an)+.02*dead(P3*2,s);k=sm(.022,.006,np.abs(w_))*sm(.26,.14,np.abs(u_))*front;c=mix(c,lin((70,12,10))*np.ones_like(c),k*.9);h=h-k*1.2
    return np.clip(c,0,1),h,ro
def part_(name,rect,fn):
    P3,N3,M=bake([p for p in parts if p['name']==name],RECT[rect]);c,h,ro=fn(P3,N3,M);put(rect,spread(c,M),spread(h,M),spread(ro,M),.35 if rect=='head' else .7)
part_('head','head',face);part_('neck','panel',face)
if L.get('buik'):
    def belly(P3,N3,M):
        c,h=skin(P3);ro=np.full(M.shape,.58,f32);y=P3[...,1]
        for q in(1.62,2.02):k=np.exp(-((y-q-.05*np.sin(P3[...,0]*2.2))/.045)**2)*sm(.0,.5,P3[...,2]);c=c*(1-.38*k)[...,None];h=h-k*1.6   # huidplooien
        k=g3(P3,(0,2.2,P3[...,2][M].max()),(.10,.09,.8));c=c*(1-.75*k)[...,None];h=h-k*3
        for q,r_ in(((.62,2.25,1.9),(.34,.22,.9)),((-.9,1.9,1.5),(.22,.3,.8))):c,h,ro=gore(c,h,ro,P3,q,np.array(r_))
        c=mix(c,lin((66,9,7))*np.ones_like(c),sm(1.0,2.0,dead(P3*np.array([1.8,.5,1.8],f32),21))*.6);return np.clip(c,0,1),h,ro
    part_('buik','shirt',belly);x,y,w,h=RECT['collar'];c,t=canvas(h,w,(70,63,50));Y=np.mgrid[0:h,0:w][0]/h
    for q in(.05,.27):k=np.exp(-((Y-q)*h/1.8)**2);c=c*(1-.4*k)[...,None];t=t-1.5*k
    c,t=grime(c,t,1.,40,(58,46,30));put('collar',c,t,np.full((h,w),.9,f32),1.2)
def limb(P3,N3,M):
    c,h=skin(P3);ro=np.full(M.shape,.6,f32);i=0 if P3[...,0][M].mean()>0 else 1;S_='LR'[i];wr=JP['hand'+S_];fg=JP['fing'+S_];dist=np.linalg.norm(P3-wr,axis=-1);tip=sm(.9,2.0,dist)*(P3[...,1]<wr[1]+.2);c=mix(c,lin((120,40,32))*(1+.2*dead(P3*3,2))[...,None],tip*.72);b=sm(.35,1.3,dead(P3,12)+tip*.5);c=mix(c,lin((70,9,7))*np.ones_like(c),b*.8);ro=ro-.2*b
    el=JP['fore'+S_]
    for t,r in((.30,.22),(.62,.17)):q=el+(wr-el)*t+np.array([.18*(1-2*i),.0,.22]);c,h,ro=gore(c,h,ro,P3,q,np.array([r,r*1.4,r*1.2]))
    return c,h+N(*M.shape,1.2)*.2,ro
for s_ in'LR':
    part_('hand'+s_,'hand'+s_,limb)
    if cutS<.95:part_('arm'+s_,'arm'+s_,limb)
# ---- gebit, ogen, bril ----
for r in('teethU','teethL'):
    x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);u=(X/w-.5)*2;k=np.arcsin(np.clip(u,-1,1))/np.pi*2*5.5;fr_=np.abs(np.mod(k+.5,1)-.5);id_=np.floor(k+.5).astype(int)+20;tone=np.random.default_rng(L['seed']+len(r)).uniform(.35,1.,60)[id_];gum=(Y/h if r[-1]=='U' else 1-Y/h);c=lin((186,160,98))*tone[...,None]*(1+.12*fbm(h,w,8))[...,None];c=mix(c,lin((70,42,20))*np.ones_like(c),sm(.36,.5,fr_)*.9);c=mix(c,lin((80,24,20))*np.ones_like(c),sm(.42,.30,gum+.06*np.cos(fr_*6.28)));c=mix(c,lin((78,8,6))*np.ones_like(c),sm(.2,1.3,fbm(h,w,12))*.75);put(r,np.clip(c,0,1),-sm(.4,.5,fr_)*2,np.full((h,w),.25,f32),1.)
for r in('eyeL','eyeR'):solid(r,(196,190,178),.15)
for r,mk in zip(('lensL','lensR'),L['lens'] or ()):
    x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);c=mix(lin((16,17,18))*np.ones((h,w,3),f32),lin((44,46,46))*np.ones((h,w,3),f32),(Y/h)**1.5)
    if mk:d=np.hypot((X-w*.5)/(w*.25),(Y-h*.52)/(h*.24));c=mix(c,lin((156,154,144))*(1-.35*np.clip(d,0,1))[...,None],sm(1.05,.75,d+N(h,w,8)*.04)*.85);c=mix(c,lin((96,96,92))*np.ones_like(c),sm(.42,.3,d)*.5)
    sc_=sm(1.2,2.4,fbm(h,w,7));c=mix(c,lin((84,70,58))*np.ones_like(c),sc_*.35);sp_=sm(1.6,2.1,N(h,w,4));c=mix(c,lin((64,6,5))*np.ones_like(c),sp_*.9);put(r,c,sp_*.6,np.full((h,w),.10,f32)+.4*sc_*.6,1.)
solid('frame',(14,13,13),.28)
x,y,w,h=RECT['flesh'];put('flesh',lin((56,10,9))*(1+.3*fbm(h,w,8))[...,None],fbm(h,w,5)*.4,np.full((h,w),.35,f32),1.);col[y:y+35,x:x+35]=np.clip(mean*.9,0,1)
sys.argv=[sys.argv[0],sys.argv[2] if len(sys.argv)>2 else mh.OUT+LOOK]
exec(tex[tex.index('# ---- schaduw in de plooien'):])
# ---- voorbeeldplaatje ----
def view(yaw,ctr,s,W,H):
    a=np.radians(yaw);R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]);p=(VV-ctr)@R.T;n=NN@R.T;z,i,b=mh.rast(np.stack([p[:,0]*s+W/2,H/2-p[:,1]*s,p[:,2]],1),FF,W,H);m=i>=0;t=FF[i[m]];uv=(TT[t]*b[m][...,None]).sum(1).astype(int).clip(0,S-1);nn=(n[t]*b[m][...,None]).sum(1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9;nn*=np.where(nn[:,2:]<0,-1,1);l=np.clip(nn@np.array([.45,.5,.74]),0,1)
    im=np.zeros((H,W,3))+.12;k=(col[uv[:,1],uv[:,0]]**2.2)*AO[uv[:,1],uv[:,0]][:,None]*(vc[t]*b[m][...,None]).sum(1);hv=np.clip(nn@np.array([.24,.27,.93]),0,1)**(2/np.clip(rgh[uv[:,1],uv[:,0]],.1,1)**4);im[m]=np.clip((k*(1.9*l+.22)[:,None]+(.05*hv/np.clip(rgh[uv[:,1],uv[:,0]],.2,1)**2)[:,None]),0,1)**(1/2.2);return im
im=np.hstack([view(0,np.array([0,.4,0]),50,560,900),view(75,np.array([0,.4,0]),50,460,900),view(150,np.array([0,.4,0]),50,560,900)]+[view(q,np.array([0,EY-.35,0]),330,700,900) for q in(0,-45)]);cv2.imwrite(OUT+'_beeld.png',(im*255).astype(np.uint8)[:,:,::-1])
