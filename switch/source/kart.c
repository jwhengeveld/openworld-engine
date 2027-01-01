// Zie kart.h.
#include "kart.h"
#include "grond.h"
#include "rijtuig.h"
#include "wiskunde.h"
#include <string.h>

#define ST 2.0f
static float naar(float a, float b, float t) { return a + (b - a) * t; }
static const float* rij(int i) { return g_baan.r[(i % g_baan.n + g_baan.n) % g_baan.n]; }

int kart_bij(float x, float z, int i, int ver, float* langs, float* opzij) {
    int b = i; float bd = 1e9f;
    for (int d = -ver; d <= ver; d++) { const float *p = rij(i + d), q = (p[R_X] - x) * (p[R_X] - x) + (p[R_Z] - z) * (p[R_Z] - z); if (q < bd) { bd = q; b = i + d; } }
    if (bd > 900) for (int j = 0; j < g_baan.n; j++) { const float *p = rij(j), q = (p[R_X] - x) * (p[R_X] - x) + (p[R_Z] - z) * (p[R_Z] - z); if (q < bd) { bd = q; b = j; } }
    b = (b % g_baan.n + g_baan.n) % g_baan.n;
    const float *p = rij(b), tx = cosf(p[R_H]), tz = -sinf(p[R_H]), dx = x - p[R_X], dz = z - p[R_Z];
    *langs = dx * tx + dz * tz; *opzij = -dx * tz + dz * tx;
    return b;
}
// de hoogte van het wegdek; naast de baan de gewone grond
static float hoogte(int i, float langs, float opzij, float g, float y) {
    static const float KX[11] = { -1.24f, -1.18f, -1, -0.72f, -0.36f, 0, 0.36f, 0.72f, 1, 1.18f, 1.24f };
    const float *p = rij(i), w = p[R_W], o = fabsf(opzij);
    if (o > w + 0.75f) return g;
    const float X = o > w ? (opzij < 0 ? -1.0f : 1.0f) * (1 + (o - w) / 0.75f * 0.18f) : opzij / w;
    int j = 1;
    while (j < 8 && KX[j + 1] < X) j++;
    const float u = clampf((X - KX[j]) / (KX[j + 1] - KX[j]), 0, 1), t = clampf(langs / ST, -1, 1), e = fabsf(t);
    const float *a = p + R_DEK + j, *b = rij(i + (t < 0 ? -1 : 1)) + R_DEK + j;
    const float r = (a[0] * (1 - u) + a[1] * u) * (1 - e) + (b[0] * (1 - u) + b[1] * u) * e;
    return fabsf(r - y) > 1.4f && fabsf(g - y) < fabsf(r - y) ? g : r;
}
static float schans(float x, float z) {
    for (int i = 0; i < g_baan.schansen; i++) {
        const float *s = g_baan.schans[i], c = cosf(s[3]), q = -sinf(s[3]), dx = x - s[0], dz = z - s[2], u = dx * c + dz * q, v = -dx * q + dz * c;
        if (u > -2.4f && u < 2.4f && fabsf(v) < 2.7f) { const float t = (u + 2.4f) / 4.8f; return 0.69f * t * t * (3 - 2 * t) + 0.23f * t; }
    }
    return 0;
}
void kart_zet(Kart* k, float s, float opzij) {
    const int i = (int)floorf(s / ST);
    const float* p = rij(i);
    k->i = (i % g_baan.n + g_baan.n) % g_baan.n;
    k->x = p[R_X] + sinf(p[R_H]) * opzij; k->z = p[R_Z] + cosf(p[R_H]) * opzij; k->h = p[R_H];
    k->y = hoogte(k->i, 0, opzij, p[R_Y], p[R_Y]);
    k->v = k->vy = k->px = k->pz = k->draai = k->boost = k->lading = k->hoek = 0; k->drift = 0; k->lucht = k->schans = false;
    k->spin = k->ster = k->schok = 0;
    k->opzij = opzij; k->s = p == rij(0) ? 0 : (float)k->i * ST;
}
void kart_boost(Kart* k, float t) { k->boost = fmaxf(k->boost, t); }
static void muur(Kart* k, float nx, float nz, bool zacht) {
    const float fx = cosf(k->h), fz = -sinf(k->h), vn = (fx * k->v + k->px) * nx + (fz * k->v + k->pz) * nz;
    if (vn >= 0) return;
    const float r = clampf(-vn / fmaxf(1, fabsf(k->v)), 0, 1), stoot = zacht ? 0.9f : 0.65f;
    k->px += nx * -vn * stoot; k->pz += nz * -vn * stoot;
    k->v *= 1 - r * (zacht ? 0.28f : 0.55f);
    float tx = -nz, tz = nx;
    if (tx * fx + tz * fz < 0) { tx = -tx; tz = -tz; }
    if (k->v > 1) k->h += remainderf(atan2f(-tz, tx) - k->h, 2 * PI_F) * (zacht ? 0.1f : 0.22f);
    if (-vn > 9) { k->drift = 0; k->lading = 0; }
    if (-vn > 4) k->klap = fmaxf(k->klap, -vn);
}
void kart_stap(Kart* k, const KartStuur* in, float klas, float acc, float dt) {
    k->boost = fmaxf(0, k->boost - dt); k->rust = fmaxf(0, k->rust - dt);
    k->ster = fmaxf(0, k->ster - dt); k->schok = fmaxf(0, k->schok - dt);
    if (k->spin > 0) k->spin = fmaxf(0, k->spin - dt);
    if (k->terug > 0) {      // van de baan: even weg, dan van boven weer neergezet
        k->terug -= dt;
        if (k->terug > 0) return;
        kart_zet(k, (float)(k->i - 2) * ST, 0);
        k->y += 1.6f; k->lucht = true; k->rust = 1.5f;
    }
    float langs, op;
    k->i = kart_bij(k->x, k->z, k->i, 14, &langs, &op);
    k->opzij = op; k->s = fmodf((float)k->i * ST + langs + g_baan.L, g_baan.L);
    const float w = rij(k->i)[R_W], x = k->spin > 0 ? 0.0f : in->x;
    const float gas = k->spin > 0 ? 0.0f : in->gas;
    const float rem = k->spin > 0 ? 0.0f : in->rem;
    const bool dr_knop = k->spin > 0 ? false : in->drift;
    const Vloer g0 = grond(k->x, k->z, k->y + 1);
    k->buiten = fabsf(op) > w + 0.55f;
    const bool zacht = (g0.soort >= 10 && g0.soort <= 13) || g0.soort == 16 || g0.soort == 22 || g0.soort == 23;
    const float vlak = !k->buiten || k->lucht || k->boost > 0 || k->ster > 0 ? 1 : zacht ? 0.52f : 0.8f;
    float top = klas * (1 + 0.007f * (float)(k->munten > 10 ? 10 : k->munten)) * k->tempo * vlak;
    if (k->ster > 0) top *= 1.24f;
    if (k->boost > 0) top *= 1.34f;
    if (k->schok > 0) top *= 0.62f;
    const float vol = fabsf(k->v) / klas;
    if (gas > 0.05f) { if (k->v < top) k->v = fminf(top, k->v + acc * gas * (k->boost > 0 || k->ster > 0 ? 3.0f : 1) * (1.08f - 0.82f * powf(clampf(k->v / top, 0, 1), 1.6f)) * dt); }
    else if (rem > 0.05f) k->v = k->v > 0.3f ? fmaxf(0, k->v - 25 * dt) : fmaxf(-6.5f, k->v - 9 * dt);
    else k->v -= clampf(k->v, (k->spin > 0 ? -16.0f : -5.5f) * dt, (k->spin > 0 ? 16.0f : 5.5f) * dt);
    if (k->v > top) k->v -= (k->v - top) * fminf(1, dt * (vlak < 1 ? 3.2f : 1.5f));
    if ((k->boost > 0 || k->ster > 0) && k->v < top * 0.9f) k->v += 30 * dt;
    // een hupje, en vasthouden om te driften: hoe langer, hoe harder de stoot erna
    if (dr_knop && !k->was && !k->lucht) { k->vy = 2.7f; k->lucht = true; k->schans = false; }
    k->was = dr_knop;
    if (dr_knop && !k->drift && !k->lucht && fabsf(x) > 0.25f && k->v > klas * 0.42f && vlak > 0.9f) { k->drift = x > 0 ? 1 : -1; k->lading = 0; }
    float wil;
    if (k->drift) {
        const float mee = x * (float)k->drift;
        if (!dr_knop || k->v < klas * 0.3f) {
            if (k->lading > 0.75f) kart_boost(k, k->lading > 2.75f ? 1.8f : k->lading > 1.65f ? 1.15f : 0.65f);
            k->drift = 0; k->lading = 0; wil = 0;
        } else {
            k->lading += k->lucht ? 0 : dt * (0.72f + 0.55f * fmaxf(0, mee));
            wil = (float)k->drift * (0.98f + 0.72f * mee) * naar(1.35f, 1.02f, fminf(1, vol));
        }
    } else wil = x * naar(2.35f, 1.34f, fminf(1, vol)) * clampf(fabsf(k->v) / 5, 0, 1) * (k->v < 0 ? -1.0f : 1.0f) * (k->lucht ? 0.45f : 1) * (k->buiten ? 0.9f : 1);
    k->draai = naar(k->draai, wil, 1 - expf(-dt * (k->drift ? 7.0f : 11.0f)));
    k->h -= k->draai * dt;
    k->stuur = naar(k->stuur, x, 1 - expf(-dt * 12));
    k->hoek = naar(k->hoek, -(float)k->drift * (0.36f + 0.16f * x * (float)k->drift), 1 - expf(-dt * 8));
    k->rol = naar(k->rol, k->draai * vol * 0.075f, 1 - expf(-dt * 8));
    k->duik = naar(k->duik, k->boost > 0 || k->ster > 0 ? 0.09f : gas > 0.1f && vol < 0.6f ? 0.035f : rem > 0 ? -0.05f : 0, 1 - expf(-dt * 7));
    // verplaatsen in kleine stappen, met muren
    const float co = cosf(k->h), si = -sinf(k->h), vx = co * k->v + k->px, vz = si * k->v + k->pz, uit = expf(-dt * 4.2f);
    const int n = (int)ceilf(hypotf(vx, vz) * dt / 0.35f) + 1;
    k->px *= uit; k->pz *= uit; k->weg += k->v * dt;
    for (int j = 0; j < n; j++) {
        const float x0 = k->x, z0 = k->z;
        float nx = 0, nz = 0;
        k->x += vx * dt / (float)n; k->z += vz * dt / (float)n;
        if (!grond_bots(&k->x, &k->z, 0.78f, k->y + 0.15f, 1.1f, &nx, &nz)) continue;
        muur(k, nx, nz, false);
        if (hypotf(k->x - x0, k->z - z0) > 2.5f) { k->x = x0; k->z = z0; }
        break;
    }
    int i = kart_bij(k->x, k->z, k->i, 5, &langs, &op);
    const float *p = rij(i), W = p[R_W] + 1, over = op * p[R_WAL] - W;
    if (p[R_WAL] != 0 && over > 0 && over < 4) {        // de borden aan de buitenkant van een bocht houden je binnen
        const float rx = sinf(p[R_H]) * p[R_WAL], rz = cosf(p[R_H]) * p[R_WAL];
        k->x -= rx * over; k->z -= rz * over;
        muur(k, -rx, -rz, true);
        i = kart_bij(k->x, k->z, i, 5, &langs, &op);
    }
    const Vloer g = grond(k->x, k->z, k->y + 1.1f);
    if (fabsf(op) > rij(i)[R_W] + 13 || (g.soort == 17 && !g.dek && fabsf(op) > rij(i)[R_W] - 0.2f && k->y < g.h + 0.6f)) { k->terug = 0.9f; k->v = 0; return; }
    const float sh = schans(k->x, k->z), gy = hoogte(i, langs, op, g.h, k->y) + sh;
    if (k->lucht) {
        k->vy -= (k->schans ? 15.0f : 21.0f) * dt; k->y += k->vy * dt;
        if (k->y <= gy) { k->y = gy; k->lucht = k->schans = false; k->vy = 0; }
    } else {
        const float d = gy - k->y;
        if (sh == 0 && k->sprong > 0.4f && k->v > 9) { k->lucht = k->schans = true; k->vy = 4.6f + k->v * 0.085f; }
        else if (d < -0.45f) { k->lucht = true; k->vy = 0; }
        else k->y += d * fminf(1, dt * (d > 0 ? 28 : 20));
    }
    k->sprong = sh;
    for (int q = 0; q < g_baan.platen; q++) {
        const float *b = g_baan.plaat[q], dx = k->x - b[0], dz = k->z - b[2], c = cosf(b[3]), e = -sinf(b[3]);
        if (!k->lucht && fabsf(dx * c + dz * e) < 2.6f && fabsf(-dx * e + dz * c) < 1.8f) kart_boost(k, 0.9f);
    }
}
