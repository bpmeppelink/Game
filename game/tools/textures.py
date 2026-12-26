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
scan('klinker', 'herringbone_brick_02', lambda d: np.clip(sat(d, .55) * (.6 + .6 * noise(1024, 16, 3, 5)[..., None]) * [.86, .6, .56], 0, 1))
scan('asphalt', 'asphalt_02', lambda d: sat(d, .6) * .8)
scan('grass', 'leafy_grass', lambda d: sat(d, .8) * [.55, .6, .42])
scan('roof', 'grey_roof_tiles', lambda d: sat(d, .25) * [.8, .82, .88])
scan('bark', 'bark_brown_02', lambda d: sat(d, .5) * .8, 1024, 512)
scan('plaster', 'white_plaster_02', lambda d: tint(d, [.80, .78, .73], .4), 1024, 512)
if want('plaster'): save('plaster', 'n', load('plastered_wall_02', 'nor'))
scan('flaking', 'white_rough_plaster', lambda d: sat(d, .8) * [.92, .88, .8])
scan('ruined', 'damaged_plaster', lambda d: sat(d, .85))
scan('laminate', 'laminate_floor_02', lambda d: d * [1.0, .93, .82], rough=(.8, 0))
scan('oak', 'oak_veneer_01', None, 512)
scan('darkwood', 'dark_wood', lambda d: sat(d, .7) * [.62, .62, .66], 512)
scan('wornwood', 'wood_table_worn', None)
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
    a = np.stack([.45 + .55 * m, np.clip(.95 * (1 - m) + m * (gloss + grime * .7 + .15 * dn), .03, 1), 0 * m], -1)
    save(name, 'd', d); save(name, 'n', n); save(name, 'a', half(a))
c = lambda *v: (lambda i, j: np.broadcast_to(np.array(v, np.float32), i.shape + (3,)))
tiles('stoep', 'concrete_wall_008', 4, 4, 2.2, c(.36, .355, .34), [.10, .10, .07], .72, tilt=.012, speck=.8, dirt=.45)
tiles('tilewhite', 'white_plaster_02', 8, 8, 2.0, c(.84, .82, .77), [.42, .38, .32], .08, tilt=.03, speck=.1, dirt=.3)
tiles('tilebeige', 'concrete_wall_008', 2, 4, 1.6, c(.60, .54, .45), [.35, .31, .26], .28, speck=.9, dirt=.3)
tiles('tiledark', 'granite_tile', 2, 2, 1.6, c(.13, .14, .15), [.09, .09, .09], .3, speck=1, dirt=.2)
tiles('vinyl', 'concrete_wall_006', 3, 3, 1.0, c(.05, .05, .055), [.02, .02, .02], .3, speck=.7, dirt=.5, tilt=.004)
tiles('checker', 'marble_rock_02', 8, 8, 1.6, lambda i, j: np.where(((i + j) % 2 == 0)[..., None], np.array([.36, .10, .07]), np.array([.68, .63, .55])).astype(np.float32), [.2, .17, .14], .22, speck=.5, dirt=.5, tilt=.014)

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
