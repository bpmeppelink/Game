# Maakt van twee doorgerekende vlammen (fire.cpp) één vel met 2 x 56 beelden, die naadloos rondlopen.
#   python3 fire.py hoog.bin laag.bin ../../public/ending/vlam.webp
import sys, numpy as np
from PIL import Image
W, H, COLS, N, X = 144, 256, 14, 56, 12
out = np.zeros((8 * H, COLS * W), 'u1')
for s, name in enumerate(sys.argv[1:3]):
    a = np.fromfile(name, 'f4').reshape(-1, 168, 120, 2)[:N + X, ::-1, 12:108, 0]
    for i in range(X): # het eind vloeit over in het begin
        k = (i + 1) / (X + 1); a[i] = a[i] * k + a[N + i] * (1 - k)
    a = a[:N]
    v = 1 - np.exp(-a * 13)                       # gloed, samengeperst; de kleur komt in de shader
    v[:, -5:] *= np.linspace(0.85, 0.0, 5)[None, :, None] # onderrand loopt zacht weg
    e = np.minimum(1, np.arange(96) / 6); v *= np.minimum(e, e[::-1])[None, None, :]; v[:, :6] *= np.linspace(0, 1, 6)[None, :, None]
    for i in range(N):
        im = np.asarray(Image.fromarray(v[i].astype('f4')).resize((W, H), Image.BICUBIC)); n = s * N + i
        out[(n // COLS) * H:(n // COLS + 1) * H, (n % COLS) * W:(n % COLS + 1) * W] = np.clip(im * 255 + 0.5, 0, 255)
Image.fromarray(out).convert('RGB').save(sys.argv[3], quality=82, method=6)
