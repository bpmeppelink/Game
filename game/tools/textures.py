# Maakt de materiaaltexturen voor level 1 uit CC0-bronnen van Poly Haven (map src/) en eigen
# patronen (tegels, gevels). Uitvoer: out/<naam>_{d,n,a}.png, daarna met encode.sh naar KTX2.
# Gebruik: python3 textures.py <map met src/> <uitvoermap>
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
S, O = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])
os.makedirs(O, exist_ok=True)
R = np.random.default_rng(7)

def load(n, k, size=1024, mode='RGB'):
    return np.asarray(Image.open(f'{S}/{n}_{k}.jpg').convert(mode).resize((size, size), Image.LANCZOS)).astype(np.float32) / 255
def save(n, k, a):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{O}/{n}_{k}.png')
def half(a):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((a.shape[1] // 2, a.shape[0] // 2), Image.LANCZOS)).astype(np.float32) / 255
def lum(a): return a @ np.array([.3, .59, .11], np.float32)
def sat(a, s): l = lum(a)[..., None]; return l + (a - l) * s
def tint(a, c, s=0.0):  # zelfde licht/donker-verloop, andere kleur
    c = np.array(c, np.float32); l = lum(a)[..., None]; m = l.mean()
    return np.clip((sat(a, s) / m) * c, 0, 1)
def noise(size, cells, octaves=4, seed=0):  # naadloos herhaalbare ruis 0..1
    r = np.random.default_rng(seed); out = np.zeros((size, size), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        c = cells * 2 ** o
        if c > size: break
        g = r.random((c, c), np.float32); g = np.pad(g, ((0, 1), (0, 1)), 'wrap')
        t = np.arange(size) * c / size; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
        a = g[i][:, i] * (1 - f) + g[i][:, i + 1] * f; b = g[i + 1][:, i] * (1 - f) + g[i + 1][:, i + 1] * f
        out += amp * (a * (1 - f[:, None]) + b * f[:, None]); tot += amp; amp *= .5
    return out / tot
def normal(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-dx, dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return n * .5 + .5
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
def want(n): return not ONLY or n in ONLY

# ---- rechtstreeks uit de scans, soms bijgekleurd ----
def scan(name, src, f=None, size=1024, ns=None, rough=None):
    if not want(name): return
    d = load(src, 'diff', size); d = f(d) if f else d
    a = load(src, 'arm', size // 2)
    if rough: a[..., 1] = np.clip(a[..., 1] * rough[0] + rough[1], 0, 1)
    save(name, 'd', d); save(name, 'n', load(src, 'nor', ns or size)); save(name, 'a', a)
scan('brick', 'red_brick', lambda d: sat(d, .85) * [1.02, .9, .86])
scan('plinth', 'red_brick_03', lambda d: d * [.86, .8, .84])
scan('concrete', 'concrete_wall_006', lambda d: sat(d, .5) * 1.25)
scan('asphalt', 'asphalt_02', lambda d: sat(d, .6) * .8)
scan('grass', 'leafy_grass', lambda d: sat(d, .8) * [.55, .6, .42])
scan('roof', 'grey_roof_tiles', lambda d: sat(d, .25) * [.8, .82, .88])
scan('bark', 'bark_brown_02', lambda d: sat(d, .5) * .8, 1024, 512)
scan('plaster', 'white_plaster_02', lambda d: tint(d, [.80, .78, .73], .4), 1024, 512)
if want('plaster'): save('plaster', 'n', load('plastered_wall_02', 'nor'))
scan('flaking', 'white_rough_plaster', lambda d: sat(d, .8) * [.92, .88, .8])
scan('ruined', 'damaged_plaster', lambda d: sat(d, .85))
def pop(d, k, c=(1, 1, 1)):  # nerf en vlammen sterker laten spreken
    l = lum(d)[..., None]; m = blur(lum(d), 60)[..., None]; return np.clip(d * np.clip((l / m), .2, 2.5) ** k * np.array(c, np.float32), 0, 1)
def amber(d):  # honingkleurig gelakt hout met levendige tekening, zoals de voordeuren
    l = lum(d); l = np.clip((l - blur(l, 90)) * 1.7 + .5 + (noise(l.shape[0], 5, 3, 4) - .5) * .5, 0, 1)[..., None]
    return np.array([.34, .15, .045]) * (1 - l) + np.array([.78, .48, .18]) * l
scan('laminate', 'laminate_floor_03', lambda d: pop(sat(d, .85), 1.1, [1.0, .97, .93]), 2048, 1024, rough=(.8, 0))
scan('oak', 'oak_veneer_01', lambda d: pop(d, 1.0))
scan('darkwood', 'wood_table_001', lambda d: pop(sat(d, .62), .45, [1.15, 1.2, 1.25]))
scan('wornwood', 'coated_pine', lambda d: pop(sat(d, .62), .7, [1.15, 1.0, 1.05]))
scan('gelakt', 'smoked_walnut_veneer', amber, 1024, 512)
if want('verf'):  # oude lakverf op hout: kwaststreken, haarscheurtjes langs de nerf, vergeeld
    N = 1024; x = np.arange(N); r = np.random.default_rng(17)
    st = lambda cx, cy, sd: np.asarray(Image.fromarray((noise(N, cx, 3, sd) * 255).astype(np.uint8)).resize((N, N * cy)).crop((0, 0, N, N))).astype(np.float32) / 255
    brush = st(128, 12, 1) * .6 + st(256, 9, 2) * .4; brush = brush * .5 + brush[::-1] * .5
    big = noise(N, 6, 4, 3); q = noise(N, 24, 4, 5); wob = (noise(N, 32, 3, 6) - .5) * 30
    y, xx = np.mgrid[0:N, 0:N]; cx = ((xx + wob) % N).astype(int); cy = ((y + wob.T) % N).astype(int)
    ln = np.zeros((N, N), np.float32); im = Image.new('L', (N, N), 0); dr = ImageDraw.Draw(im)
    for _ in range(150):  # scheurtjes, vooral langs de nerf
        a, b = r.random(2) * N; L = r.integers(30, 190); P = [(a, b)]
        for _ in range(L // 9): a += r.normal(0, 1.6); b += 9; P.append((a, b))
        for ox in (-N, 0, N):
            for oy in (-N, 0): dr.line([(u + ox, v + oy) for u, v in P], fill=int(r.integers(90, 255)), width=1)
    for _ in range(260):
        a, b = r.random(2) * N; dr.line([(a, b), (a + r.normal(0, 14), b + r.normal(0, 3))], fill=int(r.integers(40, 150)), width=1)
    ln = np.asarray(im).astype(np.float32) / 255 * np.clip((big - .38) * 5, 0, 1)
    chips = np.clip((noise(N, 40, 4, 9) * .6 + noise(N, 9, 3, 10) * .4 - .735) * 30, 0, 1)
    d = np.array([.83, .815, .765]) * (1 + (brush - .5) * .10 + (q - .5) * .10)[..., None]
    d = d * (1 - np.clip(big - .45, 0, 1)[..., None] * np.array([.18, .30, .55]))
    d = d * (1 - ln[..., None] * [.62, .68, .74]); d = d * (1 - chips[..., None]) + np.array([.50, .41, .31]) * (.6 + .8 * brush)[..., None] * chips[..., None]
    save('verf', 'd', d); save('verf', 'n', normal(.5 + (brush - .5) * .30 + (q - .5) * .25 - ln * .12 - chips * .22, 3.2))
def cream(d):  # de donkere verf wordt crèmewit, het kale hout blijft
    paint = np.clip((d[..., 2] * 1.12 - d[..., 0]) * 14 + .5, 0, 1)[..., None]; l = lum(d)[..., None]
    return paint * np.array([.80, .77, .69]) * np.clip(.72 + l * 1.2, 0, 1.05) + (1 - paint) * sat(d, .8) * .8
scan('peel', 'wood_peeling_paint_weathered', cream, 1024, 512)
scan('marble', 'marble_rock_02', lambda d: np.clip((lum(d)[..., None] ** 2.2) * np.array([.62, .47, .42]) + .02, 0, 1), 512)
scan('leather', 'brown_leather', lambda d: tint(d, [.50, .31, .19], .15), 512)
scan('linen', 'rough_linen', lambda d: tint(d, [.7, .68, .63]), 512)
scan('corduroy', 'ribbed_corduroy', lambda d: tint(d, [.7, .7, .7]), 512)
scan('carpet', 'dirty_carpet', lambda d: tint(d, [.3, .29, .27], .3), 512)
scan('terry', 'terry_cloth', lambda d: tint(d, [.7, .7, .7]), 512)
scan('steelrust', 'rusty_metal_sheet', lambda d: sat(d, .8) * .8, 1024, 512)
scan('greensteel', 'green_metal_rust', None, 512)
scan('granito', 'granular_concrete', lambda d: sat(d, .5) * 1.5, 1024, 512)
scan('planks', 'old_planks_02', None, 512)
scan('mud', 'brown_mud_leaves_01', lambda d: d * .8, 512)

# ---- tegels: elke tegel een eigen tint, helling en vlekken ----
def tiles(name, src, nx, ny, joint, colour, grout, gloss, bevel=3, size=1024, dirt=.35, tilt=.02, speck=.25, diag=False):
    if not want(name): return
    base = sat(load(src, 'diff', size), .3); base /= base.mean()
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    if diag: x, y = (x + y) % size, (x - y) % size
    w, h = size / nx, size / ny; i = (x // w).astype(int) % nx; j = (y // h).astype(int) % ny
    fx, fy = x % w, y % h; e = np.minimum(np.minimum(fx, w - fx), np.minimum(fy, h - fy))
    wob = noise(size, 32, 3, 3) * 1.6 - .8
    m = np.clip((e - joint + wob) / bevel, 0, 1); m = m * m * (3 - 2 * m)
    r = np.random.default_rng(nx * 31 + ny)
    v = r.normal(1, .045, (ny, nx)).astype(np.float32)[j, i]
    col = colour(i, j) * (v * (1 - speck + speck * lum(base)))[..., None]
    dn = noise(size, 5, 6, 11); near = np.exp(-np.maximum(e - joint, 0) / 9)
    grime = np.clip((dn - .45) * 2.2, 0, 1) * dirt + near * dirt * .8
    col = col * (1 - grime[..., None] * np.array([.55, .62, .75]))
    g = np.array(grout) * (.6 + .7 * noise(size, 24, 4, 8))[..., None]
    d = g * (1 - m[..., None]) + col * m[..., None]
    tx = r.normal(0, tilt, (ny, nx))[j, i]; ty = r.normal(0, tilt, (ny, nx))[j, i]
    H = m * 1.0 + (tx * (fx - w / 2) + ty * (fy - h / 2)) * m * .4 + noise(size, 40, 3, 9) * .25
    n = normal(H.astype(np.float32), 1.1)
    a = np.stack([.45 + .55 * m, np.clip(.95 * (1 - m) + m * (gloss + grime * .7 + .15 * dn), .03, 1), np.clip(H / 1.3, 0, 1) if name == 'stoep' else 0 * m], -1)
    save(name, 'd', d); save(name, 'n', n); save(name, 'a', half(a))
c = lambda *v: (lambda i, j: np.broadcast_to(np.array(v, np.float32), i.shape + (3,)))
tiles('stoep', 'concrete_wall_008', 4, 4, 2.2, c(.36, .355, .34), [.10, .10, .07], .72, tilt=.012, speck=.8, dirt=.45)
tiles('tilewhite', 'white_plaster_02', 8, 8, 2.0, c(.84, .82, .77), [.42, .38, .32], .08, tilt=.03, speck=.1, dirt=.3)
tiles('tilebeige', 'concrete_wall_008', 2, 4, 1.6, c(.60, .54, .45), [.35, .31, .26], .28, speck=.9, dirt=.3)
tiles('tiledark', 'granite_tile', 2, 2, 1.6, c(.13, .14, .15), [.09, .09, .09], .3, speck=1, dirt=.2)
tiles('vinyl', 'concrete_wall_006', 3, 3, 1.0, c(.05, .05, .055), [.02, .02, .02], .3, speck=.7, dirt=.5, tilt=.004)
tiles('checker', 'marble_rock_02', 8, 8, 1.6, lambda i, j: np.where(((i + j) % 2 == 0)[..., None], np.array([.36, .10, .07]), np.array([.68, .63, .55])).astype(np.float32), [.2, .17, .14], .22, speck=.5, dirt=.5, tilt=.014)

# ---- klinkers: gebakken straatstenen van 20 x 6,7 cm in keperverband, los gelegd en afgesleten ----
# rood kanaal = schaduw in de voeg, groen = ruwheid, blauw = hoogte (voor het reliëf in gi.js)
if want('klinker'):
    N, C = 2048, 24; w = N / C; r = np.random.default_rng(42)
    wx = (noise(N, 48, 3, 51) - .5) * 9 + (noise(N, 192, 2, 52) - .5) * 5; wy = (noise(N, 48, 3, 53) - .5) * 9 + (noise(N, 192, 2, 54) - .5) * 5
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); X, Y = (x + wx) % N, (y + wy) % N
    i, j = (X // w).astype(int) % C, (Y // w).astype(int) % C; k = (i - j) % 6
    hor = k < 3; i0 = np.where(hor, (i - k) % C, i); j0 = np.where(hor, j, (j - (5 - k)) % C)
    u = np.where(hor, X - (X // w) * w + k * w, X % w); v = np.where(hor, Y % w, Y - (Y // w) * w + (5 - k) * w)
    a_, b_ = np.where(hor, 3 * w, w), np.where(hor, w, 3 * w)
    rnd = lambda sc=1.: (r.normal(0, sc, (C, C)).astype(np.float32))[j0, i0]
    # elke steen ligt een beetje scheef en is niet overal even groot
    rot = rnd(.016); cu, cv = u - a_ / 2, v - b_ / 2; cu, cv = cu + cv * rot + rnd(1.6), cv - cu * rot + rnd(1.6)
    e = np.minimum(a_ / 2 - np.abs(cu), b_ / 2 - np.abs(cv)); corner = np.hypot(np.maximum(np.abs(cu) - a_ / 2 + 15, 0), np.maximum(np.abs(cv) - b_ / 2 + 15, 0)); e = np.where(corner > 0, np.minimum(e, 15 - corner), e)
    chip = np.clip(noise(N, 64, 4, 61) - .56, 0, 1) * 60; e = e - 3.2 - chip * .8 - np.abs(rnd(1.2))
    m = np.clip(e / 5, 0, 1); m = m * m * (3 - 2 * m); dome = np.clip(e / 22, 0, 1) ** .55
    base = load('worn_brick_floor', 'diff', N); grain = lum(base); grain = np.clip(grain / blur(grain, 40) - 1, -.5, .6)
    fine, mid = noise(N, 256, 3, 71), noise(N, 40, 5, 72)
    pal = np.array([[.40, .285, .255], [.36, .25, .235], [.43, .30, .25], [.33, .255, .25], [.47, .345, .285], [.29, .215, .215], [.40, .32, .29]], np.float32)
    col = pal[r.choice(7, (C, C), p=[.29, .27, .14, .14, .05, .07, .04])[j0, i0]] * (1 + rnd(.09))[..., None]
    col = col * (1 + .62 * grain + .42 * (fine - .5) + .5 * (mid - .5))[..., None]
    burnt = np.clip(rnd() * .5 + (mid - .5) * 3, 0, 1)[..., None] * .45; col = col * (1 - burnt) + np.array([.17, .14, .15]) * burnt
    edge = np.clip(1 - e / 9, 0, 1) * m; col = col * (1 + .28 * edge)[..., None]  # sleet: lichte randen
    sand = np.array([.36, .325, .27]) * (.55 + .75 * noise(N, 128, 4, 81) + .5 * (fine - .5))[..., None]
    d = sand * (1 - m[..., None]) + col * m[..., None]
    sunk = noise(N, 6, 3, 91) * .16 + rnd(.045)
    jointh = .28 + .22 * noise(N, 24, 4, 92)
    H = jointh * (1 - m) + (.56 + .3 * dome + sunk - .08 + .16 * grain + .05 * (fine - .5)) * m; H = np.clip(H, 0, 1).astype(np.float32)
    ao = np.clip(.5 + (H - blur(H, 14)) * 2.6 + .38, .25, 1)
    save('klinker', 'd', d); save('klinker', 'n', normal(blur(H, .8), 8.5))
    save('klinker', 'a', half(np.stack([ao, np.clip(.78 + .2 * (1 - m) - .2 * dome * m + .2 * (mid - .5), .3, 1), H], -1)))

# ---- klimop en dorre bladeren (losse bladeren, met doorzichtige achtergrond) ----
if want('flora'):
    N = 2048; Q = N // 2; r = np.random.default_rng(5)
    img = Image.new('RGBA', (N, N), (22, 28, 12, 0)); hh = Image.new('L', (N, N), 0)
    def leafshape(kind):
        if kind == 'ivy': ang = np.radians([90, 66, 40, 18, -8, -34, -60, -84]); rad = [1, .56, .78, .46, .66, .42, .40, .16]
        else: ang = np.radians([90, 70, 45, 15, -20, -55, -80]); rad = [1, .72, .56, .48, .5, .55, .7]
        P = [(np.cos(a) * q, np.sin(a) * q) for a, q in zip(ang, rad)]; return P + [(-a, b) for a, b in P[::-1]][:-1]
    def smooth(P, n=5):
        P = np.array(P); out = []
        for i in range(len(P)):
            p0, p1, p2, p3 = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
            for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
        return np.array(out)
    SH = {k: smooth(leafshape(k)) for k in ('ivy', 'dry')}
    def leaf(cx, cy, s, a, kind, depth, box):
        P = SH[kind] * s * [r.uniform(.75, 1.05), 1]; R2 = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); pts = P @ R2.T + [cx, cy]
        if pts[:, 0].min() < box[0] + 6 or pts[:, 0].max() > box[2] - 6 or pts[:, 1].min() < box[1] + 6 or pts[:, 1].max() > box[3] - 6: return
        if kind == 'ivy': c = np.array([[52, 74, 30], [40, 62, 26], [66, 86, 36], [84, 92, 38], [96, 74, 34]][r.choice(5, p=[.34, .32, .2, .09, .05])]) * (.45 + .6 * depth)
        else: c = np.array([[112, 74, 38], [84, 56, 32], [134, 96, 48], [70, 50, 34], [96, 84, 44]][r.integers(5)]) * (.6 + .5 * depth)
        L = Image.new('RGBA', (int(s * 2.6), int(s * 2.6)), tuple(int(v) for v in c) + (0,)); o = np.array([cx, cy]) - s * 1.3; dr = ImageDraw.Draw(L); dh = Image.new('L', L.size, 0); dhh = ImageDraw.Draw(dh)
        loc = [tuple(p - o) for p in pts]; dr.polygon(loc, fill=tuple(int(v) for v in c) + (255,)); dhh.polygon(loc, fill=int(90 + 110 * depth))
        half_ = [tuple(p - o) for p in pts[:len(pts) // 2 + 1]]; dr.polygon(half_, fill=tuple(int(v * .84) for v in c) + (255,)); dhh.polygon(half_, fill=int(72 + 110 * depth))
        base_ = np.array([0, -.15 * s]) @ R2.T + [cx, cy] - o; vein = tuple(int(min(255, v * 1.45 + 10)) for v in c) + (255,)
        for tip in (90, 40, 140, -8, 188) if kind == 'ivy' else (90, 60, 120, 30, 150):
            q = np.array([np.cos(np.radians(tip)), np.sin(np.radians(tip))]) * s * (.85 if tip == 90 else .6); q = q @ R2.T + [cx, cy] - o; dr.line([tuple(base_), tuple(q)], fill=vein, width=max(1, int(s / 26))); dhh.line([tuple(base_), tuple(q)], fill=int(50 + 110 * depth), width=max(1, int(s / 20)))
        p0 = (int(o[0]), int(o[1])); sh = L.getchannel('A').filter(ImageFilter.GaussianBlur(s / 9)).point(lambda v: int(v * .55))
        al = img.crop((p0[0], p0[1], p0[0] + L.width, p0[1] + L.height)); dark = Image.new('RGBA', L.size, (8, 10, 5, 255)); dark.putalpha(Image.composite(sh, Image.new('L', L.size, 0), al.getchannel('A')))
        img.alpha_composite(dark, (max(0, p0[0]), max(0, p0[1]))) if min(p0) >= 0 else None
        img.alpha_composite(L, (max(0, p0[0]), max(0, p0[1]))); hh.paste(dh, p0, L.getchannel('A'))
    def stem(P, wd, c=(58, 44, 28)):
        ImageDraw.Draw(img).line([tuple(p) for p in P], fill=c + (255,), width=wd, joint='curve'); ImageDraw.Draw(hh).line([tuple(p) for p in P], fill=60, width=wd)
    # twee dichte klimopplukken, een sliert (hangend) en dorre bladeren
    for q, (bx, by) in enumerate([(0, 0), (Q, 0)]):
        B = (bx, by, bx + Q, by + Q); c = np.array([bx + Q / 2, by + Q / 2])
        for _ in range(9):
            a = r.random() * 6.3; P = [c.copy()]
            for _ in range(9): a += r.normal(0, .35); P.append(P[-1] + 48 * np.array([np.cos(a), np.sin(a)]))
            stem(P, 7)
        n = 330 if q == 0 else 190
        for t in range(n):
            a = r.random() * 6.3; q2 = (r.random() ** .62) * Q * .46 * (1 + .12 * np.sin(a * 5 + q)); leaf(c[0] + np.cos(a) * q2, c[1] + np.sin(a) * q2, r.uniform(44, 88), r.normal(np.pi, .7), 'ivy', t / n, B)
    B = (0, Q, Q, N)
    for s_ in range(5):
        P = [np.array([Q * (.14 + .18 * s_), Q + 8.])]
        while P[-1][1] < Q + Q * (.55 + .4 * r.random()): P.append(P[-1] + [r.normal(0, 9), 32])
        stem(P, 5)
        for t, p in enumerate(P[1:]):
            for sd in (-1, 1):
                if r.random() < .82: leaf(p[0] + sd * 26, p[1] + 14, r.uniform(28, 52) * (1.1 - .5 * t / len(P)), r.normal(np.pi, .5) + sd * .7, 'ivy', r.random(), B)
    for t in range(150): leaf(Q + r.random() * Q, Q + r.random() * Q, r.uniform(34, 66), r.random() * 6.3, 'dry', r.random(), (Q, Q, N, N))
    # kleur van de bladeren doortrekken in de doorzichtige randen (geen donkere randjes)
    A = np.asarray(img).astype(np.float32); al = A[..., 3:] / 255; bl = lambda z: np.asarray(Image.fromarray(z.astype('uint8')).filter(ImageFilter.GaussianBlur(14))).astype(np.float32)
    fill = bl(A[..., :3] * al) / np.maximum(bl(np.repeat(al * 255, 3, -1)) / 255, .02); rgb = A[..., :3] * al + np.clip(fill, 0, 255) * (1 - al)
    Image.fromarray(np.concatenate([rgb, A[..., 3:]], -1).astype('uint8')).resize((1024, 1024), Image.LANCZOS).save(f'{O}/flora_d.png')
    h = np.asarray(hh.filter(ImageFilter.GaussianBlur(2.2)).resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255; save('flora', 'n', normal(h, 5))

# ---- gevels in de verte: baksteen met echte ramen (kozijn, gordijn, diepte) ----
def facade(name, src, colour, cols, rows, meters, lit, seed, ww=.5, wh=.62, frame=(.75, .73, .68), balc=None, s=.35):
    if not want(name): return
    N = 1024; r = np.random.default_rng(seed)
    rep = max(1, round(meters / 3)); t = load(src, 'diff', N // rep); wall = np.tile(t, (rep + 1, rep + 1, 1))[:N, :N]
    wall = tint(wall, colour, s) * (.75 + .5 * noise(N, 4, 5, seed))[..., None]
    d = wall.copy(); em = np.zeros((N, N, 3), np.float32); rough = np.full((N, N), .85, np.float32); ao = np.ones((N, N), np.float32)
    cw, ch = N / cols, N / rows; u = N / meters
    for j in range(rows):
        for i in range(cols):
            x0 = int((i + .5 - ww / 2) * cw); x1 = int((i + .5 + ww / 2) * cw); y0 = int((j + .5 - wh / 2) * ch); y1 = int((j + .5 + wh / 2) * ch)
            W, Hh = x1 - x0, y1 - y0; f = max(2, int(.09 * u))
            d[y1:y1 + int(.12 * u) + 2, x0 - 3:x1 + 3] = np.array(frame) * .7  # vensterbank
            d[y1 + int(.12 * u) + 2:min(N, y1 + int(1.2 * u)), x0:x1] *= np.linspace(.62, 1, min(N, y1 + int(1.2 * u)) - (y1 + int(.12 * u) + 2))[:, None, None]
            d[y0 - int(.2 * u):y0, x0 - 2:x1 + 2] *= .8
            g = np.zeros((Hh, W, 3), np.float32); yy = np.linspace(0, 1, Hh)[:, None, None]; xx = np.linspace(0, 1, W)[None, :, None]
            g[:] = np.array([.02, .022, .028]) * (1.5 - yy)
            on = r.random() < lit; e = np.zeros_like(g); kind = r.random()
            if on:
                warm = np.array([[1, .62, .3], [1, .72, .42], [.75, .82, 1]][r.choice(3, p=[.5, .38, .12])], np.float32); k = .35 + r.random() * .65
                lx, ly = r.random() * .6 + .2, r.random() * .3 + .1
                e[:] = warm * k * (.22 + .9 * np.exp(-(((xx - lx) * 1.6) ** 2 + (yy - ly) ** 2) * 5))
                for _ in range(3):  # silhouetten: kast, plant, stoelleuning
                    a, b = int(r.random() * W * .8), int(W * (.08 + r.random() * .2)); top = int(Hh * (.5 + r.random() * .35)); e[top:, a:a + b] *= .25
            if kind < .55:  # gordijnen opzij of dicht
                cwid = (.5 if kind < .15 else .12 + r.random() * .15); fold = .6 + .4 * np.sin(np.arange(W) * (2.2 / max(1, W / 60)))[None, :, None]
                mk = ((xx < cwid) | (xx > 1 - cwid)); cc = np.array([[.32, .3, .26], [.25, .18, .15], [.3, .32, .33]][r.integers(3)])
                g = np.where(mk, cc * fold * .5, g); e = np.where(mk, e * fold * .45 * cc * 3, e)
            elif kind < .75:  # rolgordijn of lamellen half neer
                b = r.random() * .6 + .15; st = (.7 + .3 * np.sin(np.arange(Hh) * 1.3))[:, None, None]; mk = yy < b
                g = np.where(mk, np.array([.3, .29, .27]) * st * .6, g); e = np.where(mk, e * .5 * st, e)
            fr = np.zeros((Hh, W), bool); fr[:f] = fr[-f:] = True; fr[:, :f] = fr[:, -f:] = True
            n = 2 if W > 1.1 * u else 1
            for q in range(1, n): fr[:, W * q // n - f // 2:W * q // n + f // 2 + 1] = True
            if Hh > 1.3 * u: b = int(Hh * .28); fr[b:b + max(2, f // 2)] = True
            g[fr] = np.array(frame) * (.8 + .2 * r.random()); e[fr] = 0
            d[y0:y1, x0:x1] = g; em[y0:y1, x0:x1] = e; rough[y0:y1, x0:x1] = np.where(fr, .5, .08)
            d[y0:y0 + max(2, int(.1 * u)), x0:x1] *= .35
            if balc is not None:
                by0 = int(y1 - .35 * Hh); d[y1 - 2:y1 + int(.2 * u), int(i * cw + 3):int((i + 1) * cw - 3)] = np.array([.4, .39, .37])
                for bx in range(int(i * cw + 4), int((i + 1) * cw - 4), max(3, int(.12 * u))): d[by0:y1, bx:bx + 1] = balc; em[by0:y1, bx:bx + 1] = 0
                d[by0:by0 + 2, int(i * cw + 4):int((i + 1) * cw - 4)] = balc
    streak = noise(N, 32, 2, seed + 2); st = np.clip(np.mean(streak[:64], 0) - .5, 0, 1)
    d *= (1 - st[None, :, None] * .5)
    save(name, 'd', d); save(name, 'e', half(em)); save(name, 'a', half(np.stack([ao, rough, 0 * rough], -1)))
br, pb = 'red_brick', 'red_brick_03'
facade('facTower', br, [.46, .40, .31], 4, 4, 12, .16, 11, balc=[.12, .12, .12])
facade('facDark', pb, [.12, .095, .085], 4, 4, 12, .14, 12, balc=[.06, .06, .06], frame=(.2, .2, .2))
facade('facRow', br, [.40, .24, .19], 4, 3, 9, .16, 13)
facade('facOld', br, [.42, .25, .20], 4, 3, 10, .12, 14)
facade('facNew', br, [.40, .235, .185], 5, 4, 12.4, .14, 15, frame=(.1, .1, .105), ww=.42, wh=.7)
facade('facRust', br, [.38, .24, .17], 4, 3, 9, .2, 16, frame=(.16, .16, .16))
facade('facRed', br, [.30, .13, .11], 2, 5, 16, .15, 17, frame=(.6, .6, .58), ww=.7)
facade('fac60', 'concrete_wall_008', [.5, .46, .38], 6, 4, 12, .18, 18, ww=.7, wh=.55)
facade('facBack', br, [.45, .27, .21], 6, 3, 9, .3, 19, ww=.66)

# ---- algemene ruis: r = grove vlekken, g = middel, b = fijn, a = streperig ----
if want('noise'):
    n = np.stack([noise(256, 4, 5, 1), noise(256, 8, 5, 2), noise(256, 32, 3, 3)], -1)
    n = (n - n.min((0, 1))) / (n.max((0, 1)) - n.min((0, 1))); save('noise', 'x', n)
# ---- golfjes voor het kanaal ----
if want('water'):
    save('water', 'n', normal(noise(512, 6, 5, 21) + .3 * noise(512, 24, 3, 22), 9))

# Het gescande pleisterwerk heeft naden tussen platen: die banden vervangen we door gewoon stucwerk ernaast,
# en we voegen de grove korrel van spachtelputz toe.
def unseam(a):
    a = a.copy(); W = a.shape[1]; src = a.copy(); w = max(6, W // 48)
    for k in range(4):
        s = k * W // 4
        for d in range(-w, w + 1):
            f = min(1, (w + 1 - abs(d)) / (w * .4)); c = (s + d) % W; a[:, c] = a[:, c] * (1 - f) + src[:, (c + W // 8) % W] * f
    return a
if not ONLY or 'plaster' in ONLY:
    for k in 'dna':
        f = f'{O}/plaster_{k}.png'
        if __import__('os').path.exists(f):
            a = unseam(np.asarray(Image.open(f).convert('RGB'), float))
            if k == 'n':
                g = np.asarray(Image.open(f'{O}/concrete_n.png').convert('RGB').resize(a.shape[1::-1]), float); a[..., :2] += (g[..., :2] - 127.5) * .45
            Image.fromarray(a.clip(0, 255).astype('uint8')).save(f)

# gemiddelde kleuren (lineair) voor de lichtberekening
import json, glob
av = {}
for f in glob.glob(f'{O}/*_[de].png'):
    a = np.asarray(Image.open(f).convert('RGB').resize((64, 64), Image.BOX), float) / 255
    av[f.split('/')[-1][:-4]] = [round(float(v), 4) for v in (a ** 2.2).mean((0, 1))]
json.dump(av, open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'averages.json'), 'w'))
