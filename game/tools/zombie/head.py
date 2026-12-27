import numpy as np,cv2,mh,json
from scipy.interpolate import RBFInterpolator
"""Bouw van lichaam en gezicht kiezen (leeftijd, gewicht, uitdrukking)."""
v,vt,G=mh.load()
for n,w in [('macrodetails/caucasian-male-old',.55),('macrodetails/caucasian-male-young',.45),('macrodetails/universal-male-old-averagemuscle-minweight',.55),('macrodetails/universal-male-young-averagemuscle-minweight',.45)]:mh.target(v,n,w)
hy=v[:,1][np.unique(mh.tri(G['body'])[0])].max()-1.3
for n,w in [('mouth-open',.62),('mouth-parling',.25),('mouth-upward-retraction',.25),('nose-compression',.4),('eyebrows-left-down',.5),('eyebrows-right-down',.5)]:mh.target(v,'expression/units/caucasian/'+n,w)
for n,w in [('cheek/l-cheek-volume-decr',.8),('cheek/r-cheek-volume-decr',.8),('cheek/l-cheek-bones-incr',.4),('cheek/r-cheek-bones-incr',.4),('eyes/l-eye-bag-incr',.6),('eyes/r-eye-bag-incr',.6),('mouth/mouth-laugh-lines-in',.6)]:mh.target(v,n,w)
f,ft=mh.tri(G['body'])
if __name__=='__main__':
    col=np.zeros((len(v),3))+[200,190,180]
    F=np.vstack([f]+[mh.tri(G[k])[0] for k in ('helper-upper-teeth','helper-lower-teeth','helper-l-eye','helper-r-eye','helper-tongue')])
    im=mh.shade(v,F,900,1000,np.array([0,hy,0]),320)
    for x in range(0,900,50):cv2.line(im,(x,0),(x,999),(255,60,60) if x%100==0 else (120,60,60),1)
    for y in range(0,1000,50):cv2.line(im,(0,y),(899,y),(60,255,60) if y%100==0 else (60,120,60),1)
    cv2.imwrite(mh.OUT+'h.png',im[250:950,:,::-1]);
