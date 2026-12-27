"""Het babylijfje: CC0-basislichaam van MakeHuman, in babyvorm, liggend met opgeheven armen."""
import os, sys, json
os.environ.setdefault('ZOMBIE_REF', '-')
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../zombie'))
import numpy as np, mh

v, vt, G = mh.load()
for n, w in [('macrodetails/caucasian-male-baby', 1), ('macrodetails/universal-male-baby-averagemuscle-minweight', .75), ('macrodetails/universal-male-baby-averagemuscle-averageweight', .25)]: mh.target(v, n, w)
base = v.copy()
E_ = 'expression/units/caucasian/'
for n, w in [('eyebrows-left-down', .6), ('eyebrows-right-down', .6), ('eyebrows-left-inner-up', .3), ('eyebrows-right-inner-up', .3), ('nose-compression', .22), ('mouth-upward-retraction', .24), ('mouth-corner-puller', .12), ('eye-left-opened-up', .15), ('eye-right-opened-up', .15)]: mh.target(v, E_ + n, w)
for s in 'lr':
    for n, w in [('cheek-volume-decr', .45), ('cheek-bones-incr', .3), ('cheek-inner-decr', .3)]: mh.target(v, f'cheek/{s}-{n}', w)
    for n, w in [('eye-bag-incr', .35), ('eye-bag-in', .5), ('eye-scale-incr', .7)]: mh.target(v, f'eyes/{s}-{n}', w)
for n, w in [('mouth/mouth-laugh-lines-in', .3), ('mouth/mouth-scale-horiz-incr', .35), ('head/head-fat-decr', .15)]: mh.target(v, n, w)
f, ft = mh.tri(G['body'])
RIG = json.load(open(mh.D + 'rigs/default.mhskel'))
W = json.load(open(mh.D + 'rigs/default_weights.mhw'))['weights']
joint = lambda n, v: v[RIG['joints'][n]].mean(0)
bone = lambda b, v: (joint(RIG['bones'][b]['head'], v), joint(RIG['bones'][b]['tail'], v))
def chain(b):
    while b: yield b; b = RIG['bones'][b]['parent']
def weights(top):
    """gewicht van een bot en alles wat eraan hangt"""
    w = np.zeros(len(v))
    for b, l in W.items():
        if l and top in chain(b): a = np.array(l); w[a[:, 0].astype(int)] += a[:, 1]
    return np.clip(w, 0, 1)
def rot(ax, a):
    ax = np.asarray(ax, float) / np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def between(a, b):
    a = a / np.linalg.norm(a); b = np.asarray(b, float) / np.linalg.norm(b); c = np.cross(a, b); return rot(c, np.arctan2(np.linalg.norm(c), a @ b)) if np.linalg.norm(c) > 1e-6 else np.eye(3)
def turn(v, w, R, c): return v + w[:, None] * ((v - c) @ R.T + c - v)
wj = weights('jaw')
def mouth(v, deg):
    """onderkaak open draaien"""
    v = turn(v, wj, rot([1, 0, 0], np.radians(deg)), bone('jaw', v)[0]); return v
shut, v = mouth(v, 5), mouth(v, 19)

if __name__ == '__main__':
    import cv2
    print('hoogte', np.ptp(v[np.unique(f)], 0)); h = bone('head', v); print('head', h, {b: bone(b, v)[0].round(2).tolist() for b in ('jaw', 'neck01', 'upperarm01.L', 'lowerarm01.L', 'wrist.L', 'spine01', 'root')})
    F = np.vstack([f] + [mh.tri(G[k])[0] for k in ('helper-upper-teeth', 'helper-lower-teeth', 'helper-l-eye', 'helper-r-eye', 'helper-tongue')])
    c = h[0] + [0, .55, 0]
    cv2.imwrite(mh.OUT + 'body.png', np.hstack([mh.shade(v, F, 500, 700, np.array([0, v[np.unique(f)][:, 1].mean(), 0]), 60)] + [mh.shade(q, F, 560, 700, c, 330, y) for q, y in ((shut, 0), (v, 0), (v, 45))])[:, :, ::-1])
