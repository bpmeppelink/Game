// Lichtberekening voor level 1: volgt lichtstralen vanuit elk blokje lucht (zie bake.mjs).
// Bouwen: g++ -O3 -march=native -ffast-math -pthread bake.cpp -o bake
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <thread>
#include <vector>
using namespace std;
struct V { float x, y, z; V(float a = 0, float b = 0, float c = 0) : x(a), y(b), z(c) {} float operator[](int i) const { return (&x)[i]; } float &operator[](int i) { return (&x)[i]; } };
static V operator+(V a, V b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); } static V operator-(V a, V b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static V operator*(V a, float s) { return V(a.x * s, a.y * s, a.z * s); } static V operator*(V a, V b) { return V(a.x * b.x, a.y * b.y, a.z * b.z); }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; } static V cross(V a, V b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static V norm(V a) { return a * (1 / sqrtf(dot(a, a) + 1e-20f)); } static float lum(V c) { return .3f * c.x + .59f * c.y + .11f * c.z; }
struct Tri { V a, e1, e2, n; int m; }; struct Mat { V alb, emi; float two; };
struct Light { V p, d, c; float cosO, cosI; int g, direct, dir; };
struct Node { V lo; int l; V hi; int n; };
vector<Tri> T; vector<Mat> M; vector<Light> L; vector<Node> N; V sky;
int build(vector<int> &id, vector<V> &cen, int s, int e) {
  int me = N.size(); N.push_back({}); V lo(1e9, 1e9, 1e9), hi(-1e9, -1e9, -1e9), cl = lo, ch = hi;
  for (int i = s; i < e; i++) { Tri &t = T[id[i]]; V q[3] = {t.a, t.a + t.e1, t.a + t.e2}; for (V &p : q) for (int k = 0; k < 3; k++) { lo[k] = min(lo[k], p[k]); hi[k] = max(hi[k], p[k]); } for (int k = 0; k < 3; k++) { cl[k] = min(cl[k], cen[id[i]][k]); ch[k] = max(ch[k], cen[id[i]][k]); } }
  N[me].lo = lo; N[me].hi = hi; int n = e - s;
  auto leaf = [&] { N[me].l = s; N[me].n = n; return me; };
  if (n <= 3) return leaf();
  // indeling met 16 bakken
  float best = 1e30; int ba = -1, bb = 0;
  for (int a = 0; a < 3; a++) { float w = ch[a] - cl[a]; if (w < 1e-6) continue; struct B { V lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); int n = 0; } b[16];
    for (int i = s; i < e; i++) { int k = min(15, int((cen[id[i]][a] - cl[a]) / w * 16)); Tri &t = T[id[i]]; V q[3] = {t.a, t.a + t.e1, t.a + t.e2}; for (V &p : q) for (int j = 0; j < 3; j++) { b[k].lo[j] = min(b[k].lo[j], p[j]); b[k].hi[j] = max(b[k].hi[j], p[j]); } b[k].n++; }
    float ra[16]; int rn[16]; B r; auto grow = [](B &x, B &y) { for (int j = 0; j < 3; j++) { x.lo[j] = min(x.lo[j], y.lo[j]); x.hi[j] = max(x.hi[j], y.hi[j]); } x.n += y.n; }; auto area = [](B &x) { if (!x.n) return 0.f; V d = x.hi - x.lo; return d.x * d.y + d.y * d.z + d.z * d.x; };
    for (int k = 15; k > 0; k--) { grow(r, b[k]); ra[k] = area(r); rn[k] = r.n; } B l; for (int k = 1; k < 16; k++) { grow(l, b[k - 1]); float c = area(l) * l.n + ra[k] * rn[k]; if (l.n && rn[k] && c < best) { best = c; ba = a; bb = k; } } }
  if (ba < 0) { if (n <= 12) return leaf(); int m = (s + e) / 2; build(id, cen, s, m); int r = build(id, cen, m, e); N[me].l = r; N[me].n = 0; return me; }
  float w = ch[ba] - cl[ba]; int m = partition(id.begin() + s, id.begin() + e, [&](int i) { return min(15, int((cen[i][ba] - cl[ba]) / w * 16)) < bb; }) - id.begin();
  build(id, cen, s, m); int r = build(id, cen, m, e); N[me].l = r; N[me].n = 0; return me;
}
static bool hitTri(const Tri &t, V o, V d, float &tm) { V p = cross(d, t.e2); float det = dot(t.e1, p); if (fabsf(det) < 1e-12f) return false; float iv = 1 / det; V s = o - t.a; float u = dot(s, p) * iv; if (u < 0 || u > 1) return false; V q = cross(s, t.e1); float v = dot(d, q) * iv; if (v < 0 || u + v > 1) return false; float r = dot(t.e2, q) * iv; if (r < 1e-4f || r >= tm) return false; tm = r; return true; }
static int trace(V o, V d, float &tm, bool any) {
  V id(1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)); int st[64], sp = 0, cur = 0, best = -1;
  auto box = [&](const Node &n) { float t0 = 0, t1 = tm; for (int k = 0; k < 3; k++) { float a = (n.lo[k] - o[k]) * id[k], b = (n.hi[k] - o[k]) * id[k]; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); } return t0 <= t1 ? t0 : 1e30f; };
  if (box(N[0]) > 1e29f) return -1;
  while (true) { const Node &n = N[cur];
    if (n.n) { for (int i = n.l; i < n.l + n.n; i++) if (hitTri(T[i], o, d, tm)) { best = i; if (any) return i; } if (!sp) break; cur = st[--sp]; continue; }
    int a = cur + 1, b = n.l; float ta = box(N[a]), tb = box(N[b]); if (ta > tb) { swap(a, b); swap(ta, tb); }
    if (ta > 1e29f) { if (!sp) break; cur = st[--sp]; } else { if (tb < 1e29f) st[sp++] = b; cur = a; } }
  return best;
}
struct Rng { uint32_t s; float f() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) * (1.f / 16777216); } };
// licht van lamp i op punt p: richting, sterkte (zonder schaduw)
static V arrive(const Light &l, V p, V &d, float &dist) { if (l.dir) { d = l.d * -1; dist = 200; return l.c; } V q = l.p - p; float r2 = max(dot(q, q), .01f); dist = sqrtf(r2); d = q * (1 / dist); float f = 1 / r2; if (l.cosO > -1) { float c = -dot(d, l.d), t = min(1.f, max(0.f, (c - l.cosO) / max(1e-4f, l.cosI - l.cosO))); f *= t * t * (3 - 2 * t); } return l.c * f; }
static bool visible(V p, V d, float dist, Rng &r, const Light &l) { V j(r.f() - .5f, r.f() - .5f, r.f() - .5f); if (!l.dir) { V q = d * dist + j * .12f; dist = sqrtf(dot(q, q)); d = q * (1 / dist); } float t = dist - .06f; return t < .02f || trace(p, d, t, true) < 0; }
static V cosDir(V n, Rng &r) { float u = 2 * r.f() - 1, a = 6.2831853f * r.f(), s = sqrtf(max(0.f, 1 - u * u)); return norm(n + V(s * cosf(a), s * sinf(a), u) * .999f); }
// straling die uit richting d op o aankomt; flikkerlicht apart
static void radiance(V o, V d, Rng &r, V &out, float &fl, float &t0, int &back) {
  V thr(1, 1, 1); out = V(); fl = 0; t0 = 1e9; back = 0; float w[256];
  for (int b = 0; b < 4; b++) {
    float t = 300; int h = trace(o, d, t, false); if (!b) t0 = h < 0 ? 1e9 : t;
    if (h < 0) { float up = max(0.f, d.y); out = out + thr * sky * (.55f + .6f * (1 - up)) * (d.y < 0 ? .2f : 1); return; }
    const Tri &tr = T[h]; const Mat &m = M[tr.m]; V n = tr.n; if (dot(n, d) > 0) { n = n * -1; if (!b && !m.two) back = 1; }
    out = out + thr * m.emi; V p = o + d * t + n * .002f; thr = thr * m.alb; if (max(thr.x, max(thr.y, thr.z)) < .004f) return;
    float sum = 0; V ld; float dist; for (size_t i = 0; i < L.size(); i++) { V e = arrive(L[i], p, ld, dist); float c = dot(ld, n); w[i] = c > 0 ? lum(e) * c + 1e-9f : 0; sum += w[i]; }
    if (sum > 0) { float u = r.f() * sum; size_t i = 0; while (i + 1 < L.size() && (u -= w[i]) > 0) i++; if (w[i] > 0) { V e = arrive(L[i], p, ld, dist); if (visible(p, ld, dist, r, L[i])) { V c = thr * e * (dot(ld, n) * sum / w[i] * .3183099f); if (L[i].g) fl += lum(c); else out = out + c; } } }
    d = cosDir(n, r); o = p;
  }
}
int main(int c, char **v) {
  string dir = v[1]; int spp = atoi(v[2]); FILE *f = fopen((dir + "/scene.bin").c_str(), "rb"); int h[3]; if (!f || fread(h, 4, 3, f) != 3) return 1;
  T.resize(h[0]); M.resize(h[1]); L.resize(h[2]); vector<float> p(h[0] * 9), q(h[1] * 7), l(h[2] * 14); vector<int> mi(h[0]);
  if (!fread(p.data(), 4, p.size(), f) || !fread(mi.data(), 4, mi.size(), f) || !fread(q.data(), 4, q.size(), f) || !fread(l.data(), 4, l.size(), f)) return 1; fclose(f);
  sky = V(atof(v[3]), atof(v[4]), atof(v[5]));
  for (int i = 0; i < h[1]; i++) { float *a = &q[i * 7]; M[i] = {V(min(a[0], .9f), min(a[1], .9f), min(a[2], .9f)), V(a[3], a[4], a[5]), a[6]}; }
  for (int i = 0; i < h[2]; i++) { float *a = &l[i * 14]; L[i] = {V(a[0], a[1], a[2]), norm(V(a[3], a[4], a[5])), V(a[6], a[7], a[8]), a[9], a[10], (int)a[11], (int)a[12], (int)a[13]}; }
  vector<Tri> S(h[0]); vector<V> cen(h[0]); vector<int> id(h[0]);
  for (int i = 0; i < h[0]; i++) { float *a = &p[i * 9]; V A(a[0], a[1], a[2]), B(a[3], a[4], a[5]), C(a[6], a[7], a[8]); S[i] = {A, B - A, C - A, norm(cross(B - A, C - A)), mi[i]}; cen[i] = (A + B + C) * (1 / 3.f); id[i] = i; }
  T = S; build(id, cen, 0, h[0]); for (int i = 0; i < h[0]; i++) T[i] = S[id[i]];
  fprintf(stderr, "%d driehoeken, %zu knopen, %d lampen\n", h[0], N.size(), h[2]);
  for (int a = 6; a + 7 < c; a += 8) {
    string name = v[a]; V mn(atof(v[a + 1]), atof(v[a + 2]), atof(v[a + 3])); int D[3] = {atoi(v[a + 4]), atoi(v[a + 5]), atoi(v[a + 6])}; float cell = atof(v[a + 7]);
    size_t n = (size_t)D[0] * D[1] * D[2]; vector<float> R(n * 9); atomic<int> row{0}; vector<thread> th; int rows = D[1] * D[2];
    for (int t = 0; t < 4; t++) th.emplace_back([&] { int y; while ((y = row++) < rows) for (int x = 0; x < D[0]; x++) {
      size_t i = (size_t)y * D[0] + x; V o = mn + V((x + .5f) * cell, (y % D[1] + .5f) * cell, (y / D[1] + .5f) * cell); Rng r{uint32_t(i * 2654435761u) | 1}; r.f(); r.f();
      V E, dl; float fl = 0, open = 0; int back = 0, done = 0; float rot = r.f(), ju = r.f(); V col; const float K = 1.f;
      for (int k = 0; k < spp; k++) { int kk = (k * 37) % spp; float u = 1 - 2 * (kk + ju) / spp, ph = 6.2831853f * (kk * .618034f + rot), s = sqrtf(max(0.f, 1 - u * u)); V d(s * cosf(ph), u, s * sinf(ph)), rad; float g, t0; int b; radiance(o, d, r, rad, g, t0, b); back += b; done++; float mx = lum(rad) + g; if (mx > 6) { rad = rad * (6 / mx); g *= 6 / mx; } col = col + rad; fl += g; dl = dl + d * (lum(rad) + g); open += min(1.f, t0 / (cell * 5)); if (k == 31 && back > 20) break; }
      float iv = K / done; col = col * iv; fl *= iv; dl = dl * iv; open *= iv; bool solid = back > done * .3f;
      if (!solid) for (const Light &q : L) if (q.direct) { V ld; float ds; V e = arrive(q, o, ld, ds) * .25f * .3183099f; float w = lum(e); if (w < 2e-6f) continue; int vis = 0; for (int k = 0; k < 8; k++) vis += visible(o, ld, ds, r, q); e = e * (vis / 8.f); w *= vis / 8.f; if (q.g) fl += w; else col = col + e; dl = dl + ld * w; }
      float *z = &R[i * 9]; col = col * 3.14159265f; z[0] = col.x; z[1] = col.y; z[2] = col.z; z[3] = fl * 3.14159265f; dl = dl * (3.14159265f * 2 / 1.75f); z[4] = dl.x; z[5] = dl.y; z[6] = dl.z; z[7] = open; z[8] = solid ? 0 : 1; }
      });
    for (auto &t : th) t.join(); FILE *g = fopen((dir + "/" + name + ".raw").c_str(), "wb"); fwrite(R.data(), 4, R.size(), g); fclose(g); fprintf(stderr, "%s klaar\n", name.c_str());
  }
}
