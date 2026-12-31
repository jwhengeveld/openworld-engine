// Rekenen in drie dimensies: matrices staan per kolom, zoals OpenGL ze wil. x is oost, y omhoog, z zuid.
#pragma once
#include <math.h>
#include <stdbool.h>
#include <string.h>

typedef struct { float x, y, z; } Plek;
static inline float clampf01(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

static inline void m4_keer(float* u, const float* a, const float* b) {
    for (int k = 0; k < 4; k++)
        for (int r = 0; r < 4; r++) u[k * 4 + r] = a[r] * b[k * 4] + a[4 + r] * b[k * 4 + 1] + a[8 + r] * b[k * 4 + 2] + a[12 + r] * b[k * 4 + 3];
}
static inline void m4_lens(float* m, float hoek, float verh, float dicht, float ver) {
    const float f = 1.0f / tanf(hoek * 0.5f);
    for (int i = 0; i < 16; i++) m[i] = 0;
    m[0] = f / verh; m[5] = f; m[10] = -(ver + dicht) / (ver - dicht); m[11] = -1; m[14] = -2 * ver * dicht / (ver - dicht);
}
static inline Plek p_min(Plek a, Plek b) { return (Plek){ a.x - b.x, a.y - b.y, a.z - b.z }; }
static inline float p_in(Plek a, Plek b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline Plek p_kruis(Plek a, Plek b) { return (Plek){ a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; }
static inline Plek p_een(Plek a) { const float l = sqrtf(p_in(a, a)); return l > 1e-9f ? (Plek){ a.x / l, a.y / l, a.z / l } : a; }
// kijk vanuit oog naar doel
static inline void m4_kijk(float* m, Plek oog, Plek doel) {
    const Plek z = p_een(p_min(oog, doel)), x = p_een(p_kruis((Plek){ 0, 1, 0 }, z)), y = p_kruis(z, x);
    const float u[16] = { x.x, y.x, z.x, 0, x.y, y.y, z.y, 0, x.z, y.z, z.z, 0, -p_in(x, oog), -p_in(y, oog), -p_in(z, oog), 1 };
    for (int i = 0; i < 16; i++) m[i] = u[i];
}
// op zijn plaats, gedraaid om de as omhoog (h = 0 kijkt naar +x)
static inline void m4_zet(float* m, float x, float y, float z, float h, float maat) {
    const float c = cosf(h) * maat, s = sinf(h) * maat;
    const float u[16] = { c, 0, -s, 0, 0, maat, 0, 0, s, 0, c, 0, x, y, z, 1 };
    for (int i = 0; i < 16; i++) m[i] = u[i];
}
// gedraaid om de as omhoog (h), dan neus omhoog (op), dan rollen; net als Euler 'YZX' in de engine
static inline void m4_draai(float* m, float x, float y, float z, float h, float op, float rol, float maat) {
    const float ch = cosf(h), sh = sinf(h), cz = cosf(op), sz = sinf(op), cx = cosf(rol), sx = sinf(rol);
    const float u[16] = {
        ch * cz * maat, sz * maat, -sh * cz * maat, 0,
        (sh * sx - ch * cx * sz) * maat, cx * cz * maat, (sh * cx * sz + ch * sx) * maat, 0,
        (sh * cx + ch * sz * sx) * maat, -cz * sx * maat, (ch * cx - sh * sz * sx) * maat, 0,
        x, y, z, 1 };
    memcpy(m, u, sizeof(u));
}
typedef struct { float v[6][4]; } Kader;  // zes vlakken; binnen is positief
static inline void kader_van(Kader* k, const float* vp) {
    for (int i = 0; i < 6; i++) {
        const int as = i >> 1; const float t = i & 1 ? -1.0f : 1.0f;
        float l = 0;
        for (int j = 0; j < 4; j++) { k->v[i][j] = vp[j * 4 + 3] + t * vp[j * 4 + as]; if (j < 3) l += k->v[i][j] * k->v[i][j]; }
        l = 1.0f / sqrtf(l);
        for (int j = 0; j < 4; j++) k->v[i][j] *= l;
    }
}
static inline bool kader_bol(const Kader* k, float x, float y, float z, float r) {
    for (int i = 0; i < 6; i++) if (k->v[i][0] * x + k->v[i][1] * y + k->v[i][2] * z + k->v[i][3] < -r) return false;
    return true;
}
