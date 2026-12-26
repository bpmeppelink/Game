# Maakt één plaat met alle foto's, doeken, kaarten en boekruggen voor aan de muur.
# Bron: panoramafoto's van Poly Haven (CC0). Gebruik: python3 -I art.py <map met jpg's> <uitvoermap>
import sys, json, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]
random.seed(4); S = 2048
atlas = Image.new('RGB', (S, S), (40, 36, 32)); rects = {}
cur = [0, 0, 0]
def put(name, im):
    w, h = im.size
    if cur[0] + w > S: cur[0] = 0; cur[1] += cur[2]; cur[2] = 0
    assert cur[1] + h <= S, name
    atlas.paste(im, (cur[0], cur[1])); m = 2
    rects[name] = [round((cur[0] + m) / S, 5), round(1 - (cur[1] + h - m) / S, 5), round((cur[0] + w - m) / S, 5), round(1 - (cur[1] + m) / S, 5)]
    cur[0] += w; cur[2] = max(cur[2], h)
cache = {}
def crop(f, cx, cy, w, size):
    if f not in cache:
        im = Image.open(f'{SRC}/{f}.jpg'); im.draft('RGB', (4096, 2048)); cache[f] = im.convert('RGB').resize((4096, 2048), Image.BILINEAR)
    im = cache[f]; W, H = im.size; pw = w * W; ph = pw * size[1] / size[0]
    im = ImageOps.expand(im, 0); x = cx * W - pw / 2; y = cy * H - ph / 2
    if x < 0 or x + pw > W: im = Image.fromarray(np.roll(np.asarray(im), W // 2, 1)); x = (x + W / 2) % W
    return im.crop((int(x), int(y), int(x + pw), int(y + ph))).resize(size, Image.LANCZOS)
def tone(im, bw=0, sat=1, con=1, bri=1, tint=None):
    if bw: im = ImageOps.autocontrast(ImageOps.grayscale(im), 1).convert('RGB')
    im = ImageEnhance.Color(im).enhance(sat); im = ImageEnhance.Contrast(im).enhance(con); im = ImageEnhance.Brightness(im).enhance(bri)
    if tint: im = Image.blend(im, Image.composite(Image.new('RGB', im.size, tint), Image.new('RGB', im.size), ImageOps.grayscale(im)), 0.6)
    return im
def paint(im, r=7): return im.filter(ImageFilter.ModeFilter(r)).filter(ImageFilter.UnsharpMask(3, 120, 2))

put('mountain', tone(crop('lago_disola', .905, .425, .15, (1024, 512)), bw=1, con=1.35))
put('city1', paint(tone(crop('piazza_san_marco', .51, .455, .115, (384, 512)), sat=1.5, con=1.2, tint=(190, 160, 235))))
put('city2', paint(tone(crop('venice_dawn_1', .20, .455, .115, (320, 512)), sat=1.05, con=1.1)))
put('city3', paint(tone(crop('konigsallee', .255, .46, .10, (320, 512)), sat=1.5, con=1.3, tint=(250, 215, 120))))
# luchtballonnen boven een vlakte, oude druk
b = tone(crop('autumn_hilly_field', .30, .40, .22, (640, 512)), sat=.6, tint=(238, 214, 120)).convert('RGB'); big = b.resize((1280, 1024)); d = ImageDraw.Draw(big)
for cx, cy, r, cols in [(1010, 210, 190, 'ry'), (640, 330, 95, 'yo'), (250, 170, 110, 'gt'), (180, 420, 70, 'pb'), (690, 590, 78, 'pr'), (900, 560, 42, 'yo'), (420, 560, 46, 'yy'), (1090, 610, 50, 'ry'), (480, 300, 36, 'gt')]:
    C = {'r': (186, 48, 34), 'y': (232, 190, 60), 'o': (206, 110, 40), 'g': (70, 120, 70), 't': (200, 120, 60), 'p': (140, 70, 110), 'b': (110, 130, 160)}
    n = 11
    for k in range(n):
        a0, a1 = -math.pi / 2 + k * math.pi / n, -math.pi / 2 + (k + 1) * math.pi / n; pts = []
        prof = [(math.sin(t * math.pi) * (1 if t < .5 else 1 - .25 * (t - .5)) if t < .93 else .2, -1 + t * 2.45) for t in [i / 14 for i in range(14)]]
        pts = [(cx + r * p * math.sin(a0), cy + r * y) for p, y in prof] + [(cx + r * p * math.sin(a1), cy + r * y) for p, y in reversed(prof)]
        c = C[cols[k % 2]]; f = .62 + .38 * math.cos((a0 + a1) / 2 + .5); d.polygon(pts, fill=tuple(int(q * f) for q in c))
    d.rectangle([cx - r * .1, cy + r * 1.5, cx + r * .1, cy + r * 1.66], fill=(80, 54, 30))
    for s in (-1, 1): d.line([cx + s * r * .16, cy + r * 1.25, cx + s * r * .09, cy + r * 1.5], fill=(60, 45, 30), width=2)
b = big.resize((640, 512), Image.LANCZOS); put('balloon', b)
# portret in vlakken
p = Image.new('RGB', (768, 1024), (96, 84, 120)); d = ImageDraw.Draw(p)
for i in range(16): d.polygon([(random.randrange(768), random.randrange(1024)) for _ in range(3)], fill=random.choice([(208, 120, 50), (60, 90, 120), (120, 60, 80), (222, 180, 90), (70, 60, 100), (170, 80, 50)]))
d.ellipse([230, 250, 560, 700], fill=(214, 160, 110)); d.pieslice([230, 250, 560, 700], 90, 270, fill=(120, 90, 130)); d.polygon([(130, 330), (680, 250), (600, 200), (520, 90), (300, 110), (240, 270)], fill=(40, 36, 60)); d.polygon([(395, 420), (450, 560), (380, 565)], fill=(170, 100, 70))
for x in (320, 470): d.ellipse([x - 38, 410, x + 38, 448], fill=(235, 220, 190)); d.ellipse([x - 14, 414, x + 14, 444], fill=(30, 40, 60))
d.line([(330, 620), (400, 632), (470, 612)], fill=(140, 40, 40), width=12); d.polygon([(60, 1024), (260, 720), (520, 700), (740, 1024)], fill=(40, 80, 110)); d.polygon([(330, 700), (470, 700), (400, 900)], fill=(220, 200, 160))
put('portrait', p.resize((384, 512), Image.LANCZOS).filter(ImageFilter.ModeFilter(5)))
# landkaart
rng = np.random.default_rng(3)
def noise(w, h, oct=5):
    o = np.zeros((h, w))
    for k in range(oct):
        n = 2 ** (k + 2); o += np.asarray(Image.fromarray((rng.random((n, n)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255 / 1.8 ** k
    return (o - o.min()) / (o.max() - o.min())
n = noise(512, 384); m = np.zeros((384, 512, 3)) + np.array([206, 176, 122]); m[n > .55] = [222, 200, 156]
for l in np.linspace(.2, .9, 12): m[abs(n - l) < .006] = [136, 104, 66]
m[abs(n - .55) < .009] = [70, 52, 36]; m[::64] *= .9; m[:, ::64] *= .9; m *= (.88 + .2 * noise(512, 384))[..., None]
put('map', Image.fromarray(m.clip(0, 255).astype('uint8')))
# foto's voor de fotowand en de gang
P = [('small_harbour_sunset', .42, .5, .16, 1), ('binnenalster', .55, .45, .2, 0), ('limehouse', .1, .47, .16, 0), ('cloudy_vondelpark', .3, .44, .14, 0), ('hamburg_canal', .46, .47, .12, 0), ('petit_port', .2, .46, .16, 1),
     ('alps_field', .5, .42, .3, 0), ('dam_bridge', .6, .46, .2, 1), ('venice_sunset', .92, .43, .12, 0), ('limehouse', .72, .45, .13, 1), ('konigsallee', .62, .46, .14, 0), ('pizzo_pernice', .6, .45, .3, 0), ('castel_st_angelo_roof', .5, .42, .16, 1), ('german_town_street', .3, .43, .13, 0)]
for i, (f, cx, cy, w, bw) in enumerate(P): put(f'photo{i}', tone(crop(f, cx, cy, w, (256, 192)), bw=bw, con=1.1, sat=.75))
for i, (f, cx, cy) in enumerate([('hamburg_canal', .3, .46), ('blaubeuren_church_square', .7, .42), ('konigsallee', .26, .45)]): put(f'tall{i}', tone(crop(f, cx, cy, .06, (192, 256)), sat=.7, con=1.1))
# boekruggen
bk = Image.new('RGB', (512, 256), (16, 12, 10)); d = ImageDraw.Draw(bk); x = 0
while x < 512:
    w = random.randrange(12, 34); h = random.randrange(170, 246); c = random.choice([(120, 34, 28), (34, 52, 80), (200, 190, 168), (40, 70, 52), (180, 140, 70), (60, 44, 60), (24, 24, 26), (150, 90, 50), (90, 100, 104)])
    for k in range(w): f = .55 + .45 * math.sin(math.pi * (k + .5) / w); d.line([x + k, 256 - h, x + k, 256], fill=tuple(int(q * f) for q in c))
    t = tuple(min(255, int(q * .5 + 120)) for q in c)
    if w > 15:
        for y in range(256 - h + 26, 256 - 60, 7): d.line([x + w * .35 + random.random() * 2, y, x + w * .65, y], fill=t, width=3)
    d.line([x + 2, 256 - h + 14, x + w - 3, 256 - h + 14], fill=t, width=2); d.line([x + 2, 232, x + w - 3, 232], fill=t, width=2); x += w + (1 if random.random() > .07 else 14)
put('books', bk)
# rond vloerkleed (blauwgrijs, versleten patroon)
yy, xx = np.mgrid[0:512, 0:512] / 256 - 1; r = np.hypot(xx, yy); a = np.arctan2(yy, xx); n = noise(512, 512, 6); n2 = noise(512, 512, 7)
pat = .5 + .5 * np.sin(a * 16) * np.cos(r * 26) + .3 * (np.abs(r - .84) < .04) - .3 * (np.abs(r - .6) < .02); k = np.clip(pat * .6 + n * .7 - .2, 0, 1)[..., None]
rug = np.array([66, 80, 98]) * (1 - k) + np.array([150, 148, 146]) * k; w = np.clip(n2 * 2.4 - 1, 0, 1)[..., None] * .55; rug = rug * (1 - w) + np.array([124, 92, 84]) * w; rug *= (.8 + .4 * rng.random((512, 512)))[..., None]
put('rug', Image.fromarray(rug.clip(0, 255).astype('uint8')))
# platenhoes met plaat, kranten
q = Image.new('RGB', (256, 256), (205, 160, 60)); d = ImageDraw.Draw(q); d.ellipse([30, 30, 226, 226], fill=(18, 18, 18)); [d.ellipse([30 + i, 30 + i, 226 - i, 226 - i], outline=(34, 34, 34)) for i in range(4, 60, 3)]; d.ellipse([98, 98, 158, 158], fill=(160, 40, 30)); d.ellipse([124, 124, 132, 132], fill=(200, 200, 200)); put('sleeve', q)
q = Image.new('RGB', (256, 256), (206, 196, 170)); d = ImageDraw.Draw(q); d.rectangle([14, 12, 242, 34], fill=(50, 46, 42))
for cx in (14, 94, 174):
    for y in range(46, 246, 6):
        if cx == 94 and y < 120: continue
        d.line([cx, y, cx + random.randrange(48, 68), y], fill=(110, 102, 90), width=2)
q.paste(tone(crop('dam_bridge', .5, .45, .2, (148, 70)), bw=1), (94, 46)); put('paper', q)
a = np.asarray(atlas, float) * (.93 + .1 * noise(S, S, 7))[..., None] * np.array([1, .975, .92])
Image.fromarray(a.clip(0, 255).astype('uint8')).save(f'{OUT}/art_d.png'); json.dump(rects, open(f'{OUT}/art.json', 'w'), indent=0)
