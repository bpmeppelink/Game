"""Verf, reliëf en schaduw voor de zombie, en het wegschrijven als GLB."""
import numpy as np,cv2,mh,json,struct,sys
from scipy.ndimage import gaussian_filter,map_coordinates
import geo;from geo import parts,RECT,B,B_,PAR,JP,V
from headfit import toPhoto
S=2048;rng=np.random.default_rng(9);f32=np.float32
col=np.zeros((S,S,3),f32)+.1;hgt=np.zeros((S,S),f32);rgh=np.zeros((S,S),f32)+.9;px=np.full((S,S),1.,f32) # px: mm per texel
def G_(a,s):
    a=a.astype(f32)
    if s>12:
        k=max(2,int(s/5));h,w=a.shape[:2];b=cv2.resize(a,(max(4,w//k),max(4,h//k)),interpolation=cv2.INTER_AREA);return cv2.resize(cv2.GaussianBlur(b,(0,0),s/k),(w,h))
    return cv2.GaussianBlur(a,(0,0),s)
def N(h,w,s):
    k=max(1,s/3);a=rng.standard_normal((int(h/k)+8,int(w/k)+8)).astype(f32);a=cv2.GaussianBlur(a,(0,0),min(s,3));a=cv2.resize(a,(w,h),interpolation=cv2.INTER_CUBIC);return (a-a.mean())/a.std()
def fbm(h,w,s,o=4):return sum(N(h,w,max(.7,s/2**i))*.55**i for i in range(o))/1.2
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,t:a+(b-a)*(t[...,None] if np.ndim(t)==2 else t)
def lin(c):c=np.asarray(c,f32)/255;return c
def put(r,c,h,ro,mm):
    x,y,w,hh=RECT[r];col[y:y+hh,x:x+w]=c;hgt[y:y+hh,x:x+w]=h;rgh[y:y+hh,x:x+w]=ro;px[y:y+hh,x:x+w]=mm
def tweed(h,w,ang=0,k=1.,light=(108,111,115),dark=(30,32,36),stripe=9.):
    """visgraat; k = texels per mm-ish schaal"""
    Y,X=np.mgrid[0:h,0:w].astype(f32);wob=N(h,w,30)*1.2;c,s=np.cos(ang),np.sin(ang);U=(X*c+Y*s)/k+wob;Q=(-X*s+Y*c)/k+wob*.5
    st=np.floor(U/stripe);d=np.where(st%2==0,1,-1);m=U-st*stripe;l=np.mod((Q+d*m+st*1.3)/4.2,1);t=.5+.5*np.sin(l*2*np.pi);t=np.clip((t-.5)*1.5+.5,0,1)
    t=t*(.82+.18*np.clip(N(h,w,.8)*.5+.8,0,1));edge=np.minimum(m,stripe-m);t*=.75+.25*np.clip(edge,0,1)
    c=mix(lin(dark),lin(light),np.clip(t,0,1))
    c*=(1+.10*fbm(h,w,40))[...,None];sp=N(h,w,.7);c+=(np.clip(sp-2.6,0,1)*.35)[...,None]   # pluisjes
    return np.clip(c,0,1),t*.35
def grime(c,h,am,scale=60,tint=(44,39,32)):
    H,W=c.shape[:2];g=sm(-.2,1.7,fbm(H,W,scale))*am;return mix(c,c*.35+lin(tint)*.45,np.clip(g,0,1)),h
def blood(c,h,ro,cx,cy,r,wound=True,wet=.35):
    """bloedvlek; met gat waar vlees doorheen komt"""
    H,W=c.shape[:2];Y,X=np.mgrid[0:H,0:W].astype(f32);n=fbm(H,W,max(4,r*.5));d=np.hypot((X-cx)*(1+.2*rng.standard_normal()),(Y-cy)*.75)/r+n*.28
    s=sm(1.7,.5,d);drip=sm(.55,1.4,N(H,W,3)[:1].repeat(H,0))*sm(r*.35,0,abs(X-cx))*sm(r*4,0,Y-cy)*(Y>cy);s=np.clip(s+drip*.6,0,1)
    c=mix(c,c*np.array([.48,.10,.08],f32)+lin((26,3,2))*.6,s*.88);ro=ro-(ro-.55)*s*.6
    if wound:
        k=sm(.62,.42,d+N(H,W,2.5)*.06);ed=sm(.85,.6,d)*(1-k);fl=lin((74,13,10))*(1+.45*fbm(H,W,4))[...,None]+(sm(1.2,2.2,N(H,W,2.2))*.25)[...,None]*lin((200,150,110))
        fl=mix(fl,lin((18,2,2)),sm(.5,.1,d)*.75);c=mix(c,fl,k);c=mix(c,c*.35,ed*.8);h=h-k*2.2+ed*.7;ro=ro*(1-k)+wet*k
        fr=ed*np.clip(N(H,W,1),0,1.5);c+=fr[...,None]*.12
    return np.clip(c,0,1),h,ro
def frayed(c,h,side='b',n=26):
    H,W=c.shape[:2];Y=np.mgrid[0:H,0:W][0];d=(H-1-Y) if side=='b' else Y;e=sm(n,2,d+N(H,W,3)*5);c=mix(c,c*.45,e);thr=(N(H,W,1.0)>.9)*e;return c+thr[...,None]*.16,h-e*.5
# ---- colbert ----
def jacket():
    x,y,w,h=RECT['jacket'];c,t=tweed(h,w,0,1/1.12*1.0);ro=np.full((h,w),.93,f32);Y,X=np.mgrid[0:h,0:w].astype(f32);u=X/w;v=1-Y/h
    for q in(.0,1.0):   # voorrand: stiksel
        d=abs(u-q)*w;c*=(1-.25*np.exp(-((d-9)/1.4)**2)[...,None]);t=t-np.exp(-((d-9)/1.6)**2)*.8
    for q in(.27,.5,.73):d=abs(u-q-.004*np.sin(v*20))*w;c*=(1-.45*np.exp(-(d/1.6)**2)[...,None]);t=t-1.5*np.exp(-(d/2.2)**2)
    c,t=grime(c,t,.75);t=t+fbm(h,w,26,3)*1.6
    low=sm(.35,0,v+N(h,w,25)*.05);c=mix(c,c*.4+lin((60,44,26))*.35,low*.75)
    for a in[(.09,.72,34),(.93,.66,30),(.055,.42,20),(.90,.28,26),(.32,.60,30),(.60,.75,36),(.68,.30,24),(.15,.16,22),(.45,.45,26)]:c,t,ro=blood(c,t,ro,a[0]*w,(1-a[1])*h,a[2])
    for a in[(.05,.60,60),(.12,.35,40),(.95,.45,46),(.85,.85,40)]:c,t,ro=blood(c,t,ro,a[0]*w,(1-a[1])*h,a[2],False)
    for vv in(.30,.42):     # knopen
        for r_,cc in((8.5,(30,24,20)),(6.5,(52,42,34))):
            d=np.hypot(X-26,Y-(1-vv)*h);m=sm(r_+.8,r_-.8,d);c=mix(c,np.broadcast_to(lin(cc),c.shape),m);t=t*(1-m)+m*(3 if r_>8 else 2.2);ro=ro*(1-m)+.45*m
        for dx,dy in((-2,-2),(2,-2),(-2,2),(2,2)):c=mix(c,c*.1,sm(1.6,.6,np.hypot(X-26-dx,Y-(1-vv)*h-dy)))
    c,t=frayed(c,t);return c,t,ro
put('jacket',*jacket(),1.12)
def cloth(r,ang,mm,bl=(),fr=None,k=None,am=.6,wrinkle=1.2):
    x,y,w,h=RECT[r];c,t=tweed(h,w,ang,k or 1/mm);ro=np.full((h,w),.93,f32);c,t=grime(c,t,am);t=t+fbm(h,w,18,3)*wrinkle
    for a in bl:c,t,ro=blood(c,t,ro,a[0]*w,(1-a[1])*h,a[2],*(a[3:]))
    if fr:c,t=frayed(c,t,fr)
    put(r,c,t,ro,mm)
# mouwen: v=0 bij de schouder zit onderaan in de atlas
cloth('sleeveL',0,1.15,[(.45,.18,30),(.75,.66,32),(.35,.80,24),(.1,.35,24)],'t');cloth('sleeveR',0,1.15,[(.55,.20,38),(.4,.12,24),(.7,.66,24),(.05,.5,30,False)],'t')
cloth('lapelL',.5,1.0,[(.6,.7,20,False)],k=.9);cloth('lapelR',-.5,1.0,[(.5,.45,22)],k=.9);cloth('collar',1.57,1.3);cloth('flap',0,1.2,am=.8)
def cap():
    x,y,w,h=RECT['cap'];c,t=tweed(h,w,0,1.0,(94,97,101),(26,28,32),8);ro=np.full((h,w),.95,f32);X=np.mgrid[0:h,0:w][1]/w
    for q in range(9):d=abs(X-q/8)*w;c*=1-.4*np.exp(-(d/1.4)**2)[...,None];t=t-1.6*np.exp(-(d/2)**2)
    c,t=grime(c,t,.6,40);put('cap',c,t+fbm(h,w,16,3)*1.2,ro,1.3)
cap();cloth('capbrim',0,1.1,fr=None,am=.7)
# ---- shirt en spijkerbroek ----
def shirt():
    x,y,w,h=RECT['shirt'];Y,X=np.mgrid[0:h,0:w].astype(f32);kn=.5+.5*np.sin(X*2*np.pi/3.1)*np.sin(Y*2*np.pi/3.6);c=lin((52,62,84))*(1+.10*fbm(h,w,50)+.10*(kn-.5)+.05*N(h,w,.8))[...,None];ro=np.full((h,w),.92,f32);t=kn*.18+fbm(h,w,24,3)*1.6
    c,t=grime(c,t,.85,45,(58,44,30))
    for a in[(.36,.66,30),(.62,.52,26),(.70,.75,22),(.45,.36,34)]:c,t,ro=blood(c,t,ro,a[0]*w,(1-a[1])*h,a[2])
    for a in[(.5,.85,95),(.58,.42,75),(.3,.5,55),(.72,.25,45)]:c,t,ro=blood(c,t,ro,a[0]*w,(1-a[1])*h,a[2],False)
    c,t=frayed(c,t,'b',14);c,t=frayed(c,t,'t',12);put('shirt',c,t,ro,1.0)
shirt()
def denim(r,sg):
    x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);tw=.5+.5*np.sin((X+Y)*2*np.pi/3.3);slub=N(h,w,1)[:, :];sl=cv2.GaussianBlur(rng.standard_normal((h,w)).astype(f32),(0,0),sigmaX=.6,sigmaY=9);sl/=sl.std()
    c=mix(lin((30,38,56)),lin((74,86,108)),np.clip(.35+.25*(tw-.5)+.13*sl+.18*fbm(h,w,45),0,1));ro=np.full((h,w),.9,f32);t=tw*.2+fbm(h,w,22,3)*1.7
    kn=np.exp(-((Y/h-.48)/.12)**2)*np.exp(-((X/w-.5)/.16)**2);c=mix(c,c*1.35+.05,kn*.7)
    for q in(.25,.75):d=abs(X/w-q)*w;c*=1-.35*np.exp(-(d/1.6)**2)[...,None];t=t-1.8*np.exp(-(d/2)**2)+1.0*np.exp(-((d-5)/2)**2)
    c,t=grime(c,t,.95,50,(64,50,32));c=mix(c,c*.4+lin((66,50,32))*.5,sm(.72,1,Y/h+N(h,w,20)*.05)*.85)
    for a in[(.48,.55,26),(.62,.72,22),(.9,.4,22)][:(3 if sg>0 else 2)]:c,t,ro=blood(c,t,ro,a[0]*w%w,(1-a[1])*h,a[2])
    c,t=frayed(c,t,'b',16);put(r,c,t,ro,1.35)
def rowflip(r):  # buizen lopen van boven (v=0) naar beneden; atlas heeft v=0 onderaan
    x,y,w,h=RECT[r]
    for a in(col,hgt,rgh):a[y:y+h,x:x+w]=a[y:y+h,x:x+w][::-1].copy()
denim('legL',1);denim('legR',-1);rowflip('legL');rowflip('legR')
for r in('shoeL','shoeR'):
    x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);c=lin((58,42,30))*(1+.2*fbm(h,w,18))[...,None];t=fbm(h,w,5)*.5;ro=np.full((h,w),.62,f32)+.12*fbm(h,w,20)
    q=abs(X/w-.5);s=sm(.24,.21,q);c=mix(c,lin((20,18,16))*np.ones_like(c),s);t=t+s*1.5;ro=ro*(1-s)+.9*s   # zool onderop
    la=(np.sin(Y*2*np.pi/14)>.75)*sm(.90,.93,np.maximum(X/w,1-X/w))*(Y/h>.45)*(Y/h<.75);c=mix(c,lin((90,80,64))*np.ones_like(c),la.astype(f32));t=t+la*1.
    c,t=grime(c,t,1.,20,(70,56,38));put(r,c,t,ro,1.2)
# ---- dreadlocks ----
x,y,w,h=RECT['hair'];Y,X=np.mgrid[0:h,0:w].astype(f32)
fib=lambda sx,sy:(lambda a:a/a.std())(cv2.GaussianBlur(rng.standard_normal((h,w)).astype(f32),(0,0),sigmaX=sx,sigmaY=sy))
warpx=X+4*np.sin(Y/17+np.floor(X/35)*2)+N(h,w,9)*2.5;F1=map_coordinates(fib(.7,16),[Y,np.mod(warpx+Y*.22,w)],order=1,mode='wrap');F2=map_coordinates(fib(.8,9),[Y,np.mod(warpx-Y*.16,w)],order=1,mode='wrap')
k=np.clip(.42+.24*F1+.17*F2+.08*fbm(h,w,26),0,1);knot=N(h,w,7);c=mix(lin((46,33,21)),lin((146,116,78)),k*sm(-2.2,.4,knot));c=mix(c,c*.5,sm(.18,0,Y/h)*.8);c*=np.array([.86,1.06,.95,.78],f32)[np.clip((X/w*4).astype(int),0,3)][...,None]
put('hair',c,k*2.4+knot*1.0,np.full((h,w),.88,f32),1.0)
# ---- huid ----
ph=cv2.imread(mh.REF)[:,:,::-1].astype(f32)/255
big=cv2.resize(ph[60:520,300:680],None,fx=4,fy=4,interpolation=cv2.INTER_LANCZOS4).clip(0,1)    # uitsnede rond het hoofd
pc=lambda p:(np.asarray(p,f32)/4+[320,70]-[300,60])*4      # face.png -> big
face=np.array([(420,560),(480,530),(640,478),(760,452),(905,452),(1000,500),(1028,570),(1022,780),(985,900),(960,1010),(900,1110),(835,1190),(800,1240),(800,1420),(770,1560),(700,1640),(560,1640),(450,1560),(385,1430),(362,1200),(372,1050),(356,960),(352,760),(385,650)],f32)
mask=np.zeros(big.shape[:2],f32);cv2.fillPoly(mask,[np.int32(pc(face))],1.);mask=G_(mask,9);mask=sm(.5,1,mask)
skinmask=mask>.5;mean=big[skinmask].mean(0);L=big@np.array([.3,.59,.11],f32);mk=mask+1e-3;low=G_(L*mk,60)/G_(mk,60);gain=np.clip((L[skinmask].mean()/low),.5,1.8)**.6;alb=np.clip(big*gain[...,None]*1.0,0,1)
relief=(G_(L,1.2)-G_(L,14))*9
print('huid',mean)
def bake(ps,rect,pad=0):
    """per texel: positie, normaal en dekking in een rechthoek"""
    x,y,w,h=rect;P3=np.zeros((h,w,3),f32);N3=np.zeros((h,w,3),f32);M=np.zeros((h,w),bool)
    for p in ps:
        z,i,b=mh.rast(np.c_[p['T']-[x,y],np.zeros(len(p['T']))],p['F'],w,h);m=i>=0;t=p['F'][i[m]];P3[m]=(p['V'][t]*b[m][...,None]).sum(1);N3[m]=(p['N'][t]*b[m][...,None]).sum(1);M|=m
    return P3,N3,M
def spread(c,M,n=12):
    c=c.copy();M=M.copy()
    for _ in range(n):
        k=cv2.blur(M.astype(f32),(3,3));a=cv2.blur(c*(M[...,None] if c.ndim==3 else M),(3,3));e=(~M)&(k>1e-4);c[e]=a[e]/(k[e][...,None] if c.ndim==3 else k[e]);M|=e
    return c
def pull(c,w):
    """valt vloeiend terug op de kleur van de omgeving"""
    out=np.zeros_like(c);acc=np.zeros(w.shape,f32)
    for s in(4,10,24,60,140):
        a=G_(c*w[...,None],s);b=G_(w,s);k=np.clip(b*40,0,1)*(1-acc);out+=a/(b[...,None]+1e-5)*k[...,None];acc+=k
    return out+mean*1.05*(1-acc)[...,None]
def dead(P3,seed=0):
    """vlekkerige dode huid uit de 3D-positie (geen naden)"""
    r=np.random.default_rng(seed);o=np.zeros(P3.shape[:2],f32)
    for f,a in((1.3,1.),(2.9,.6),(6.5,.4),(15,.28),(33,.2)):
        g=r.standard_normal((32,32,32)).astype(f32);g=gaussian_filter(g,1,mode='wrap');g/=g.std();o+=a*map_coordinates(g,[np.mod(P3[...,k]*f*1.0+k*7,32) for k in range(3)],order=1,mode='grid-wrap')
    return o/1.3
def head():
    R=RECT['head'];hp=[p for p in parts if p['name']=='head'];P3,N3,M=bake(hp,R);q=toPhoto(P3[...,:2].reshape(-1,2).astype(float)).reshape(P3.shape[:2]+(2,))
    X=(q[...,0]-300)*4;Y=(q[...,1]-60)*4;rs=lambda im:cv2.remap(im,(X-.5).astype(f32),(Y-.5).astype(f32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    # het oor en de mondholte: alleen wat echt naar voren kijkt
    earz=(abs(P3[...,0])>.82)&(P3[...,1]>7.2);w=rs(mask)*sm(.12,.42,N3[...,2])*M*(~earz);w=G_(w,2)*(w>0)
    c0=rs(alb);base=pull(c0,w);d=dead(P3);base=base*(1+.16*d)[...,None]*np.array([1.0,.97,.97],f32);v=sm(.10,.0,abs(dead(P3,5)*.6));base=mix(base,base*np.array([.62,.55,.68],f32),v*.35)
    c=mix(base,c0,w);h=rs(relief)*w+d*.5*(1-w);hair=sm(8.15,8.45,P3[...,1]-np.clip(P3[...,2]-.6,0,1)*1.2)*(1-w);c=mix(c,lin((52,38,26))*(1+.3*d)[...,None],hair)
    behind=sm(.25,-.15,P3[...,2])*sm(6.9,7.4,P3[...,1])*(1-w);c=mix(c,lin((48,35,24))*(1+.3*d)[...,None],behind*(abs(P3[...,0])<.95))
    red=np.clip((c[...,0]-c[...,1]*1.55)*5,0,1);ro=.62-.22*red+.1*d*.3
    c=spread(c,M);put('head',c,spread(h,M),spread(ro,M),.35);None
    # hals: naadloos verder
    P3,N3,M=bake([p for p in parts if p['name']=='neck'],RECT['panel']);
    q=toPhoto(P3[...,:2].reshape(-1,2).astype(float)).reshape(P3.shape[:2]+(2,));X=(q[...,0]-300)*4;Y=(q[...,1]-60)*4;w=rs(mask)*sm(.12,.42,N3[...,2])*M if 0 else cv2.remap(mask,(X-.5).astype(f32),(Y-.5).astype(f32),1)*sm(.12,.42,N3[...,2])*M
    c0=cv2.remap(alb,(X-.5).astype(f32),(Y-.5).astype(f32),1);d=dead(P3);base=pull(c0,w)*(1+.16*d)[...,None]*.95;c=mix(base,c0,w);put('panel',spread(c,M),spread(d*.5,M),np.full(M.shape,.62,f32),1.)
head()
skin=mean*1.0
for S_ in'LR':
    R=RECT['hand'+S_];P3,N3,M=bake([p for p in parts if p['name']=='hand'+S_],R);d=dead(P3,3);wr=JP['hand'+S_]
    dist=np.linalg.norm(P3-wr,axis=-1);tip=sm(1.2,2.1,dist);c=np.ones(P3.shape,f32)*lin((138,112,106));c=mix(c,lin((132,66,56))*np.ones_like(c),tip*.75);c=c*(1+.2*d)[...,None]
    v=sm(.12,.0,abs(dead(P3,8)*.7));c=mix(c,c*np.array([.55,.45,.62],f32),v*.55);b=sm(.7,1.5,dead(P3,12));c=mix(c,lin((74,10,8))*np.ones_like(c),b*.8);dirt=sm(.3,1.6,dead(P3,21));c=mix(c,lin((48,36,26))*np.ones_like(c),dirt*.5)
    h=d*.7+dead(P3,8)*.25
    c=spread(c,M,8);put('hand'+S_,c,spread(h,M,8),np.full(M.shape,.6,f32),.7)
# tanden, ogen: de foto recht van voren
for r in('teethU','teethL','eyeL','eyeR'):
    p=[p for p in parts if p['name']==r][0];lo,hi=p['box'];x,y,w,h=RECT[r];Y,X=np.mgrid[0:h,0:w].astype(f32);U=lo[0]+(X-4+.5)/(w-8)*(hi[0]-lo[0]);Q=hi[1]-(Y-4+.5)/(h-8)*(hi[1]-lo[1])
    q=toPhoto(np.stack([U,Q],-1).reshape(-1,2).astype(float)).reshape(h,w,2);c=cv2.remap(big,((q[...,0]-300)*4-.5).astype(f32),((q[...,1]-60)*4-.5).astype(f32),1)
    put(r,np.clip(c*(1.25 if r[0]=='t' else 1.35),0,1),np.zeros((h,w),f32),np.full((h,w),.22 if r[0]=='t' else .08,f32),1.)
x,y,w,h=RECT['flesh'];put('flesh',lin((56,10,9))*(1+.3*fbm(h,w,8))[...,None],fbm(h,w,5)*.4,np.full((h,w),.35,f32),1.);col[y:y+35,x:x+35]=lin((140,112,104))
# ---- schaduw in de plooien (vanuit 150 richtingen gekeken of een punt vrij ligt) ----
o=0;FF=[]
for p in parts:FF.append(p['F']+o);p['o']=o;o+=len(p['V'])
VV=np.vstack([p['V'] for p in parts]);NN=np.vstack([p['N'] for p in parts]);FF=np.vstack(FF);WW=np.vstack([p['W'] for p in parts]);TT=np.vstack([p['T'] for p in parts])
n=150;i=np.arange(n)+.5;yy=1-2*i/n*.93;a=np.pi*(1+5**.5)*i;D=np.stack([np.cos(a)*np.sqrt(1-yy**2),yy,np.sin(a)*np.sqrt(1-yy**2)],1);ao=np.zeros(len(VV));ws=np.zeros(len(VV))
for d in D:
    e=np.cross(d,[0,0,1.] if abs(d[2])<.9 else [1.,0,0]);e/=np.linalg.norm(e);g=np.cross(d,e);W_=700;s=34.;c=np.array([0,.6,.5]);q=VV-c;p=np.stack([q@e*s+W_/2,q@g*s+W_/2,q@d],1);z,_,_=mh.rast(p,FF,W_,W_)
    nd=np.clip(NN@d,0,1);pp=p+np.c_[NN@e,NN@g,NN@d]*[.06*s,.06*s,.06];ix=np.clip(pp[:,:2].astype(int),0,W_-1);vis=z[ix[:,1],ix[:,0]]<pp[:,2]+.10;ao+=nd*vis;ws+=nd
ao=np.clip(ao/np.maximum(ws,1e-3),0,1);ao=.12+.88*ao**.9
for p in parts:   # binnenkant van mond
    if p['name']=='flesh':ao[p['o']:p['o']+len(p['V'])]*=.6
AO=np.ones((S,S),f32);z,i,b=mh.rast(np.c_[TT,ao],FF,S,S)
# gedeelde stukken atlas (haar, klepjes): gemiddelde schaduw is te grof, die krijgen de schaduw per hoekpunt mee
m=i>=0;AO[m]=(ao[FF[i[m]]]*b[m]).sum(1);x,y,w,h=RECT['hair'];AO[y:y+h,x:x+w]=1;AO=spread(AO,m,6);AO=cv2.GaussianBlur(AO,(0,0),1.2)
isH=np.zeros(len(VV),bool)
for p in parts:
    if p['name']=='hair':isH[p['o']:p['o']+len(p['V'])]=1
cav=np.clip(1+(hgt-G_(hgt,3))*.10,.6,1.12);col*=cav[...,None]
# ---- normalen ----
hh=G_(hgt,.6);gx=np.gradient(hh,axis=1)/px;gy=np.gradient(hh,axis=0)/px;st=.55;nm=np.stack([-gx*st,gy*st,np.ones_like(gx)],-1);nm/=np.linalg.norm(nm,axis=-1,keepdims=True)
OUT=sys.argv[1] if len(sys.argv)>1 else mh.OUT+'look'
cv2.imwrite(OUT+'_col.png',(np.clip(col,0,1)*255+.5).astype(np.uint8)[:,:,::-1]);cv2.imwrite(OUT+'_nrm.png',((nm*.5+.5)*255+.5).astype(np.uint8)[:,:,::-1])
orm=np.stack([AO,np.clip(rgh,.05,1),np.zeros_like(AO)],-1);cv2.imwrite(OUT+'_orm.png',cv2.resize((orm*255+.5).astype(np.uint8),(1024,1024),interpolation=cv2.INTER_AREA)[:,:,::-1])
# ---- GLB ----
sc=.1035;y0=-8.33;tr=lambda p:(np.asarray(p)-[0,y0,0])*sc
P=tr(VV).astype(f32);idx=np.argsort(-WW,1)[:,:4];wt=np.take_along_axis(WW,idx,1);wt/=wt.sum(1,keepdims=True)
vc=np.ones((len(VV),3),f32);vc[isH]=ao[isH][:,None]
bufs=[];acc=[];views=[]
def add(a,ct,ty,tg=None,mm=False):
    b=a.tobytes();off=sum(map(len,bufs));b+=b'\0'*(-len(b)%4);bufs.append(b);v=dict(buffer=0,byteOffset=off,byteLength=a.nbytes)
    if tg:v['target']=tg
    views.append(v);d=dict(bufferView=len(views)-1,componentType=ct,count=len(a),type=ty)
    if mm:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
    acc.append(d);return len(acc)-1
at=dict(POSITION=add(P,5126,'VEC3',34962,True),NORMAL=add(NN.astype(f32),5126,'VEC3',34962),TEXCOORD_0=add((TT/S).astype(f32),5126,'VEC2',34962),COLOR_0=add(vc,5126,'VEC3',34962),JOINTS_0=add(idx.astype(np.uint16),5123,'VEC4',34962),WEIGHTS_0=add(wt.astype(f32),5126,'VEC4',34962))
ix=add(FF.astype(np.uint32).ravel(),5125,'SCALAR',34963)
nodes=[];jw={k:tr(v) for k,v in JP.items()}
for b_ in B:nodes.append(dict(name=b_,translation=(jw[b_]-(jw[PAR[b_]] if b_ in PAR else 0)).tolist(),children=[B_(k) for k in B if PAR.get(k)==b_]))
for q in nodes:
    if not q['children']:del q['children']
ibm=np.tile(np.eye(4,dtype=f32),(len(B),1,1))
for k,b_ in enumerate(B):ibm[k,3,:3]=-jw[b_]
ib=add(ibm.reshape(-1,16),5126,'MAT4');imgs=[]
for k in('col','nrm','orm'):
    b=open(f'{OUT}_{k}.png','rb').read();off=sum(map(len,bufs));bufs.append(b+b'\0'*(-len(b)%4));views.append(dict(buffer=0,byteOffset=off,byteLength=len(b)));imgs.append(dict(bufferView=len(views)-1,mimeType='image/png',name=k))
nb=len(B);nodes+=[dict(name='body',mesh=0,skin=0),dict(name='zombie',children=[0,nb])]
js=dict(asset=dict(version='2.0',generator='tools/zombie'),scene=0,scenes=[dict(nodes=[nb+1])],nodes=nodes,meshes=[dict(primitives=[dict(attributes=at,indices=ix,material=0)])],skins=[dict(joints=list(range(nb)),inverseBindMatrices=ib,skeleton=0)],
 materials=[dict(name='zombie',doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=1),occlusionTexture=dict(index=2))],
 textures=[dict(source=k,sampler=0) for k in range(3)],samplers=[dict(magFilter=9729,minFilter=9987)],images=imgs,accessors=acc,bufferViews=views,buffers=[dict(byteLength=sum(map(len,bufs)))])
j=json.dumps(js).encode();j+=b' '*(-len(j)%4);bb=b''.join(bufs)
open(OUT+'.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(bb))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(bb),0x004E4942)+bb)
print('klaar',len(VV),'punten',len(FF),'driehoeken')
