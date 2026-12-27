"""Hulpjes: het CC0-basislichaam van MakeHuman inlezen, stralen volgen en vlakken tekenen."""
import numpy as np, ctypes, os, json
D=os.environ['MH_DATA'].rstrip('/')+'/'   # makehuman/data uit github.com/makehumancommunity/makehuman
REF=os.environ['ZOMBIE_REF']              # referentiefoto; hoort NIET in de repo
OUT=os.environ.get('ZOMBIE_OUT','/tmp/zombie/')
_l=ctypes.CDLL(os.path.dirname(os.path.abspath(__file__))+'/rast.so')
def rast(V,F,W,H,cull=0):
    V=np.ascontiguousarray(V,np.float32);F=np.ascontiguousarray(F,np.int32)
    z=np.zeros(W*H,np.float32);i=np.zeros(W*H,np.int32);b=np.zeros(W*H*3,np.float32)
    p=lambda a:a.ctypes.data_as(ctypes.c_void_p)
    _l.rast(p(V),p(F),len(F),W,H,p(z),p(i),p(b),cull);return z.reshape(H,W),i.reshape(H,W),b.reshape(H,W,3)
def load():
    v=[];vt=[];g=None;G={}
    for l in open(D+'3dobjs/base.obj'):
        s=l.split()
        if not s:continue
        if s[0]=='v':v.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':vt.append([float(x) for x in s[1:3]])
        elif s[0]=='g':g=s[1]
        elif s[0]=='f':
            c=[tuple(int(k)-1 for k in x.split('/')[:2]) for x in s[1:]]
            G.setdefault(g,[]).append(c)
    return np.array(v),np.array(vt),G
def tri(faces):
    o=[]
    for c in faces:
        for k in range(1,len(c)-1):o.append((c[0],c[k],c[k+1]))
    a=np.array(o);return a[:,:,0],a[:,:,1]
def target(v,name,w):
    for l in open(D+'targets/'+name+'.target'):
        if l[0]=='#' or not l.strip():continue
        s=l.split();v[int(s[0])]+=w*np.array([float(x) for x in s[1:4]])
def normals(v,f):
    n=np.zeros_like(v);c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3):np.add.at(n,f[:,k],c)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def shade(v,f,W,H,c,s,yaw=0,col=None):
    """ortho; c centre, s px per unit"""
    a=np.radians(yaw);R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
    p=(v-c)@R.T;n=normals(v,f)@R.T
    q=np.stack([p[:,0]*s+W/2,H/2-p[:,1]*s,p[:,2]],1)
    z,i,b=rast(q,f,W,H);m=i>=0
    N=(n[f[i[m]]]*b[m][...,None]).sum(1);l=np.clip(N@np.array([.4,.5,.77]),0,1)*.8+.15
    im=np.zeros((H,W,3),np.uint8)+40
    cc=np.array([200,190,180.]) if col is None else (col[f[i[m]]]*b[m][...,None]).sum(1)
    im[m]=np.clip(l[:,None]*cc,0,255);return im
def samp(im,x,y):
    """bilineair, willekeurig aantal punten"""
    from scipy.ndimage import map_coordinates as mc
    im=im if im.ndim==3 else im[...,None]
    return np.stack([mc(im[...,k],[np.asarray(y)-.5,np.asarray(x)-.5],order=1,mode='nearest') for k in range(im.shape[2])],-1)
def rays(V,F,O,D,maxd):
    V=np.ascontiguousarray(V,np.float32);F=np.ascontiguousarray(F,np.int32);O=np.ascontiguousarray(O,np.float32);D=np.ascontiguousarray(D,np.float32)
    r=np.zeros(len(O),np.float32);p=lambda a:a.ctypes.data_as(ctypes.c_void_p)
    _l.rays(p(V),p(F),len(F),p(O),p(D),len(O),ctypes.c_float(maxd),p(r));return r.astype(float)
