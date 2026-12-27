"""Legt het gezicht van het model precies op de referentiefoto met aangewezen punten (P)."""
import numpy as np,cv2,mh
from scipy.interpolate import RBFInterpolator
from head import v,vt,G,f,ft,hy
# (mesh-beeld, foto-uitsnede face.png)
P=[((303,202),(503,632)),((398,200),(660,664)),((350,184),(590,602)),((350,210),(592,660)),
((503,200),(806,690)),((598,202),(962,718)),((550,184),(893,652)),((550,210),(893,722)),
((450,315),(742,835)),((403,330),(624,835)),((497,330),(806,868)),((450,355),(733,895)),((450,200),(748,660)),
((380,440),(550,1008)),((520,440),(812,1040)),((450,403),(692,955)),((450,416),(690,985)),((450,484),(684,1085)),((450,498),(680,1128)),
((450,606),(665,1285)),((270,440),(356,985)),((630,440),(968,1000)),((325,560),(440,1160)),((575,560),(870,1140)),((222,250),(348,740)),((680,250),(1032,770)),
((190,165),(295,640)),((212,325),(335,893)),((690,325),(985,1003))]
A=np.array([[(a[0]-450)/320,hy+(500-a[1]-250)/320] for a,b in P]);B=np.array([[b[0]/4+320,b[1]/4+70] for a,b in P])
# gelijkvormigheid foto->mesh
a=np.stack([B[:,0],-B[:,1]],1);ac=a.mean(0);bc=A.mean(0);H=(a-ac).T@(A-bc);U,S,Vt=np.linalg.svd(H);R=(U@Vt);s=S.sum()/((a-ac)**2).sum()
def toMesh(p):q=np.stack([p[:,0],-p[:,1]],1);return s*(q-ac)@R+bc
def toPhoto(q):p=((q-bc)/s)@R.T+ac;return np.stack([p[:,0],-p[:,1]],1)
T=toMesh(B);D=T-A
fix=np.array([[x,y] for x in(-1.2,0,1.2) for y in(9.3,)]+[[x,5.6] for x in(-2,-1,0,1,2)])
rb=RBFInterpolator(np.vstack([A,fix]),np.vstack([D,np.zeros((len(fix),2))]),smoothing=.0008,kernel='thin_plate_spline')
def warp(p,k=1):
    q=p.copy();w=np.clip((p[:,1]-6.2)/.9,0,1);w=w*w*(3-2*w)
    m=w>0;q[m,:2]+=rb(p[m,:2])*w[m,None]*k;return q
v1=warp(v)
if __name__=='__main__':
    print('schaal',s,'hoek',np.degrees(np.arctan2(R[0,1],R[0,0])),np.abs(D).max(0))
    ph=cv2.imread(mh.REF)[:,:,::-1].astype(np.float32)
    F=np.vstack([f]+[mh.tri(G[k])[0] for k in ('helper-upper-teeth','helper-lower-teeth','helper-l-eye','helper-r-eye','helper-tongue')])
    q=toPhoto(v1[:,:2]).astype(np.float32);
    def rn(yaw):
        W,Hh=700,800;c=np.array([0,hy-.2,0]);S=280;a=np.radians(yaw);M=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
        p=(v1-c)@M.T;z,i,b=mh.rast(np.stack([p[:,0]*S+W/2,Hh/2-p[:,1]*S,p[:,2]],1),F,W,Hh);m=i>=0
        uv=(q[F[i[m]]]*b[m][...,None]).sum(1);im=np.zeros((Hh,W,3),np.float32);im[m]=mh.samp(ph,uv[:,0],uv[:,1]);return im
    cv2.imwrite(mh.OUT+'hf.png',np.hstack([mh.shade(v1,F,700,800,np.array([0,hy-.2,0]),280)]+[rn(y) for y in(0,35)])[:,:,::-1])
