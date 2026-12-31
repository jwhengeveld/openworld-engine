// Zie grond.h.
#include "grond.h"
#include "pak.h"
#include "schilder.h"
#include <math.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define T 250.0f
#define HOK 10            // muren in hokken van 10 m
#define HN 25
#define STAAN 25

enum { LEEG, GEVRAAGD, STAAT, KAPOT };
typedef struct {
    int tx, ty; atomic_int stand;
    int16_t *hoogte, *dek; uint8_t *klas, *top; float* muur; uint32_t muren;
    uint32_t begin[HN * HN + 1]; uint32_t* wie;
} Tegel;
static Tegel s_t[STAAN];
static char s_map[512];
static _Atomic float s_x, s_z;

bool grond_begin(const char* map) { snprintf(s_map, sizeof(s_map), "%s", map); memset(s_t, 0, sizeof(s_t)); return true; }
static void weg(Tegel* t) {
    free(t->hoogte); free(t->dek); free(t->klas); free(t->top); free(t->muur); free(t->wie);
    t->hoogte = t->dek = NULL; t->klas = t->top = NULL; t->muur = NULL; t->wie = NULL; t->muren = 0;
}
void grond_einde(void) { for (int i = 0; i < STAAN; i++) { weg(&s_t[i]); atomic_store(&s_t[i].stand, LEEG); } }
static float ver(int tx, int ty, float x, float z) {
    const float x0 = (float)tx * T, z0 = -(float)(ty + 1) * T;
    return hypotf(fmaxf(0, fmaxf(x0 - x, x - x0 - T)), fmaxf(0, fmaxf(z0 - z, z - z0 - T)));
}
static Tegel* tegel(float x, float z) {
    const int tx = (int)floorf(x / T), ty = (int)floorf(-z / T);
    static _Thread_local Tegel* laatst;
    if (laatst && laatst->tx == tx && laatst->ty == ty && atomic_load(&laatst->stand) == STAAT) return laatst;
    for (int i = 0; i < STAAN; i++) if (s_t[i].tx == tx && s_t[i].ty == ty && atomic_load(&s_t[i].stand) == STAAT) return laatst = &s_t[i];
    return NULL;
}
bool grond_er(float x, float z) {
    if (tegel(x, z)) return true;
    const int tx = (int)floorf(x / T), ty = (int)floorf(-z / T);
    for (int i = 0; i < STAAN; i++) if (s_t[i].tx == tx && s_t[i].ty == ty && atomic_load(&s_t[i].stand) == KAPOT) return true;
    return false;
}
void grond_plek(float x, float z) {
    atomic_store(&s_x, x); atomic_store(&s_z, z);
    const int cx = (int)floorf(x / T), cy = (int)floorf(-z / T);
    for (int i = 0; i < STAAN; i++) {
        const int st = atomic_load(&s_t[i].stand);
        if ((st == STAAT || st == KAPOT) && ver(s_t[i].tx, s_t[i].ty, x, z) > 420) { atomic_store(&s_t[i].stand, LEEG); weg(&s_t[i]); }
    }
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
        const int tx = cx + a, ty = cy + b;
        Tegel* vrij = NULL; bool er = false;
        if (tx < g_stad.tx || ty < g_stad.ty || tx >= g_stad.tx + g_stad.tb || ty >= g_stad.ty + g_stad.th) continue;
        for (int i = 0; i < STAAN; i++) {
            const int st = atomic_load(&s_t[i].stand);
            if (st == LEEG) vrij = &s_t[i]; else if (s_t[i].tx == tx && s_t[i].ty == ty) er = true;
        }
        if (er || !vrij) continue;
        vrij->tx = tx; vrij->ty = ty;
        atomic_store(&vrij->stand, GEVRAAGD);
    }
}
static void hokken(Tegel* t) {
    // twee keer langs: eerst tellen, dan invullen. Een muur staat in elk hok dat hij (met een meter erbij) raakt.
    const float x0 = (float)t->tx * T, z0 = -(float)(t->ty + 1) * T;
    uint32_t *nu = calloc(HN * HN + 1, 4);
    for (int keer = 0; keer < 2; keer++) {
        for (uint32_t i = 0; i < t->muren; i++) {
            const float* m = t->muur + i * 6;
            const int a0 = (int)fmaxf(0, floorf((fminf(m[0], m[2]) - x0 - 2) / HOK)), a1 = (int)fminf(HN - 1, floorf((fmaxf(m[0], m[2]) - x0 + 2) / HOK));
            const int b0 = (int)fmaxf(0, floorf((fminf(m[1], m[3]) - z0 - 2) / HOK)), b1 = (int)fminf(HN - 1, floorf((fmaxf(m[1], m[3]) - z0 + 2) / HOK));
            for (int a = a0; a <= a1; a++) for (int b = b0; b <= b1; b++) { const int k = b * HN + a; if (keer) t->wie[t->begin[k] + nu[k]] = i; nu[k]++; }
        }
        if (!keer) { uint32_t n = 0; for (int k = 0; k <= HN * HN; k++) { t->begin[k] = n; n += k < HN * HN ? nu[k] : 0; } t->wie = malloc((n + 1) * 4); memset(nu, 0, (HN * HN + 1) * 4); }
    }
    free(nu);
}
bool grond_haal(float dichterbij) {
    Tegel* t = NULL; float d = dichterbij + 1;
    const float x = atomic_load(&s_x), z = atomic_load(&s_z);
    for (int i = 0; i < STAAN; i++) if (atomic_load(&s_t[i].stand) == GEVRAAGD) { const float v = ver(s_t[i].tx, s_t[i].ty, x, z); if (v < d) { d = v; t = &s_t[i]; } }
    if (!t) return false;
    char pad[600]; Pak p;
    snprintf(pad, sizeof(pad), "%s/grond/%d_%d.bin", s_map, t->tx, t->ty);
    if (!pak_open(&p, pad)) { atomic_store(&t->stand, KAPOT); return true; }
    void* q[5] = { 0 }; uint32_t n[5], a, st;
    static const uint32_t MAAT[5] = { 127 * 127 * 2, 252 * 252 * 2, 500 * 500, 500 * 500, 0 };
    bool goed = true;
    for (int i = 0; i < 5; i++) { n[i] = pak_u32(&p); if (n[i]) { q[i] = pak_rij(&p, &a, &st); if (!q[i] || a * st != n[i] || (MAAT[i] && n[i] != MAAT[i])) goed = false; } }
    pak_dicht(&p);
    t->hoogte = q[0]; t->dek = q[1]; t->klas = q[2]; t->top = q[3]; t->muur = q[4]; t->muren = q[4] ? n[4] / 24 : 0;
    if (!goed || !t->hoogte || !t->klas) { weg(t); atomic_store(&t->stand, KAPOT); return true; }
    hokken(t);
    atomic_store(&t->stand, STAAT);
    return true;
}
static float vlak(const Tegel* t, float x, float z) {
    const float c = (x - (float)t->tx * T) / 2 + 0.5f, r = ((float)(t->ty + 1) * T + z) / 2 + 0.5f;
    const int i = (int)c, j = (int)r; const float u = c - (float)i, v = r - (float)j;
    const int16_t* H = t->hoogte + j * 127 + i;
    return ((float)H[0] * (1 - u) * (1 - v) + (float)H[1] * u * (1 - v) + (float)H[127] * (1 - u) * v + (float)H[128] * u * v) / 100;
}
static bool brug(const Tegel* t, float x, float z, float* h) {
    if (!t->dek) return false;
    const float c = x - (float)t->tx * T + 0.5f, r = (float)(t->ty + 1) * T + z + 0.5f;
    const int i = (int)c, j = (int)r; const float u = c - (float)i, v = r - (float)j;
    const int16_t* D = t->dek + j * 252 + i;
    const float a[4] = { (1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v };
    const int16_t q[4] = { D[0], D[1], D[252], D[253] };
    float s = 0, w = 0;
    for (int k = 0; k < 4; k++) if (q[k] > -32000) { s += (float)q[k] * a[k]; w += a[k]; }
    if (w <= 0.35f) return false;
    *h = s / w / 100;
    return true;
}
static float zak(int c) {
    switch (c) { case 1: case 2: return -0.1f; case 3: case 4: return -0.07f; case 7: case 8: return -0.08f; case 9: return -0.03f; case 19: return -0.05f; case 10: return 0.02f; default: return 0; }
}
Vloer grond(float x, float z, float y) {
    const Tegel* t = tegel(x, z);
    if (!t) return (Vloer){ y < 1e8f ? y : 0, 6, false };
    const int k = (int)fminf(499, ((float)(t->ty + 1) * T + z) * 2) * 500 + (int)fminf(499, (x - (float)t->tx * T) * 2);
    const float h = vlak(t, x, z);
    float d;
    if (brug(t, x, z, &d) && y > d - (d - h > 1.2f ? 0.9f : 1.3f) && d > h - 1) {
        const int c = t->top && t->top[k] ? t->top[k] : 6;
        return (Vloer){ d + zak(c), c, true };
    }
    return (Vloer){ h + zak(t->klas[k]), t->klas[k], false };
}
bool grond_bots(float* x, float* z, float r, float y, float hoog, float* nx, float* nz) {
    const Tegel* t = tegel(*x, *z);
    if (!t || !t->wie) return false;
    const float x0 = (float)t->tx * T, z0 = -(float)(t->ty + 1) * T;
    bool raak = false;
    const int k = (int)fminf(HN - 1, (*z - z0) / HOK) * HN + (int)fminf(HN - 1, (*x - x0) / HOK);
    for (int it = 0; it < 2; it++) for (uint32_t i = t->begin[k]; i < t->begin[k + 1]; i++) {
        const float* m = t->muur + t->wie[i] * 6;
        if (y + hoog < m[4] || y + 0.35f > m[5]) continue;
        const float dx = m[2] - m[0], dz = m[3] - m[1], l = dx * dx + dz * dz;
        const float q = l > 1e-9f ? clampf01(((*x - m[0]) * dx + (*z - m[1]) * dz) / l) : 0;
        const float ex = *x - m[0] - dx * q, ez = *z - m[1] - dz * q, d = sqrtf(ex * ex + ez * ez);
        if (d >= r) continue;
        const float a = d > 1e-5f ? ex / d : -dz / sqrtf(l + 1e-9f), b = d > 1e-5f ? ez / d : dx / sqrtf(l + 1e-9f);
        *x += a * (r - d); *z += b * (r - d);
        if (nx) { *nx = a; *nz = b; }
        raak = true;
    }
    return raak;
}
float grond_zicht(float x0, float y0, float z0, float x1, float y1, float z1) {
    float beste = 1;
    const float dx = x1 - x0, dz = z1 - z0;
    const int n = (int)(hypotf(dx, dz) / 4) + 1;
    int vorig = -1; const Tegel* vt = NULL;
    for (int s = 0; s <= n; s++) {
        const float x = x0 + dx * (float)s / (float)n, z = z0 + dz * (float)s / (float)n;
        const Tegel* t = tegel(x, z);
        if (!t || !t->wie) continue;
        const int k = (int)fminf(HN - 1, (z + (float)(t->ty + 1) * T) / HOK) * HN + (int)fminf(HN - 1, (x - (float)t->tx * T) / HOK);
        if (k == vorig && t == vt) continue;
        vorig = k; vt = t;
        for (uint32_t i = t->begin[k]; i < t->begin[k + 1]; i++) {
            const float *m = t->muur + t->wie[i] * 6, bx = m[2] - m[0], bz = m[3] - m[1], den = dx * bz - dz * bx;
            if (fabsf(den) < 1e-9f) continue;
            const float q = ((m[0] - x0) * bz - (m[1] - z0) * bx) / den, u = ((m[0] - x0) * dz - (m[1] - z0) * dx) / den;
            if (q <= 0 || q >= beste || u < 0 || u > 1) continue;
            const float y = y0 + (y1 - y0) * q;
            if (y < m[5] && y > m[4] - 1) beste = q;
        }
    }
    return beste;
}
