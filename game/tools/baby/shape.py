"""Houding, tanden, ogen, hansop en jutelap. `python3 shape.py` tekent het model van boven."""
import os, ctypes, numpy as np
from scipy.spatial import cKDTree
import body as B, mh
from body import bone, rot, between, turn, weights, G, vt, RIG
rng = np.random.default_rng(3)
S = 1024.                              # maat van de atlas waarin de rechthoeken staan
RECT = dict(head=(0, 0, 640, 660), handL=(0, 664, 300, 232), handR=(304, 664, 300, 232), gown=(644, 0, 380, 420),
            eye=(644, 424, 120, 120), teeth=(768, 424, 120, 60), flesh=(768, 488, 120, 56),
            foreL=(644, 548, 186, 186), foreR=(834, 548, 186, 186), neck=(644, 738, 376, 150))
BED = dict(blanket=(0, 0, 1024, 1024), mattress=(1028, 4, 1016, 512), pillow=(1028, 520, 640, 460), edge=(1672, 520, 372, 200))   # tweede atlas, 2048 x 1024
SIDE = (('L', 1), ('R', -1))
MAT = -.62                             # bovenkant van het matras (z, in dm)
# ---- armen omhoog, vingers als klauwtjes ----
def pose(v, detail=True):
    v = turn(v, weights('neck02'), rot([1, 0, 0], .24), bone('neck02', v)[0])               # hoofd op het kussen
    for s, sg in SIDE:
        for b, tgt in (('upperarm01', (.95 * sg, -.30, .12 if sg > 0 else .22)), ('lowerarm01', (.30 * sg, .62, .72) if sg > 0 else (.12 * sg, .42, .90))):
            w = weights(f'{b}.{s}'); c = bone(f'{b}.{s}', v)[0]; e = bone('lowerarm01.' + s if b[0] == 'u' else 'wrist.' + s, v)[0]
            v = turn(v, w, between(e - c, tgt), c)
        # onderarm om zijn as, zodat de handpalm naar binnen en naar het voeteneind wijst
        c = bone('lowerarm02.' + s, v)[0]; ax = bone('wrist.' + s, v)[0] - bone('lowerarm01.' + s, v)[0]
        for b, a in (('lowerarm02', TW[s] * .5), ('wrist', TW[s] * .5)): v = turn(v, weights(f'{b}.{s}'), rot(ax, a), c)
        w = bone('wrist.' + s, v)[0]; n = np.cross(bone('finger2-1.' + s, v)[0] - w, bone('finger5-1.' + s, v)[0] - w) * sg
        k = np.cross(bone('finger3-1.' + s, v)[0] - w, n); v = turn(v, weights('wrist.' + s), rot(k, -.35 if sg > 0 else -.2), w)
        for f, cur in zip(range(1, 6), [(.1, .3, .4), (.05, .75, .6), (.25, .85, .65), (.35, .8, .7), (.2, .95, .6)]):
            for j in range(1, 4):
                b = f'finger{f}-{j}.{s}'; a, t = bone(b, v); n = np.cross(bone('finger2-1.' + s, v)[0] - bone('wrist.' + s, v)[0], bone('finger5-1.' + s, v)[0] - bone('wrist.' + s, v)[0]) * sg
                v = turn(v, weights(b), rot(np.cross(t - a, n), cur[j - 1] * (1.15 if sg > 0 else .8) * CS), a)
    # beentjes iets opgetrokken en uit elkaar
    for s, sg in SIDE:
        for b, e, tgt in (('upperleg01', 'lowerleg01', (.10 * sg, -.95, .30)), ('lowerleg01', 'foot', (-.02 * sg, -.95, -.35))):
            c = bone(f'{b}.{s}', v)[0]; v = turn(v, weights(f'{b}.{s}'), between(bone(f'{e}.{s}', v)[0] - c, tgt), c)
    return v
TW = dict(L=1.0, R=-1.0); CS = -1
def sunk(v):
    """ingevallen oogkassen en slapen"""
    v = v.copy(); sk = np.unique(B.f)
    for k in 'lr':
        e = v[np.unique(mh.tri(G[f'helper-{k}-eye'])[0])].mean(0); q = v[sk]; r = np.hypot((q[:, 0] - e[0]), (q[:, 1] - e[1]) * 1.15); fr = np.clip((q[:, 2] - e[2] + .12) / .16, 0, 1)
        v[sk, 2] -= .05 * np.exp(-((r - .25) / .075) ** 2) * fr
        v[sk, 0] -= np.sign(e[0]) * .035 * np.exp(-((q[:, 0] - np.sign(e[0]) * .72) / .15) ** 2 - ((q[:, 1] - e[1] - .22) / .2) ** 2 - ((q[:, 2] - .25) / .25) ** 2)
    return v
V = pose(sunk(B.shut)); VO = pose(sunk(B.v)); f, ft = B.f, B.ft
JP = dict(root=[0, -4.6, 0], head=bone('neck03', V)[0])
for s, _ in SIDE: JP.update({'arm' + s: bone('upperarm01.' + s, V)[0], 'fore' + s: bone('lowerarm01.' + s, V)[0], 'hand' + s: bone('wrist.' + s, V)[0]})
JP = {k: np.array(x, float) for k, x in JP.items()}; BN = list(JP); PAR = dict(head='root')
for s, _ in SIDE: PAR.update({'arm' + s: 'root', 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s})
W0 = np.zeros((len(V), len(BN))); W0[:, 1] = weights('neck03') + .5 * (weights('neck01') - weights('neck03'))
for s, _ in SIDE:
    a, b, c = weights('upperarm01.' + s), weights('lowerarm01.' + s), weights('wrist.' + s); W0[:, BN.index('arm' + s)] = a - b; W0[:, BN.index('fore' + s)] = b - c; W0[:, BN.index('hand' + s)] = c
W0[:, 0] = 1 - W0[:, 1:].sum(1)

parts = []
def part(name, P, F, T, W, open_=None, **k):
    """hoekpunten met eigen textuurplek: punt- en textuurnummers samenvoegen"""
    N = mh.normals(P, F[0]); key = F[0].astype(np.int64) * (len(T) + 1) + F[1]; u, inv = np.unique(key, return_inverse=True); i, j = u // (len(T) + 1), u % (len(T) + 1)
    p = dict(name=name, V=P[i], N=N[i], T=T[j], F=inv.reshape(-1, 3), W=W[i], VO=None, src=i)
    if open_ is not None: p['VO'] = open_[i]; p['NO'] = mh.normals(open_, F[0])[i]
    p.update(k); parts.append(p); return p
def fit(T, name, pad=4):
    x, y, w, h = RECT[name]; lo, hi = T.min(0), T.max(0); k = min((w - 2 * pad) / (hi[0] - lo[0]), (h - 2 * pad) / (hi[1] - lo[1])); return (T - lo) * k + [x + pad, y + pad]
cen = V[f].mean(1); uv0 = vt * [1, -1] + [0, 1]; cu = uv0[ft].mean(1)
# hoofd en hals; het gezicht krijgt meer plek in de textuur dan de schedel
wh = weights('neck01')[f].min(1) > .02
inside = (cu[:, 1] > .85) | (cu[:, 0] < .2); isl = (cu[:, 0] > .6) & (cu[:, 1] < .86)
sel = wh & isl
def warp(q): c, s = np.array([.835, .517]), np.array([.10, .10]); return np.arcsinh((q - c) / s)
part('head', V, (f[sel], ft[sel]), fit(warp(uv0), 'head') if 0 else (lambda t: (lambda lo, hi: (t - lo) / (hi - lo).max() * 632 + [4, 4])(t[np.unique(ft[sel])].min(0), t[np.unique(ft[sel])].max(0)))(warp(uv0)), W0, VO)
def stretch(t, sel, name, pad=5): x, y, w, h = RECT[name]; u = t[np.unique(ft[sel])]; lo, hi = u.min(0), u.max(0); return (t - lo) / (hi - lo) * [w - 2 * pad, h - 2 * pad] + [x + pad, y + pad]
neck = wh & ~isl & ~inside; part('neck', V, (f[neck], ft[neck]), stretch(uv0, neck, 'neck'), W0, VO)
rest = wh & ~isl & (cen[:, 1] > JP['head'][1] - .2) & inside
x, y, w, h = RECT['flesh']; fl = np.array([[x + w / 2, y + h / 2]])
part('flesh', V, (f[rest], np.zeros_like(f[rest])), fl, W0, VO)
def onto(t, sel, name, pad=5):
    x, y, w, h = RECT[name]; u = t[np.unique(ft[sel])]; lo, hi = u.min(0), u.max(0); return (t - lo) * min((w - 2 * pad) / (hi - lo)[0], (h - 2 * pad) / (hi - lo)[1]) + [x + pad, y + pad]
for s, sg in SIDE:
    wr = weights('wrist.' + s)[f].min(1); hs = (wr > .3) & (cu[:, 1] > .78); part('hand' + s, V, (f[hs], ft[hs]), onto(uv0, hs, 'hand' + s), W0)
    arm = (weights('lowerarm02.' + s)[f].min(1) > .3) & ~hs; part('fore' + s, V, (f[arm], ft[arm]), stretch(uv0, arm, 'fore' + s), W0)
hw = np.eye(len(BN))[1]
# ogen
for k in 'lr':
    ff = mh.tri(G[f'helper-{k}-eye'])[0]; ids = np.unique(ff); e = V[ids].mean(0); r = np.ptp(V[ids][:, 0]) / 2; x, y, w, h = RECT['eye']
    keep = V[ff].mean(1)[:, 2] > e[2] - r * .1; T = np.zeros((len(V), 2)); T[:] = (V[:, :2] - e[:2]) / r * [1, -1] * 54 + [x + 60, y + 60]; part('eye', V, (ff[keep], ff[keep]), T, np.tile(hw, (len(V), 1)), V)
# tanden: kleine, scheve puntjes langs de kaakboog
def teeth():
    P, F, T, O = [], [], [], []
    for grp, sg, n in (('helper-upper-teeth', -1, 11), ('helper-lower-teeth', 1, 10)):
        ids = np.unique(mh.tri(G[grp])[0]); q, qo = V[ids], VO[ids]
        for i in range(n):
            a = (i - (n - 1) / 2) / (n - 1) * 1.62 + rng.normal(0, .04); c = q.mean(0); xw = np.ptp(q[:, 0]) / 2 * .93
            px = np.sin(a) * xw; front = q[np.argsort(abs(q[:, 0] - px))[:14]]; fr = front[np.argmax(front[:, 2])]; j = ids[np.where((q == fr).all(1))[0][0]]
            edge = (front[:, 1].min() if sg < 0 else front[:, 1].max()); L = (.075 + .04 * rng.random()) * (1.25 if i in (2, n - 3) else 1) * (.55 if rng.random() < .12 else 1); wd = xw * np.cos(a * .55) * .17 * (.85 + .3 * rng.random())
            top = np.array([px, edge - sg * .07, fr[2] - .05]); dr = np.array([rng.normal(0, .13), sg, rng.normal(-.05, .06)]); t = np.array([np.cos(a), 0, -np.sin(a) * .8]); t /= np.linalg.norm(t); d = np.cross(t, [0, 1, 0]); o = len(P)
            for r_, y_ in ((.95, 0), (1.05, .35), (.8, .68), (.42, .9), (.1, 1.)):
                for m in range(8): an = m / 8 * 2 * np.pi; p = top + dr * L * 1.3 * y_ + (t * np.cos(an) * wd * .55 + d * np.sin(an) * wd * .42) * r_; P.append(p); O.append(p + VO[j] - V[j]); T.append([RECT['teeth'][0] + 4 + (i * 10.5 + m / 8 * 9.) % 112, RECT['teeth'][1] + 4 + y_ * 52])
            for r_ in range(4):
                for m in range(8): a_, b_ = o + r_ * 8 + m, o + r_ * 8 + (m + 1) % 8; F += [(a_, a_ + 8, b_), (b_, a_ + 8, b_ + 8)][::1]
    F = np.array(F); P = np.array(P); c = P[F].mean(1); n_ = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); blk = P.reshape(-1, 40, 3).mean(1).repeat(40, 0)[F[:, 0]]; fl_ = ((c - blk) * n_).sum(1) < 0; F[fl_] = F[fl_][:, ::-1]
    part('teeth', P, (F, F), np.array(T), np.tile(hw, (len(P), 1)), np.array(O))
teeth()
for grp in ('helper-tongue',):
    ff = mh.tri(G[grp])[0]; part('tongue', V, (ff, np.zeros_like(ff)), fl, np.tile(hw, (len(V), 1)), VO)

# ---- stof ----
_c = ctypes.CDLL(os.path.dirname(os.path.abspath(__file__)) + '/cloth.so'); P_ = lambda a: a.ctypes.data_as(ctypes.c_void_p); F_ = ctypes.c_float
def field(V, F, lo, hi, c):
    """afstand tot het lijf op een rooster (binnen negatief)"""
    N = mh.normals(V, F); b = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3] * 3]); pts = np.einsum('kb,fbi->fki', b, V[F]).reshape(-1, 3); nn = np.einsum('kb,fbi->fki', b, N[F]).reshape(-1, 3)
    n = np.ceil((np.array(hi) - lo) / c).astype(int); g = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * c for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d, i = cKDTree(pts).query(g, k=4, workers=-1); s = np.einsum('nki,nki->nk', g[:, None] - pts[i], nn[i]).sum(1); return np.where(s < 0, -d[:, 0], d[:, 0]).astype(np.float32).copy(), n.astype(np.int32), np.array(lo, np.float32)
LO, HI, C = [-3.2, -9.2, -1.6], [3.2, -1.2, 2.6], .066
sdf, gn, go = field(V, f, LO, HI, C)
def sim(X, im, E, L, K, thick, floor, steps, iters, g, fric, selfr=0):
    X = X.astype(np.float32).copy(); im = im.astype(np.float32); E = E.astype(np.int32).copy(); L = L.astype(np.float32); K = K.astype(np.float32)
    _c.cloth(P_(X), P_(im), len(X), P_(E), P_(L), P_(K), len(E), P_(sdf), P_(gn), P_(go), F_(C), F_(thick), F_(floor), steps, iters, F_(g), F_(fric), F_(selfr)); return X.astype(float)
def edges(F): e = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); return np.unique(e, axis=0)
def bends(F):
    d = {}; o = []
    for t in F:
        for k in range(3):
            q = tuple(sorted((t[k], t[(k + 1) % 3]))); z = t[(k + 2) % 3]
            if q in d: o.append((d[q], z))
            else: d[q] = z
    return np.array(o)
def subdiv(P, F, extra):
    e = np.sort(np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1).reshape(-1, 2), 1); u, inv = np.unique(e, axis=0, return_inverse=True); m = inv.reshape(-1, 3) + len(P); a, b, c = F.T
    return np.vstack([P, P[u].mean(1)]), np.vstack([np.c_[a, m[:, 0], m[:, 2]], np.c_[m[:, 0], b, m[:, 1]], np.c_[m[:, 2], m[:, 1], c], m]), [np.vstack([x, x[u].mean(1)]) for x in extra]
def gown():
    hy = weights('neck01'); fw = np.maximum(weights('wrist.L'), weights('wrist.R')); lg = np.maximum(weights('lowerleg01.L'), weights('lowerleg01.R'))
    s = (hy[f].max(1) < .55) & (fw[f].max(1) < .12) & (lg[f].max(1) < .3); F = f[s]; FT = ft[s]
    u = np.unique(F); re = -np.ones(len(V), int); re[u] = np.arange(len(u)); F1 = re[F]; P = V[u]; N = mh.normals(V, f)[u]
    tu = np.zeros((len(u), 2)); tu[F1.ravel()] = uv0[FT.ravel()]                       # romp ligt als één stuk in de textuur
    seam = np.zeros(len(u)); mn = np.full((len(u), 2), 9.); mx = -mn; np.minimum.at(mn, F1.ravel(), uv0[FT].reshape(-1, 2)); np.maximum.at(mx, F1.ravel(), uv0[FT].reshape(-1, 2)); print('naad', (np.ptp(np.stack([mn, mx]), 0).max(1) > .01).sum())
    # ruim om het lijf: de stof is een maat te groot en zakt in plooien
    X, F2, ex = subdiv(P + N * .15, F1, [W0[u], np.c_[hy[u], fw[u]]]); W, q = ex; E = edges(F2)
    n1 = np.bincount(E.ravel(), minlength=len(X))[:, None]; bd = np.zeros(len(X), bool); e3 = np.sort(np.vstack([F2[:, [0, 1]], F2[:, [1, 2]], F2[:, [2, 0]]]), 1); ue, ct = np.unique(e3, axis=0, return_counts=True); bd[ue[ct == 1].ravel()] = 1
    def smooth(X, k, it):
        for _ in range(it): a = np.zeros_like(X); np.add.at(a, E[:, 0], X[E[:, 1]]); np.add.at(a, E[:, 1], X[E[:, 0]]); X = X + (a / n1 - X) * k * (~bd)[:, None]
        return X
    X = smooth(X, .5, 40); ln = lambda A, i: np.linalg.norm(A[i[:, 0]] - A[i[:, 1]], axis=1); Lr = ln(X, E); Bn = bends(F2); im = np.ones(len(X)); im[q[:, 0] > .5] = 0
    # ruimte in de lengte van mouwen en lijfje, in brede golven zodat het plooien worden en geen kreukels
    g_ = .5 + .5 * np.sin(X[E[:, 0], 1] * 7 + 2 * np.sin(X[E[:, 0], 0] * 3)); wide = 1 + (.16 + .26 * g_) * np.clip((Lr - .035) / .04, 0, 1)
    Y = sim(X + smooth(rng.normal(0, .12, X.shape), .5, 3), im, np.vstack([E, Bn]), np.r_[Lr * wide, ln(X, Bn) * 1.05], np.r_[np.full(len(E), .8), np.full(len(Bn), .3)], .07, MAT + .03, 90, 10, .0035, .25, 0)
    Y = smooth(Y, .5, 2); be = ue[ct == 1]                                              # boorden langs zichzelf gladstrijken
    for _ in range(10): a = np.zeros_like(Y); c = np.zeros((len(Y), 1)); np.add.at(a, be[:, 0], Y[be[:, 1]]); np.add.at(a, be[:, 1], Y[be[:, 0]]); np.add.at(c, be.ravel(), 1); Y = np.where(c > 0, Y * .4 + a / np.maximum(c, 1) * .6, Y)
    # textuur ook onderverdelen (naden blijven los)
    tt, i2 = np.unique(np.c_[F1.ravel(), FT.ravel()], axis=0, return_inverse=True); T1 = uv0[tt[:, 1]]; FT1 = i2.reshape(-1, 3); T2, FT2, _ = subdiv(T1, FT1, [])
    x, y, w, h = RECT['gown']; lo, hi = T2.min(0), T2.max(0); T2 = (T2 - lo) / (hi - lo) * [w - 10, h - 10] + [x + 5, y + 5]
    return part('gown', Y, (F2, FT2), T2, W)
gown()
def blanket():
    global sdf
    from scipy.ndimage import gaussian_filter
    sdf = gaussian_filter(sdf.reshape(gn), (3.2, 2.2, 1.6)).ravel().copy()                 # jute is stijf: overspant de kuil tussen de beentjes
    nx, ny = 92, 104; w, h = 5.2, 5.0; u, t = np.meshgrid(np.linspace(0, 1, nx), np.linspace(0, 1, ny)); u, t = u.ravel(), t.ravel(); a = -.16
    X = (u - .5) * w; Y = -t * h; k = .74                                              # iets ineengeschoven: hij valt in plooien
    n = lambda f1, f2, ph: np.sin(X * f1 + ph + 1.3 * np.sin(Y * f2 + ph)); g_ = X * .75 + Y * .66; Z = 1.05 + .26 * np.sin(g_ * 3.1 + 1.6 * np.sin(Y * .9 + X * .5)) + .13 * np.sin(g_ * 6.3 - X * 1.2 + 2 * np.sin(Y * 1.3)) + .10 * n(3.3, 1.1, 1); rest = np.stack([X, Y], 1)
    x_ = (X * np.cos(a) - Y * np.sin(a)) * k - .12; y_ = (X * np.sin(a) + Y * np.cos(a)) * k - 4.72; top = np.exp(-t * 9); y_ -= top * .15 * np.sin(X * 5); P = np.stack([x_, y_, Z + top * .15 * (1 + np.sin(X * 7))], 1)
    i = np.arange(nx * ny).reshape(ny, nx); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); F = np.vstack([q[:, [0, 2, 1]], q[:, [0, 3, 2]]])
    pr = lambda a, b: np.stack([a.ravel(), b.ravel()], 1); E = np.vstack([pr(i[:, :-1], i[:, 1:]), pr(i[:-1], i[1:])]); D = np.vstack([pr(i[:-1, :-1], i[1:, 1:]), pr(i[:-1, 1:], i[1:, :-1])]); Q = np.vstack([pr(i[:, :-3], i[:, 3:]), pr(i[:-3], i[3:])]); A = np.vstack([E, D, Q]); L = np.linalg.norm(rest[A[:, 0]] - rest[A[:, 1]], axis=1)
    Y_ = sim(P, np.ones(len(P)), A, L, np.r_[np.full(len(E), .95), np.full(len(D), .3), np.full(len(Q), .22)], .13, MAT + .045, 150, 12, .006, .75, .06)
    part('blanket', Y_, (F, F), np.stack([u, t], 1) * 1016 + 4, np.tile(np.eye(len(BN))[0], (len(P), 1)))
blanket()
def slab(name, nx, ny, w, l, cy, fn):
    """kussen of matras: bovenkant als rooster, zijkanten rond naar beneden"""
    a, b = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(-1, 1, ny)); a, b = a.ravel(), b.ravel(); P = fn(a, b, w, l); P[:, 1] += cy
    i = np.arange(nx * ny).reshape(ny, nx); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); F = np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    x, y, W_, H_ = BED[name]; T = np.stack([(a + 1) / 2 * W_ + x, (1 - b) / 2 * H_ + y], 1) if name == 'pillow' else np.stack([(1 - b) / 2 * W_ + x, (a + 1) / 2 * H_ + y], 1)
    part(name, P, (F, F), T, np.tile(np.eye(len(BN))[0], (len(P), 1)))
Lm, Wm, CY = 8.52, 4.15, -5.82
wv = lambda x, y: np.sin(x * 2.3 + 1.7 * np.sin(y * 1.1)) * np.sin(y * 1.9 + x * .7)
bt = np.sort(V[np.unique(f)][:, 2]); tree = cKDTree(V[np.unique(f)][:, :2])
def under(P, top, soft):
    """ingedrukt waar het lijf ligt"""
    sk = np.unique(f); d, i = cKDTree(V[sk][:, :2]).query(P[:, :2], k=24, distance_upper_bound=.3); z = np.where(np.isfinite(d), np.r_[V[sk][:, 2], 9][np.minimum(i, len(sk))], 9).min(1); return np.minimum(top, z - soft)
def mattress(a, b, w, l):
    s = lambda t, r, e: np.sign(t) * np.where(abs(t) < r, abs(t) / r * (1 - e), 1 - e + e * np.sin((abs(t) - r) / (1 - r) * np.pi / 2)); ex, ey = .05, .024
    x, y = s(a, .9, ex) * w / 2, s(b, .95, ey) * l / 2; dr = np.maximum((abs(a) - .9) / .1, 0) ** 2 + np.maximum((abs(b) - .95) / .05, 0) ** 2; P = np.stack([x, y, MAT + .035 * wv(x, y) - .02 - .9 * np.clip(dr, 0, 1) ** 1.5], 1); Q = P + [0, CY, 0]; P[:, 2] = np.where(dr > 0, P[:, 2], under(Q, P[:, 2], .0)); return P
slab('mattress', 60, 100, Wm, Lm, CY, mattress)
PC = -2.62
def pillow(a, b, w, l):
    k = np.clip(1 - np.maximum(abs(a) ** 2.6, abs(b) ** 2.6), 0, 1) ** .42 * np.clip(1 - .25 * (a * b) ** 2, 0, 1); pin = 1 - .07 * (1 - abs(a) ** 2) * abs(b) ** 6; pil = 1 - .06 * (1 - abs(b) ** 2) * abs(a) ** 6
    x, y = a * w / 2 * pil, b * l / 2 * pin; cr = .05 * np.sin(np.arctan2(b, a) * 13 + 2 * np.sin(a * 5)) * np.hypot(a, b) ** 2 * k + .03 * wv(x * 2.4, y * 3)
    P = np.stack([x, y, MAT - .02 + (.62 + cr) * k], 1); c, s_ = np.cos(.07), np.sin(.07); P[:, :2] = P[:, :2] @ np.array([[c, s_], [-s_, c]]); Q = P + [0, PC, 0]; z = under(Q, P[:, 2], .03); g = z.reshape(-1, NX)
    import cv2; g2 = cv2.GaussianBlur(g, (0, 0), 2.6); P[:, 2] = np.where(k > 0, g2.ravel(), P[:, 2]); return P
NX = 80
slab('pillow', NX, 64, 3.3, 2.2, PC, pillow)
if __name__ == '__main__':
    import cv2, sys
    print({p['name']: (len(p['V']), len(p['F'])) for p in parts}); print({k: x.round(2).tolist() for k, x in JP.items()}); print('achterkant hoofd', V[np.unique(f)][V[np.unique(f)][:, 1] > -3][:, 2].min(), 'rug', V[np.unique(f)][V[np.unique(f)][:, 1] < -3.5][:, 2].min())
    COL = dict(gown=(190, 180, 150), blanket=(150, 120, 80), teeth=(240, 230, 190), eye=(255, 255, 255), flesh=(120, 40, 40), tongue=(140, 50, 50)); o = 0; Fs = []; Vs = []; Cs = []
    for p in parts: Fs.append(p['F'] + o); Vs.append(p['V']); Cs.append(np.tile(COL.get(p['name'], (200, 170, 165)), (len(p['V']), 1))); o += len(p['V'])
    A = np.vstack(Vs); F = np.vstack(Fs); K = np.vstack(Cs).astype(float); tilt = lambda a: (A - [0, -4.8, 0]) @ rot([1, 0, 0], a).T
    cv2.imwrite(mh.OUT + 'shape.png', np.hstack([mh.shade(A, F, 700, 1000, np.array([0, -4.9, 0]), 135, 0, K), mh.shade(tilt(-.9), F, 700, 1000, np.array([0, .2, .3]), 135, 0, K), mh.shade(A, F, 700, 1000, np.array([0, -4.9, 0]), 135, 60, K)])[:, :, ::-1])
    cv2.imwrite(mh.OUT + 'face.png', mh.shade(A, F, 900, 900, np.array([0, -2.75, 0]), 480, 20, K)[:, :, ::-1])
