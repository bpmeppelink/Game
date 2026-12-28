// Rekent een echte vlam uit (3D-stroming: opstijgende hete lucht, wervels, opbrandende benzinedamp) en schrijft
// per beeld een plaatje van opzij. fire.py maakt er één vel van dat het spel als film afspeelt.
// Met een achtste getal (KNAL) rekent hij één ontploffing uit in plaats van een doorbrandende vlam; zie knal.py.
//   (de ontploffing met -DFIJN=176: een fijner rooster)
//   g++ -O3 -march=native -ffast-math -fopenmp fire.cpp -o fire && ./fire <uitvoer.bin> [beelden] [zaad]
// Uitvoer: per beeld NX*NY keer (gloed, rook) als float, onderste rij eerst.
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
using namespace std;
#ifndef FIJN
#define FIJN 120
#endif
const int NX = FIJN, NY = FIJN * 7 / 5, NZ = FIJN, N = NX * NY * NZ;
const float DX = 1.0f / NX, DT = 1 / 96.f; // vak van 1 m breed en 1,4 m hoog; 4 stappen per beeld (24 per seconde)
typedef vector<float> F;
inline int id(int x, int y, int z) { return x + NX * (y + NY * z); }
inline float smooth(float a, float b, float x) { x = min(1.f, max(0.f, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
static unsigned H(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static float vn(float x, float y, float z) { // vloeiende ruis -1..1
  int a = floor(x), b = floor(y), c = floor(z); x -= a; y -= b; z -= c; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z); float r = 0;
  for (int i = 0; i < 8; i++) r += (H(a + (i & 1), b + (i >> 1 & 1), c + (i >> 2)) % 20001 / 10000.f - 1) * ((i & 1) ? x : 1 - x) * ((i >> 1 & 1) ? y : 1 - y) * ((i >> 2) ? z : 1 - z);
  return r;
}
static inline float samp(const F& q, float x, float y, float z) {
  x = min(NX - 1.001f, max(0.f, x)); y = min(NY - 1.001f, max(0.f, y)); z = min(NZ - 1.001f, max(0.f, z));
  int i = x, j = y, k = z; x -= i; y -= j; z -= k; const float* p = &q[id(i, j, k)]; const int Y = NX, Z = NX * NY;
  return (1 - z) * ((1 - y) * ((1 - x) * p[0] + x * p[1]) + y * ((1 - x) * p[Y] + x * p[Y + 1])) + z * ((1 - y) * ((1 - x) * p[Z] + x * p[Z + 1]) + y * ((1 - x) * p[Z + Y] + x * p[Z + Y + 1]));
}
F u(N), v(N), w(N), T(N), Y(N), S(N), p(N), dv(N), t1(N), t2(N), ox(N), oy(N), oz(N), om(N), nu(N), nv(N), nw(N);
// MacCormack: vooruit, terug, en de fout eraf; houdt de randen van de vlam scherp
static void advect(const F& q, F& out) {
  const float s = DT / DX;
#pragma omp parallel for
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { int c = id(i, j, k); t1[c] = samp(q, i - u[c] * s, j - v[c] * s, k - w[c] * s); }
#pragma omp parallel for
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
    int c = id(i, j, k); float b = samp(t1, i + u[c] * s, j + v[c] * s, k + w[c] * s), r = t1[c] + 0.5f * (q[c] - b);
    float x = min(NX - 1.001f, max(0.f, i - u[c] * s)), y = min(NY - 1.001f, max(0.f, j - v[c] * s)), z = min(NZ - 1.001f, max(0.f, k - w[c] * s));
    int d = id(x, y, z); float lo = 1e9, hi = -1e9; for (int m = 0; m < 8; m++) { float e = q[d + (m & 1) + (m >> 1 & 1) * NX + (m >> 2) * NX * NY]; lo = min(lo, e); hi = max(hi, e); }
    out[c] = min(hi, max(lo, r));
  }
}
int main(int n, char** a) {
  FILE* f = fopen(a[1], "wb"); int frames = n > 2 ? atoi(a[2]) : 64, seed = n > 3 ? atoi(a[3]) : 1, warm = n > 8 ? 0 : 220; const float KNAL = n > 8 ? atof(a[8]) : 0;
  const float R = n > 4 ? atof(a[4]) : 0.26f, BUOY = n > 5 ? atof(a[5]) : 8, LIFE = n > 6 ? atof(a[6]) : 0.75f, EPS = n > 7 ? atof(a[7]) : 0.06f;
  for (int st = 0; st < warm + frames * 4; st++) {
    float t = st * DT, blow = KNAL * exp(-t * 16);
    if (KNAL) { if (st < 6) for (int k = 0; k < NZ; k++) for (int j = 0; j < NY / 2; j++) for (int i = 0; i < NX; i++) { // een bol benzinedamp, bobbelig van vorm
      float x = (i + .5f) * DX - .5f, y = (j + .5f) * DX - R, z = (k + .5f) * DX - .5f, m = smooth(0.11f, 0.07f, sqrt(x * x + y * y * 1.3f + z * z) + 0.05f * vn(x * 17 + seed * 9, y * 17, z * 17) + 0.02f * vn(x * 45, y * 45 + seed * 3, z * 45)); int c = id(i, j, k);
      if (m > 0) { Y[c] = max(Y[c], m); T[c] = max(T[c], m); } }
    } else
#pragma omp parallel for
    for (int k = 0; k < NZ; k++) for (int j = 0; j < 5; j++) for (int i = 0; i < NX; i++) {
      float x = (i + .5f) * DX - .5f, z = (k + .5f) * DX - .5f, r = sqrt(x * x + z * z * 1.6f);
      float e = 0.55f + 0.75f * vn(x * 6 + seed * 17, z * 6, t * 2.2f) + 0.3f * vn(x * 13, z * 13 + seed * 5, t * 4), m = smooth(R, R * 0.55f, r) * smooth(0.1f, 0.6f, e);
      int c = id(i, j, k); if (m > 0) { Y[c] = max(Y[c], m); T[c] = max(T[c], 0.55f * m); v[c] += (0.55f - v[c]) * 0.25f * m; u[c] += vn(x * 14, z * 14 + 50, t * 5) * 0.09f * m; w[c] += vn(x * 14 + 90, z * 14, t * 5) * 0.09f * m; }
    }
    for (F* q : {&u, &v, &w}) { // lichte stroperigheid: dempt het schaakbordpatroon dat een rooster als dit anders laat zien
#pragma omp parallel for
      for (int k = 1; k < NZ - 1; k++) for (int j = 1; j < NY - 1; j++) for (int i = 1; i < NX - 1; i++) { int c = id(i, j, k); const F& g = *q; t1[c] = g[c] + 0.05f * (g[c + 1] + g[c - 1] + g[c + NX] + g[c - NX] + g[c + NX * NY] + g[c - NX * NY] - 6 * g[c]); }
#pragma omp parallel for
      for (int k = 1; k < NZ - 1; k++) for (int j = 1; j < NY - 1; j++) for (int i = 1; i < NX - 1; i++) { int c = id(i, j, k); (*q)[c] = t1[c]; }
    }
    if (KNAL && st < 60) { // de klap maakt overal wervels, van groot tot klein
      const float A = 34 * DT * exp(-t * 5);
#pragma omp parallel for
      for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { int c = id(i, j, k); if (T[c] < 0.03f) continue; float x = i * DX, y = j * DX + seed * 7, z = k * DX, q = t * 3;
        for (int d = 0; d < 3; d++) { float a = d * 31.7f, e = 0.45f * vn(x * 9 + a, y * 9, z * 9 + q) + 0.9f * vn(x * 20, y * 20 + a, z * 20 - q) + 1.1f * vn(x * 38 + q, y * 38, z * 38 + a) + 0.9f * vn(x * 70, y * 70 + q, z * 70 + a); (d == 0 ? u : d == 1 ? v : w)[c] += A * e; } }
    }
    advect(u, nu); advect(v, nv); advect(w, nw); advect(T, ox); T.swap(ox); advect(Y, ox); Y.swap(ox); advect(S, ox); S.swap(ox); u.swap(nu); v.swap(nv); w.swap(nw);
#pragma omp parallel for
    for (int k = 1; k < NZ - 1; k++) for (int j = 0; j < NY; j++) for (int i = 1; i < NX - 1; i++) {
      int c = id(i, j, k), d = j ? NX : 0, e = j < NY - 1 ? NX : 0; float lap = Y[c + 1] + Y[c - 1] + Y[c + e] + Y[c - d] + Y[c + NX * NY] + Y[c - NX * NY] - 6 * Y[c];
      float y = Y[c] + lap * 0.012f; if (y > 0.002f) { y -= DT / LIFE * (0.7f + 0.6f * (1 - y)); if (y > 0) T[c] = max(T[c], smooth(0, 0.30f, y) * (1 - 0.45f * smooth(0.85f, 1.f, y))); else { y = 0; S[c] = min(1.5f, S[c] + 0.5f * T[c]); } }
      t2[c] = max(0.f, y); float q = T[c]; T[c] = max(0.f, q - DT * (KNAL ? (0.9f * q + 1.1f * q * q * q) * (1 + 0.9f * vn(i * DX * 22, j * DX * 22 - t * 9, k * DX * 22 + seed * 5)) : 0.5f * q + 3.2f * q * q * q)); if (KNAL && y > 0) S[c] = max(S[c], y); S[c] *= 1 - (KNAL ? 0.2f : 0.35f) * DT; v[c] += DT * BUOY * T[c];
    }
    Y.swap(t2);
    const int A = NX, B = NX * NY; const float h = 0.5f / DX;
#pragma omp parallel for
    for (int k = 1; k < NZ - 1; k++) for (int j = 1; j < NY - 1; j++) for (int i = 1; i < NX - 1; i++) {
      int c = id(i, j, k); ox[c] = (w[c + A] - w[c - A] - v[c + B] + v[c - B]) * h; oy[c] = (u[c + B] - u[c - B] - w[c + 1] + w[c - 1]) * h; oz[c] = (v[c + 1] - v[c - 1] - u[c + A] + u[c - A]) * h; om[c] = sqrt(ox[c] * ox[c] + oy[c] * oy[c] + oz[c] * oz[c]);
    }
#pragma omp parallel for
    for (int k = 2; k < NZ - 2; k++) for (int j = 2; j < NY - 2; j++) for (int i = 2; i < NX - 2; i++) {
      int c = id(i, j, k); float x = om[c + 1] - om[c - 1], y = om[c + A] - om[c - A], z = om[c + B] - om[c - B], l = sqrt(x * x + y * y + z * z) + 1e-3f, g = EPS * DX * DT * 10; x /= l; y /= l; z /= l;
      u[c] += g * (y * oz[c] - z * oy[c]); v[c] += g * (z * ox[c] - x * oz[c]); w[c] += g * (x * oy[c] - y * ox[c]);
    }
#pragma omp parallel for
    for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { // rand: rustige lucht
      int c = id(i, j, k), e = min(min(i, NX - 1 - i), min(k, NZ - 1 - k)); if (j == 0) v[c] = 0; if (e < 6) { float q = 0.9f + e * 0.016f; T[c] *= q; Y[c] *= q; u[c] *= q; w[c] *= q; }
      if (i && j && k && i < NX - 1 && j < NY - 1 && k < NZ - 1) dv[c] = (u[c + 1] - u[c - 1] + (j == 1 ? v[c + A] : v[c + A] - v[c - A]) + w[c + B] - w[c - B]) * 0.5f * DX - (Y[c] > 0.05f && Y[c] < 0.95f ? 0.9f * DX * DX : 0) - (KNAL && T[c] > 0.05f ? blow * DX * DX * (1 + 0.35f * vn(i * DX * 11, j * DX * 11 + seed * 11, k * DX * 11)) * smooth(0.05f, 0.4f, T[c]) : 0);
    }
    for (int it = 0; it < 44; it++) for (int col = 0; col < 2; col++) {
#pragma omp parallel for
      for (int k = 1; k < NZ - 1; k++) for (int j = 1; j < NY - 1; j++) for (int i = 1 + ((j + k + col) & 1); i < NX - 1; i += 2) { int c = id(i, j, k); float dn = j == 1 ? p[c] : p[c - A]; p[c] += 1.7f * ((p[c + 1] + p[c - 1] + p[c + A] + dn + p[c + B] + p[c - B] - dv[c]) / 6 - p[c]); }
    }
#pragma omp parallel for
    for (int k = 1; k < NZ - 1; k++) for (int j = 1; j < NY - 1; j++) for (int i = 1; i < NX - 1; i++) { int c = id(i, j, k); u[c] -= (p[c + 1] - p[c - 1]) * h; v[c] -= (p[c + A] - (j == 1 ? p[c] : p[c - A])) * h; w[c] -= (p[c + B] - p[c - B]) * h; }
    if (st >= warm && (st - warm) % 4 == 0) {
      F o(NX * NY * 2);
#pragma omp parallel for
      for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
        if (KNAL) { // dichte vuurbal: je ziet vooral de buitenkant, met donker roet ertussen
          float L = 0, tr = 1; for (int k = NZ - 1; k >= 0; k--) { int c = id(i, j, k); float d = S[c] + 0.5f * T[c], e = 1 - exp(-d * DX * 26); L += tr * e * T[c]; tr *= 1 - e; }
          o[(j * NX + i) * 2] = L; o[(j * NX + i) * 2 + 1] = 1 - tr; continue; }
        float L = 0, sm = 0, tr = 1; // van voren naar achteren: gloeiend roet straalt en dekt een beetje af
        for (int k = NZ - 1; k >= 0; k--) { int c = id(i, j, k); float y = Y[c], q = T[c], e = y > 0 ? smooth(0, 0.07f, y) * pow(q, 3.2f) : 0; L += tr * e * DX; tr *= exp(-e * DX * 2.2f); sm += S[c] * DX; }
        o[(j * NX + i) * 2] = L; o[(j * NX + i) * 2 + 1] = sm;
      }
      fwrite(o.data(), 4, o.size(), f); fflush(f);
    }
    if (st % 40 == 0) { float m = 0; for (float q : v) m = max(m, q); fprintf(stderr, "%d v=%.2f\n", st, m); }
  }
}
