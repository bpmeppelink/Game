"""Huid, stof en vuil voor de zombiebaby; schrijft het ruwe model.  python3 tex.py <uit>"""
import json, struct, sys, numpy as np, cv2
import shape as s
from shape import mh, parts, RECT, BED, BN, PAR, JP, V, MAT, CY
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
f32 = np.float32; rng = np.random.default_rng(12); K = 2   # atlas op dubbele maat: 2048 x 2048 en 2048 x 1024
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
rgb = lambda *c: np.array(c, f32) / 255
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(t) == 2 else t)
def blur(a, k):
    if k < 8: return cv2.GaussianBlur(a, (0, 0), k)
    q = max(2, int(k / 4)); h, w = a.shape[:2]; return cv2.resize(cv2.GaussianBlur(cv2.resize(a, (max(4, w // q), max(4, h // q)), interpolation=cv2.INTER_AREA), (0, 0), k / q), (w, h))
def N(h, w, k):
    q = max(1, k / 3); a = cv2.GaussianBlur(rng.standard_normal((int(h / q) + 8, int(w / q) + 8)).astype(f32), (0, 0), min(k, 3)); a = cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC); return (a - a.mean()) / a.std()
fbm = lambda h, w, k, o=4: sum(N(h, w, max(.7, k / 2 ** i)) * .55 ** i for i in range(o)) / 1.2
_g = {}
def n3(P, freq, seed):
    """vlekken in de ruimte: geen naden tussen stukken textuur"""
    if seed not in _g: g = gaussian_filter(np.random.default_rng(seed).standard_normal((32, 32, 32)).astype(f32), 1, mode='wrap'); _g[seed] = g / g.std()
    return map_coordinates(_g[seed], [np.mod(P[..., k] * freq + k * 7.3 + 100, 32) for k in range(3)], order=1, mode='wrap')
f3 = lambda P, freq, seed, o=4: sum(n3(P, freq * 2.1 ** i, seed + i) * .6 ** i for i in range(o)) / 1.3
def bake(ps, rect, k=K):
    x, y, w, h = [q * k for q in rect]; P = np.zeros((h, w, 3), f32); Nn = P.copy(); M = np.zeros((h, w), bool)
    for p in ps:
        z, i, b = mh.rast(np.c_[p['T'] * k - [x, y], np.zeros(len(p['T']))], p['F'], w, h); m = i >= 0; t = p['F'][i[m]]; P[m] = (p['V'][t] * b[m][..., None]).sum(1); Nn[m] = (p['N'][t] * b[m][..., None]).sum(1); M |= m
    return P, Nn, M
def spread(c, M, n=10):
    c = c.copy(); M = M.copy()
    for _ in range(n):
        k = cv2.blur(M.astype(f32), (3, 3)); a = cv2.blur((c * (M[..., None] if c.ndim == 3 else M)).astype(f32), (3, 3)); e = (~M) & (k > 1e-4); c[e] = a[e] / (k[e][:, None] if c.ndim == 3 else k[e]); M |= e
    return c
get = lambda n: [p for p in parts if p['name'] == n]
A1 = dict(col=np.zeros((2048, 2048, 3), f32) + .1, h=np.zeros((2048, 2048), f32), r=np.full((2048, 2048), .9, f32), mm=np.full((2048, 2048), 1., f32))
A2 = dict(col=np.zeros((1024, 2048, 3), f32) + .1, h=np.zeros((1024, 2048), f32), r=np.full((1024, 2048), .95, f32), mm=np.full((1024, 2048), 1., f32), a=np.ones((1024, 2048), f32))
def put(A, rect, k, c, h, r, mm):
    x, y, w, hh = [q * k for q in rect]; q = np.s_[y:y + hh, x:x + w]; A['col'][q] = c; A['h'][q] = h; A['r'][q] = r; A['mm'][q] = mm
eyes = [p['V'].mean(0) for p in get('eye')]; tt = get('teeth')[0]['V']; mo = tt.mean(0)
# ---- dode babyhuid ----
def skin(P, Nn, hand=False):
    d = f3(P, 1.1, 1); fine = f3(P, 7., 21); mot = f3(P, 2.6, 31)
    c = np.ones(P.shape, f32) * rgb(196, 176, 164); c = mix(c, np.broadcast_to(rgb(172, 160, 144), c.shape), sm(-.4, 1.2, d) * .7)       # vaal, geelgrijs
    c = mix(c, np.broadcast_to(rgb(138, 86, 88), c.shape), sm(.2, 1.6, mot) * .5); c = mix(c, np.broadcast_to(rgb(104, 82, 100), c.shape), sm(.2, 1.6, f3(P, 1.7, 41)) * .6)   # paarse en rode vlekken
    c *= (1 + .07 * fine + .05 * f3(P, 22., 51, 2))[..., None]
    v1 = f3(P, 1.5, 61, 3); vein = np.exp(-(v1 / .045) ** 2) * sm(-.3, .8, f3(P, 1.2, 71)); v2 = np.exp(-(f3(P, 3.1, 81, 2) / .06) ** 2) * sm(0, 1, f3(P, 1.4, 91)); c = mix(c, c * rgb(150, 118, 160), np.clip(vein * .95 + v2 * .7, 0, 1))   # adertjes
    h = fine * .10 + f3(P, 26., 101, 2) * .07 + vein * .12; r = .64 + .05 * d + .06 * fine
    # korsten en schaafplekken
    sc = f3(P, 3.4, 111, 5); k = sm(1.08, 1.42, sc + .25 * f3(P, 14, 121, 2)); rim = sm(.8, 1.12, sc) * (1 - k); c = mix(c, c * rgb(190, 96, 86), rim * .7); c = mix(c, np.broadcast_to(rgb(58, 24, 18), c.shape) * (1 + .5 * f3(P, 30., 131, 2))[..., None], k * .92); h = h + k * .5 + rim * .1; r = r * (1 - k) + .42 * k
    dirt = sm(.2, 1.7, f3(P, 1.9, 141, 5)); c = mix(c, np.broadcast_to(rgb(72, 58, 44), c.shape), dirt * .66); return c, h, r
def head():
    P, Nn, M = bake(get('head'), RECT['head']); c, h, r = skin(P, Nn); x, y, z = P[..., 0], P[..., 1], P[..., 2]
    Q = P.copy()
    for e in eyes:
        dx, dy = x - e[0], (y - e[1]) * 1.12; q = np.hypot(dx, dy) + .02 * f3(P, 3., 151); fr = sm(-.1, .15, z - e[2] + .2)
        c = mix(c, c * rgb(146, 122, 140), sm(.40, .20, q) * .62 * fr); c = mix(c, c * rgb(140, 92, 100), sm(.215, .165, q) * .75 * fr)          # donkere kringen, rode rand
        an = np.arctan2(dy, dx); h = h - .30 * np.maximum(0, np.sin(q * 62 + 1.5 * np.sin(an * 3))) * sm(.17, .24, q) * sm(.42, .28, q) * (dy < .02) * fr; r = r - .15 * sm(.21, .17, q) * fr
        h = h - .35 * np.exp(-((q - .30 - .03 * np.sin(an * 2)) / .012) ** 2) * (dy < 0) * fr
    dm = np.hypot((x - mo[0]) * .72, (y - mo[1]) * 1.1); fr = sm(-.35, 0, z - mo[2]); lip = sm(.215, .16, dm + .012 * f3(P, 6., 161)) * fr
    c = mix(c, np.broadcast_to(rgb(86, 40, 42), c.shape) * (1 + .25 * f3(P, 12., 171))[..., None], lip * .85); h = h - .4 * np.exp(-(np.sin(x * 60 + 2 * n3(P, 4, 181)) / .35) ** 2) * lip; r = r - .14 * lip
    bl = sm(.0, .9, .85 - dm * 2.0 + .55 * f3(P, 3.6, 191) - .5 * (y > mo[1] + .10)) * fr; run = sm(.5, 1.3, n3(P * np.array([1, .12, .3], f32), 9., 201)) * sm(.05, -.1, y - mo[1]) * sm(-.6, -.2, y - mo[1]) * sm(.42, .22, abs(x - mo[0] - .03)) * fr
    b = np.clip(bl * .55 + run * .8, 0, 1); c = mix(c, np.broadcast_to(rgb(54, 14, 11), c.shape) * (1 + .4 * f3(P, 9., 211))[..., None], b * .9); h = h + b * .12; r = r * (1 - b) + (.36 + .12 * f3(P, 5, 221)) * b   # opgedroogd bloed
    ns = np.hypot(x, (y - (eyes[0][1] - .42))); c = mix(c, c * rgb(150, 92, 92), sm(.17, .05, ns) * .6 * fr)
    # dun, vet babyhaar
    sc = sm(.36, .62, (y - eyes[0][1]) * .95 - z * .42 + .16 + .05 * f3(P, 2.2, 231)); hx = np.arctan2(x, .3 - z) * 5; hr = np.zeros(x.shape, f32)
    for f_, a_, sd in ((9., 1., 241), (15., .8, 242), (24., .6, 243)): hr += a_ * sm(.45, 1.3, n3(np.stack([hx + .35 * n3(P, 1.3, 244), y * .16 - z * .10, z * 0 + sd], -1).astype(f32), f_, sd))
    c = mix(c, np.broadcast_to(rgb(44, 32, 24), c.shape), np.clip(hr, 0, 1) * sc * .95); c = mix(c, c * rgb(178, 160, 150), sc * .6); h = h + np.clip(hr, 0, 1) * sc * .18
    ear = sm(.74, .84, abs(x)) * sm(-.1, -.3, z - eyes[0][2] + .3); c = mix(c, c * rgb(190, 120, 124), ear * .5)
    put(A1, RECT['head'], K, spread(c, M), spread(h, M), spread(np.clip(r, .25, .9), M), .30)
head()
for S in ('foreL', 'foreR', 'neck'): P, Nn, M = bake(get(S), RECT[S]); c, h, r = skin(P, Nn); put(A1, RECT[S], K, spread(c, M), spread(h, M), spread(np.clip(r, .3, .9), M), .45)
for S in 'LR':
    P, Nn, M = bake(get('hand' + S), RECT['hand' + S]); c, h, r = skin(P, Nn, True); wr = JP['hand' + S]; d = np.linalg.norm(P - wr, axis=-1); t = sm(.42, .85, d)
    c = mix(c, c * rgb(170, 100, 100), t * .8); fi = [s.bone(f'finger{k}-3.{S}', V)[1] for k in range(1, 6)]; q = np.min([np.linalg.norm(P - p, axis=-1) for p in fi], 0); c = mix(c, np.broadcast_to(rgb(52, 26, 22), c.shape), sm(.15, .03, q) * .8)
    b = sm(.5, 1.3, f3(P, 2.6, 301)); c = mix(c, np.broadcast_to(rgb(60, 18, 14), c.shape), b * .7); kn = f3(P, 11., 311); h = h + .2 * kn; r = r - .1 * b
    X, Y, W_, H_ = RECT['hand' + S]; plain = np.broadcast_to(rgb(140, 114, 110), c.shape); c = spread(c, M); c[~M & (blur(M.astype(f32), 3) < .02)] = rgb(140, 114, 110); put(A1, RECT['hand' + S], K, c, spread(h, M), spread(np.clip(r, .3, .9), M), .45)
# ---- hansop: vergeeld linnen, bloed bij de kraag, knoopjes ----
def linen(h, w, k=3.2, ang=0.):
    Y, X = np.mgrid[0:h, 0:w].astype(f32); wx, wy = N(h, w, 24) * .7, N(h, w, 24) * .7; sl = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(f32), (0, 0), sigmaX=8, sigmaY=.7); sl /= sl.std(); sv = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(f32), (0, 0), sigmaX=.7, sigmaY=8); sv /= sv.std()
    a, b = np.sin((X + wx) * 2 * np.pi / k), np.sin((Y + wy) * 2 * np.pi / k); return .5 + .11 * a * b + .10 * sl + .10 * sv
def gown():
    P, Nn, M = bake(get('gown'), RECT['gown']); h_, w_ = M.shape; x, y, z = P[..., 0], P[..., 1], P[..., 2]; t = linen(h_, w_); c = mix(np.broadcast_to(rgb(112, 100, 78), P.shape), np.broadcast_to(rgb(186, 172, 140), P.shape), np.clip(t, 0, 1)); h = t * .28; r = np.full(M.shape, .95, f32)
    g = sm(-.3, 1.5, f3(P, 1.2, 401, 5)); c = mix(c, c * rgb(190, 166, 126), g * .8); g = sm(.5, 1.6, f3(P, 2.3, 411, 5)); c = mix(c, c * rgb(160, 132, 98), g * .8)
    e = np.exp(-(abs(f3(P, 1.6, 421, 5) - .55) / .05) ** 2); c = mix(c, c * rgb(170, 134, 92), e * .6)                                     # randen van opgedroogde vlekken
    nk = JP['head'] + [0, -.15, .3]; d = np.linalg.norm((P - nk) * [1, .55, .7], axis=-1); b = sm(.1, .9, 0.75 - d * 1.15 + .6 * f3(P, 3.1, 431)) * (z > -.2); c = mix(c, np.broadcast_to(rgb(62, 22, 15), c.shape) * (.6 + .7 * t)[..., None], b * .5); r = r - b * .2
    b = sm(1.5, 2., f3(P, 2.1, 441, 5)); c = mix(c, np.broadcast_to(rgb(84, 50, 34), c.shape) * (.6 + .7 * t)[..., None], b * .8)
    fr = Nn[..., 2] > .2; pl = abs(x + .02 * np.sin(y * 9)); ln = np.exp(-((pl - .15) / .012) ** 2) * fr * (y < nk[1] - .1); c *= (1 - .5 * ln)[..., None]; h = h - ln * .8; st = np.exp(-((pl - .125) / .006) ** 2) * (np.sin(y * 130) > 0) * fr; c = mix(c, c * 1.3, st * .5); h += .35 * sm(.15, .13, pl) * fr
    for by in (-4.02, -4.38, -4.74): j = np.argmin(np.where(M & fr, np.hypot(x, y - by), 9)); cy, cx = divmod(j, w_); Yp, Xp = np.mgrid[0:h_, 0:w_]; q = np.hypot(Xp - cx, Yp - cy); k = sm(12.5, 11, q); hole = sm(2.9, 1.8, np.hypot(abs(Xp - cx) - 3.6, Yp - cy)); sh = np.exp(-((q - 14) / 2.5) ** 2); c = mix(c, c * .45, sh); c = mix(c, np.broadcast_to(rgb(150, 138, 112), c.shape), k); c = mix(c, c * .15, hole); h = h * (1 - k) + 1.3 * k - hole; r = r * (1 - k) + .5 * k
    hy = f3(P, 1.8, 451, 3); h = h + hy * 1.1 + 1.2 * np.exp(-(f3(P * np.array([.6, 1.5, 1], f32), 1.5, 461, 2) / .12) ** 2)                    # kleine kreukels
    c *= (1 + .08 * np.clip(hy, -1.5, 1.5))[..., None]; put(A1, RECT['gown'], K, spread(c, M), spread(h, M), spread(r, M), .45)
gown()
# ---- ogen, tanden, mond ----
x, y, w, h = [q * K for q in RECT['eye']]; Y, X = np.mgrid[0:h, 0:w].astype(f32); q = np.hypot(X - w / 2, Y - h / 2) / 108; an = np.arctan2(Y - h / 2, X - w / 2)
c = np.ones((h, w, 3), f32) * rgb(160, 158, 150); c = mix(c, np.broadcast_to(rgb(150, 96, 84), c.shape), sm(.55, 1.0, q + .06 * N(h, w, 14)) * .8); ve = sm(.75, 1.9, np.cos(an * 17 + 2.5 * N(h, w, 18)) + N(h, w, 7) * .55) * sm(.42, .8, q); c = mix(c, np.broadcast_to(rgb(120, 34, 28), c.shape), ve * .7)
iris = sm(.47, .40, q); c = mix(c, np.broadcast_to(rgb(166, 176, 182), c.shape) * (1 + .06 * np.sin(an * 60 + N(h, w, 6) * 2))[..., None], iris * .9); c = mix(c, c * .72, np.exp(-((q - .44) / .035) ** 2) * .8); c = mix(c, np.broadcast_to(rgb(128, 138, 146), c.shape), sm(.21, .13, q) * .55)
c = mix(c, np.broadcast_to(rgb(184, 188, 186), c.shape), sm(.3, 1.4, N(h, w, 16)) * .35 * sm(.6, .3, q)); put(A1, RECT['eye'], K, c, np.zeros((h, w)), np.full((h, w), .1), 1.)
x, y, w, h = [q * K for q in RECT['teeth']]; Y, X = np.mgrid[0:h, 0:w].astype(f32); t = Y / h; n = fbm(h, w, 9); c = mix(np.broadcast_to(rgb(70, 40, 24), (h, w, 3)), np.broadcast_to(rgb(196, 172, 122), (h, w, 3)), sm(.0, .55, t + .13 * n)); c = mix(c, np.broadcast_to(rgb(66, 34, 20), c.shape), sm(.6, 1.5, N(h, w, 5)) * .75); c = mix(c, np.broadcast_to(rgb(80, 14, 10), c.shape), sm(.3, .0, t + .1 * n) * .8); put(A1, RECT['teeth'], K, c, n * .2, np.full((h, w), .28), .3)
x, y, w, h = [q * K for q in RECT['flesh']]; put(A1, RECT['flesh'], K, np.ones((h, w, 3), f32) * rgb(66, 18, 18), np.zeros((h, w)), np.full((h, w), .35), 1.)
# ---- jutelap: grof geweven draden, gaten en rafels ----
def burlap():
    h, w = 1024, 1024; Y, X = np.mgrid[0:h, 0:w].astype(f32); k = 5.6; wx = N(h, w, 40) * 2.2 + N(h, w, 9) * .5; wy = N(h, w, 40) * 2.2 + N(h, w, 9) * .5; U, Q = (X + wx) / k, (Y + wy) / k; iu, iq = np.floor(U).astype(int), np.floor(Q).astype(int); fu, fq = U - iu - .5, Q - iq - .5
    ru, rq = rng.random(400).astype(f32), rng.random(400).astype(f32); wu, wq = .30 + .16 * ru[iu % 400], .30 + .16 * rq[iq % 400]; over = (iu + iq) % 2 == 0
    pu = np.clip(1 - (fu / wu) ** 2, 0, 1) ** .5; pq = np.clip(1 - (fq / wq) ** 2, 0, 1) ** .5; hu = pu * (.6 + .4 * np.where(over, np.cos(fq * np.pi), -.6 * np.cos(fq * np.pi) + .2)); hq = pq * (.6 + .4 * np.where(~over, np.cos(fu * np.pi), -.6 * np.cos(fu * np.pi) + .2)); t = np.maximum(hu, hq); top = hu > hq
    tone = np.where(top, ru[iu % 400], rq[iq % 400]); fib = np.where(top, np.sin((Y * 1.1 + X * 1.6) + N(h, w, 3)), np.sin((X * 1.1 + Y * 1.6) + N(h, w, 3)))
    c = mix(np.broadcast_to(rgb(92, 68, 42), (h, w, 3)), np.broadcast_to(rgb(178, 142, 94), (h, w, 3)), np.clip(.25 + .45 * tone + .10 * fib + .16 * fbm(h, w, 60), 0, 1)) * (.28 + .72 * np.clip(t, 0, 1))[..., None]
    g = sm(-.2, 1.6, fbm(h, w, 90, 5)); c = mix(c, c * rgb(178, 160, 136), g * .8); s2 = fbm(h, w, 60, 5); c = mix(c, c * rgb(160, 130, 104), sm(.7, 1.5, s2) * .7); e = np.exp(-((s2 - .75) / .06) ** 2); c = mix(c, c * .6, e * .5); bl = sm(1.9, 2.4, fbm(h, w, 46, 5)); c = mix(c, np.broadcast_to(rgb(56, 18, 12), c.shape) * (.4 + .7 * t)[..., None], bl * .7)
    # gaten: eerst dunner geweven, dan open met losse draden
    nn = fbm(h, w, 22, 4); hole = np.zeros((h, w), f32)
    for cx, cy, a, b, r_ in [(.62, .20, 34, 20, .4), (.40, .42, 22, 30, -.3), (.70, .52, 44, 22, .9), (.33, .72, 26, 20, 0), (.56, .80, 40, 26, -.6), (.84, .34, 20, 16, .2), (.20, .30, 24, 15, 1.1), (.50, .60, 13, 11, 0), (.78, .74, 16, 24, .3)]:
        dx, dy = X - cx * w, Y - cy * h; p, q = dx * np.cos(r_) + dy * np.sin(r_), -dx * np.sin(r_) + dy * np.cos(r_); hole = np.maximum(hole, 1.5 - np.hypot(p / a, q / b) + nn * .22)
    ed = np.minimum(np.minimum(X, w - 1 - X), np.minimum(Y, h - 1 - Y)); eu = np.where(np.minimum(X, w - 1 - X) < np.minimum(Y, h - 1 - Y), 1, 0); lt = 8 + 7 * N(h, w, 26) + 22 * np.where(eu == 1, rq[iq % 400], ru[iu % 400]) ** 1.5; body = ed > 30 + 7 * N(h, w, 30)
    fringe = np.where(eu == 1, pq > .25, pu > .25) & (ed > lt); al = np.where(body, 1., fringe.astype(f32)); op = sm(.45, .55, hole); keep = ((pu > .3) & (ru[iu % 400] > .62) | (pq > .3) & (rq[iq % 400] > .66)) & (hole < 1.02); al = al * np.where(op > .5, keep, 1.); gap = (t < .16) & (fbm(h, w, 30) > -.2); al = np.where(gap, 0, al)
    c = mix(c, c * .62, sm(.1, .5, hole) * (1 - op)); return c, t * 1.0 + .5 * fbm(h, w, 40, 3), al
c, h, al = burlap(); q = np.s_[0:1024, 0:1024]; A2['col'][q] = c; A2['h'][q] = h; A2['a'][q] = al; A2['mm'][q] = .62
# ---- matras en kussen: vergeeld, kringen, scheuren met vulling ----
def tick(rect, seed, base, tears, pipe):
    x, y, w, h = rect; Y, X = np.mgrid[0:h, 0:w].astype(f32); t = linen(h, w, 2.6); c = mix(np.broadcast_to(base * .72, (h, w, 3)), np.broadcast_to(base * 1.12, (h, w, 3)), np.clip(t, 0, 1)).astype(f32); ht = t * .15 + fbm(h, w, 40, 4) * 1.0; r = np.full((h, w), .95, f32)
    c = mix(c, c * rgb(214, 194, 150), sm(-.6, 1.4, fbm(h, w, 90, 5)) * .7); a = fbm(h, w, 70, 6)
    for lv, st in ((.5, .3), (1.0, .35), (1.5, .4)): c = mix(c, c * rgb(214, 186, 142), sm(lv, lv + .05, a) * .5); c = mix(c, c * rgb(140, 96, 56), np.exp(-((a - lv - .03) / .035) ** 2) * st)   # kringen
    c = mix(c, c * rgb(130, 112, 90), sm(.8, 1.9, fbm(h, w, 34, 5)) * .7); b = sm(2.1, 2.5, fbm(h, w, 30, 5)); c = mix(c, np.broadcast_to(rgb(66, 24, 16), c.shape) * (.6 + .6 * t)[..., None], b * .75); c = mix(c, c * .5, (sm(2.1, 2.5, N(h, w, 1.4)) * .6))
    for cx, cy, a_, b_, ro in tears:
        dx, dy = X - cx * w, Y - cy * h; p, q = dx * np.cos(ro) + dy * np.sin(ro), -dx * np.sin(ro) + dy * np.cos(ro); d = np.hypot(p / a_, q / b_) + .22 * fbm(h, w, 12, 4); o = sm(1.02, .94, d); ed = np.exp(-((d - 1.06) / .07) ** 2)
        fil = rgb(168, 150, 116) * (.42 + .30 * np.clip(fbm(h, w, 7, 3), -1, 1.5))[..., None]; fil = fil * sm(1.0, .55, d)[..., None] + fil * .25 * (1 - sm(1.0, .55, d))[..., None]; c = mix(c, fil, o); c = mix(c, c * 1.25, ed * .8); ht = ht * (1 - o) - 3.5 * o + ed * 1.2 + o * N(h, w, 3) * .7
    if pipe: d = np.minimum(np.minimum(X - w * .024, w * .976 - X), np.minimum(Y - h * .05, h * .95 - Y)); pi = np.exp(-(d / 3.5) ** 2); c = mix(c, c * .55, np.exp(-((abs(d) - 6) / 2.5) ** 2) * .8); c = mix(c, c * rgb(170, 150, 120), pi * .7); ht = ht + pi * 2.5
    else: c *= (1 - .35 * np.exp(-(np.minimum(np.minimum(X, w - X), np.minimum(Y, h - Y)) / 7) ** 2))[..., None]
    q = np.s_[y:y + h, x:x + w]; A2['col'][q] = c; A2['h'][q] = ht; A2['r'][q] = r; A2['mm'][q] = 1.1
tick(BED['mattress'], 1, rgb(176, 164, 136), [(.60, .84, 44, 16, .1), (.80, .25, 60, 13, -.5), (.30, .88, 26, 9, .7), (.90, .7, 26, 20, .2)], True); tick(BED['pillow'], 2, rgb(182, 170, 142), [(.86, .30, 40, 9, 1.2), (.13, .7, 30, 8, -.9)], False)
# ---- schaduw in plooien en onder het lijf ----
o = 0; FF = []
for p in parts: FF.append(p['F'] + o); p['o'] = o; o += len(p['V'])
VV = np.vstack([p['V'] for p in parts]); NN = np.vstack([p['N'] for p in parts]); FF = np.vstack(FF); n = 110; i = np.arange(n) + .5; zz = 1 - 1.7 * i / n; a = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(a) * np.sqrt(1 - zz ** 2), np.sin(a) * np.sqrt(1 - zz ** 2), zz], 1); ao = np.zeros(len(VV)); ws = ao.copy(); W_ = 800; c0 = np.array([0, CY + .4, .2]); sc = 70.
for d in D:
    e = np.cross(d, [0, 1., 0] if abs(d[1]) < .9 else [1., 0, 0]); e /= np.linalg.norm(e); g = np.cross(d, e); q = VV - c0; p = np.stack([q @ e * sc + W_ / 2, q @ g * sc + W_ / 2, q @ d], 1); z, _, _ = mh.rast(p, FF, W_, W_); nd = np.clip(NN @ d, 0, 1); pp = p + np.c_[NN @ e, NN @ g, NN @ d] * [.05 * sc, .05 * sc, .05]; ix = np.clip(pp[:, :2].astype(int), 0, W_ - 1); ao += nd * (z[ix[:, 1], ix[:, 0]] < pp[:, 2] + .06); ws += nd
ao = np.clip(ao / np.maximum(ws, 1e-3), 0, 1); ao = .08 + .92 * ao ** .85
def bakeao(names, k, H, W):
    A = np.ones((H, W), f32); Mk = np.zeros((H, W), bool)
    for p in parts:
        if p['name'] not in names: continue
        z, i, b = mh.rast(np.c_[p['T'] * k, np.zeros(len(p['V']))], p['F'], W, H); m = i >= 0; A[m] = (ao[p['o'] + p['F'][i[m]]] * b[m]).sum(1); Mk |= m
    return cv2.GaussianBlur(spread(A, Mk, 6), (0, 0), 1.2)
bed = ('blanket', 'mattress', 'pillow'); A1['ao'] = bakeao([p['name'] for p in parts if p['name'] not in bed + ('teeth', 'tongue', 'flesh')], K, 2048, 2048); A2['ao'] = bakeao(bed, 1, 1024, 2048)
OUT = sys.argv[1] if len(sys.argv) > 1 else mh.OUT + 'baby'
for A, nm in ((A1, 'a'), (A2, 'b')):
    H = blur(A['h'], .6); A['col'] *= np.clip(1 + (A['h'] - blur(A['h'], 3)) * .10, .6, 1.12)[..., None]; gx, gy = np.gradient(H, axis=1) / A['mm'], np.gradient(H, axis=0) / A['mm']; nr = np.stack([-gx * .5, gy * .5, np.ones_like(gx)], -1); nr /= np.linalg.norm(nr, axis=-1, keepdims=True)
    im = (np.clip(A['col'], 0, 1) * 255 + .5).astype(np.uint8)[:, :, ::-1]; cv2.imwrite(f'{OUT}_{nm}col.png', im if nm == 'a' else np.dstack([im, (A['a'] * 255).astype(np.uint8)])); cv2.imwrite(f'{OUT}_{nm}nrm.png', ((nr * .5 + .5) * 255 + .5).astype(np.uint8)[:, :, ::-1])
    orm = np.stack([A['ao'], np.clip(A['r'], .05, 1), np.zeros_like(A['ao'])], -1); cv2.imwrite(f'{OUT}_{nm}orm.png', cv2.resize((orm * 255 + .5).astype(np.uint8), None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)[:, :, ::-1])
# ---- GLB: hoofd (met vormverandering 'open'), lijf en bed ----
SC = .135; tr = lambda p: (np.asarray(p) - [0, CY, MAT]) * SC; bufs, acc, views = [], [], []
def add(a, ct, ty, tg=None, mm=False):
    b = a.tobytes(); off = sum(map(len, bufs)); bufs.append(b + b'\0' * (-len(b) % 4)); v = dict(buffer=0, byteOffset=off, byteLength=a.nbytes)
    if tg: v['target'] = tg
    views.append(v); d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty)
    if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
    acc.append(d); return len(acc) - 1
def mesh(name, names, size, mat, skin=True):
    ps = [p for p in parts if p['name'] in names]; o = 0; F = []
    for p in ps: F.append(p['F'] + o); o += len(p['V'])
    P = tr(np.vstack([p['V'] for p in ps])).astype(f32); Nn = np.vstack([p['N'] for p in ps]).astype(f32); T = (np.vstack([p['T'] for p in ps]) / size).astype(f32); at = dict(POSITION=add(P, 5126, 'VEC3', 34962, True), NORMAL=add(Nn, 5126, 'VEC3', 34962), TEXCOORD_0=add(T, 5126, 'VEC2', 34962))
    if skin:
        W = np.clip(np.vstack([p['W'] for p in ps]), 0, 1); ix = np.argsort(-W, 1)[:, :4]; wt = np.take_along_axis(W, ix, 1); wt /= wt.sum(1, keepdims=True); at |= dict(JOINTS_0=add(ix.astype(np.uint16), 5123, 'VEC4', 34962), WEIGHTS_0=add(wt.astype(f32), 5126, 'VEC4', 34962))
    pr = dict(attributes=at, indices=add(np.vstack(F).astype(np.uint32).ravel(), 5125, 'SCALAR', 34963), material=mat); m = dict(name=name, primitives=[pr])
    if name == 'head': pr['targets'] = [dict(POSITION=add((tr(np.vstack([p['VO'] for p in ps])) - P).astype(f32), 5126, 'VEC3', 34962, True), NORMAL=add((np.vstack([p['NO'] for p in ps]) - Nn).astype(f32), 5126, 'VEC3', 34962))]; m['weights'] = [0]; m['extras'] = dict(targetNames=['open'])
    print(name, len(P), 'punten', sum(map(len, F)), 'driehoeken'); return m
meshes = [mesh('head', ('head', 'neck', 'flesh', 'eye', 'teeth', 'tongue'), 1024., 0), mesh('body', ('handL', 'handR', 'foreL', 'foreR', 'gown'), 1024., 0), mesh('bed', bed, np.array([2048., 1024.]), 1, False)]
nodes = []; jw = {k: tr(q) for k, q in JP.items()}
for b in BN: nodes.append(dict(name=b, translation=(jw[b] - (jw[PAR[b]] if b in PAR else 0)).tolist()) | (dict(children=ch) if (ch := [BN.index(k) for k in BN if PAR.get(k) == b]) else {}))
ibm = np.tile(np.eye(4, dtype=f32), (len(BN), 1, 1))
for k, b in enumerate(BN): ibm[k, 3, :3] = -jw[b]
ib = add(ibm.reshape(-1, 16), 5126, 'MAT4'); imgs = []
for k in ('acol', 'anrm', 'aorm', 'bcol', 'bnrm', 'borm'): b = open(f'{OUT}_{k}.png', 'rb').read(); off = sum(map(len, bufs)); bufs.append(b + b'\0' * (-len(b) % 4)); views.append(dict(buffer=0, byteOffset=off, byteLength=len(b))); imgs.append(dict(bufferView=len(views) - 1, mimeType='image/png', name=k))
nb = len(BN); nodes += [dict(name='head_mesh', mesh=0, skin=0), dict(name='body_mesh', mesh=1, skin=0), dict(name='bed_mesh', mesh=2), dict(name='baby', children=[0, nb, nb + 1, nb + 2])]
mt = lambda n, k: dict(name=n, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=k), metallicRoughnessTexture=dict(index=k + 2), metallicFactor=0, roughnessFactor=1), normalTexture=dict(index=k + 1), occlusionTexture=dict(index=k + 2))
js = dict(asset=dict(version='2.0', generator='tools/baby'), scene=0, scenes=[dict(nodes=[nb + 3])], nodes=nodes, meshes=meshes, skins=[dict(joints=list(range(nb)), inverseBindMatrices=ib, skeleton=0)], materials=[mt('babyhuid', 0), mt('babybed', 3) | dict(alphaMode='MASK', alphaCutoff=.5)], textures=[dict(source=k, sampler=0) for k in range(6)], samplers=[dict(magFilter=9729, minFilter=9987)], images=imgs, accessors=acc, bufferViews=views, buffers=[dict(byteLength=sum(map(len, bufs)))])
j = json.dumps(js).encode(); j += b' ' * (-len(j) % 4); bb = b''.join(bufs); open(OUT + '.glb', 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(bb)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(bb), 0x004E4942) + bb)
