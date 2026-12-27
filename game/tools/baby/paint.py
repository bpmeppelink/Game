"""Oude witte verf op hout, langs de nerf (v) afgebladderd, voor het ledikant: wieg_d, wieg_n, wieg_a.  python3 paint.py <map>"""
import sys, numpy as np, cv2
S = 1024; rng = np.random.default_rng(5); f32 = np.float32
def N(kx, ky):
    a = np.fft.rfft2(rng.standard_normal((S, S))); fy, fx = np.fft.fftfreq(S)[:, None], np.fft.rfftfreq(S)[None]; a = np.fft.irfft2(a * np.exp(-2 * np.pi ** 2 * ((fx * kx) ** 2 + (fy * ky) ** 2)), (S, S)); return (a / a.std()).astype(f32)   # naadloos
def blur(a, k): p = 40; return cv2.GaussianBlur(np.pad(a, p, mode='wrap'), (0, 0), k)[p:-p, p:-p]
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); rgb = lambda *c: np.array(c, f32) / 255
mix = lambda a, b, t: a + (b - a) * t[..., None]
grain = .6 * N(1.4, 60) + .4 * N(.8, 24); k = .95 * N(26, 70) + .55 * N(9, 30) + .38 * N(2.5, 13) + .2 * N(1, 5) + .25 * grain; k /= k.std()
bare = sm(.92, 1.0, k); thin = sm(.35, .9, k) * (1 - bare); edge = blur(bare, 2.2) * (1 - bare)
wood = mix(np.broadcast_to(rgb(74, 58, 44), (S, S, 3)), np.broadcast_to(rgb(146, 126, 102), (S, S, 3)), np.clip(.5 + .24 * grain + .12 * N(30, 90), 0, 1)); wood = mix(wood, wood * .4, sm(1.3, 2.2, N(.9, 26)))
coat = np.ones((S, S, 3), f32) * rgb(190, 183, 162) * (1 + .035 * N(1.2, 40) + .05 * N(60, 60))[..., None]; coat = mix(coat, coat * rgb(206, 190, 158), sm(-.4, 1.6, N(50, 80)) * .8); coat = mix(coat, coat * rgb(150, 128, 98), sm(.6, 2, N(14, 26)) * .55)
crack = np.exp(-(N(5, 34) / .035) ** 2) * sm(.1, 1, N(30, 40)); coat = mix(coat, coat * .4, crack * .75); coat = mix(coat, coat * rgb(200, 184, 160), thin * .6)
c = mix(coat, wood, bare); c = mix(c, c * .5, np.clip(edge * 1.5, 0, .8)); h = (1 - bare) * 2.6 + bare * grain * .5 - crack * 1.2 + .15 * N(1.2, 40) + .5 * edge
hb = blur(h.astype(f32), .7); gx, gy = [(np.roll(hb, -1, a) - np.roll(hb, 1, a)) / 2 for a in (1, 0)]; n = np.stack([-gx * .9, gy * .9, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
arm = np.stack([np.clip(1 - edge * .6 - bare * .12, 0, 1), np.clip(.62 + .28 * bare + .06 * N(20, 40), .3, 1), np.zeros((S, S))], -1)
for nm, im in (('d', c), ('n', n * .5 + .5), ('a', arm)): cv2.imwrite(f'{sys.argv[1]}/wieg_{nm}.png', (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)[:, :, ::-1])
