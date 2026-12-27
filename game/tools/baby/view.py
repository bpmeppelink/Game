import sys,numpy as np,cv2,shape as s;from shape import mh
from body import rot
o=0;Fs=[];Vs=[];Cs=[];COL=dict(gown=(190,180,150),blanket=(150,120,80),teeth=(240,230,190),eye=(255,255,255),flesh=(120,40,40),mattress=(170,160,140),pillow=(200,190,170),tongue=(140,50,50))
for p in s.parts:Fs.append(p['F']+o);Vs.append(p['V']);Cs.append(np.tile(COL.get(p['name'],(200,170,165)),(len(p['V']),1)));o+=len(p['V'])
A=np.vstack(Vs);F=np.vstack(Fs);K=np.vstack(Cs).astype(float)
def shade2(v,W,H,c,sc,R=np.eye(3)):
    p=(v-c)@R.T;n=mh.normals(v,F)@R.T;z,i,b=mh.rast(np.stack([p[:,0]*sc+W/2,H/2-p[:,1]*sc,p[:,2]],1),F,W,H);m=i>=0
    N=(n[F[i[m]]]*b[m][...,None]).sum(1);bk=N[:,2]<-.05;l=np.clip(N@np.array([-.6,.5,.62]),0,1)*.85+.12;im=np.zeros((H,W,3))+40;c_=(K[F[i[m]]]*b[m][...,None]).sum(1);c_[bk]=[255,0,255];l[bk]=1;im[m]=l[:,None]*c_;return np.clip(im,0,255).astype(np.uint8)
cv2.imwrite(mh.OUT+'shape.png',np.hstack([shade2(A,900,1000,np.array([0,-4.6,0]),150),shade2(A,900,1000,np.array([0,-4.6,0]),150,rot([0,1,0],.8)@np.eye(3))])[:,:,::-1])
cv2.imwrite(mh.OUT+'face.png',shade2(A,800,700,np.array([0,-2.8,0]),420,rot([0,1,0],.4))[:,:,::-1])
