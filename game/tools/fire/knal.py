# Maakt van een doorgerekende ontploffing (fire.cpp met KNAL) één vel: 28 beelden hitte, daaronder 28 beelden dekking.
#   ./fire knal.bin 28 2 0.34 6 1.2 0.4 44 && python3 knal.py knal.bin ../../public/ending/knal.webp
import sys, numpy as np
from PIL import Image
S, COLS, N = 256, 8, 28
a = np.fromfile(sys.argv[1], 'f4').reshape(-1, 246, 176, 2)[:N, ::-1]
a[..., 0] /= np.maximum(a[..., 1], 0.02) # hitte los van de dekking, anders krijgt de bal een donkere rand
out = np.zeros((8 * S, COLS * S), 'u1'); e = np.minimum(1, np.arange(176) / 13); e = np.minimum(e, e[::-1])[None, :]; t = np.minimum(1, np.arange(246) / 13)[:, None]
for i in range(N):
    for s in range(2):
        v = np.clip(a[i, :, :, s] * (e * t if s else 1), 0, 1).astype('f4'); im = np.asarray(Image.fromarray(v).resize((S, S), Image.BICUBIC)); n = s * 32 + i
        out[(n // COLS) * S:(n // COLS + 1) * S, (n % COLS) * S:(n % COLS + 1) * S] = np.clip(im * 255 + 0.5, 0, 255)
Image.fromarray(out).convert('RGB').save(sys.argv[2], quality=84, method=6)
