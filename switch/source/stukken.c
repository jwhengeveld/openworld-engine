// Zie stukken.h.
#include "stukken.h"
#include <stdlib.h>
#include <string.h>

#define HOK 32.0f        // meter; per hok kijken we eerst of het in beeld is
#define PER 19           // een plaats (16) en een kleur (3)
#define KEER 4096

typedef struct { float x, y, z, r; uint32_t van, n; } Hok;
typedef struct {
    uint32_t stof, pM, pK, boom, tot[KLASSEN], n, hokken;
    float R, bol[4];
    Vorm v; float* s; Hok* hok; GLuint buf;
} Stuk;
static Stuk* s_st; static uint32_t s_n;
static float s_rij[KEER * PER];

static int64_t s_sleutel(const float* s) { return ((int64_t)floorf(s[12] / HOK) + 100000) * 1000000 + (int64_t)floorf(s[14] / HOK) + 100000; }
static int op_hok(const void* a, const void* b) { const int64_t p = s_sleutel(a), q = s_sleutel(b); return p < q ? -1 : p > q; }

bool stukken_lees(Pak* p, uint32_t stoffen) {
    s_n = pak_u32(p);
    if (p->fout || s_n > 4096 || !(s_st = calloc(s_n + 1, sizeof(Stuk)))) { s_n = 0; return false; }
    for (uint32_t i = 0; i < s_n; i++) {
        Stuk* q = &s_st[i];
        q->stof = pak_u32(p); q->pM = pak_u32(p); q->pK = pak_u32(p); q->boom = pak_u32(p);
        q->R = pak_f32(p); pak_f32s(p, q->bol, 4);
        for (int k = 0; k < KLASSEN; k++) q->tot[k] = pak_u32(p);
        if (q->stof >= stoffen || !vorm_lees(&q->v, p)) return false;
        uint32_t k, st;
        q->n = pak_u32(p);
        q->s = pak_rij(p, &k, &st);
        if (p->fout || k != q->n || st != PER * 4) return false;
        qsort(q->s, q->n, st, op_hok);
        q->hok = calloc(q->n + 1, sizeof(Hok));
        for (uint32_t a = 0; a < q->n;) {
            uint32_t b = a;
            float lo[3] = { 1e9f, 1e9f, 1e9f }, hi[3] = { -1e9f, -1e9f, -1e9f }, m = 0;
            for (; b < q->n && s_sleutel(q->s + b * PER) == s_sleutel(q->s + a * PER); b++) {
                const float* s = q->s + b * PER;
                for (int c = 0; c < 3; c++) { lo[c] = fminf(lo[c], s[12 + c]); hi[c] = fmaxf(hi[c], s[12 + c]); }
                m = fmaxf(m, sqrtf(fmaxf(s[0] * s[0] + s[1] * s[1] + s[2] * s[2], s[4] * s[4] + s[5] * s[5] + s[6] * s[6])));
            }
            const float dx = hi[0] - lo[0], dy = hi[1] - lo[1], dz = hi[2] - lo[2];
            const float bol = sqrtf(q->bol[0] * q->bol[0] + q->bol[1] * q->bol[1] + q->bol[2] * q->bol[2]) + q->bol[3];
            q->hok[q->hokken++] = (Hok){ (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, sqrtf(dx * dx + dy * dy + dz * dz) / 2 + bol * m, a, b - a };
            a = b;
        }
    }
    return true;
}
static void maak(Stuk* q) {
    vorm_kaart(&q->v);
    glGenBuffers(1, &q->buf);
    glBindVertexArray(q->v.vao);
    glBindBuffer(GL_ARRAY_BUFFER, q->buf);
    for (uint32_t c = 0; c < 4; c++) {
        glEnableVertexAttribArray(q->pM + c);
        glVertexAttribPointer(q->pM + c, 4, GL_FLOAT, GL_FALSE, PER * 4, (const void*)(uintptr_t)(c * 16));
        glVertexAttribDivisor(q->pM + c, 1);
    }
    if (q->pK < 16) {
        glEnableVertexAttribArray(q->pK);
        glVertexAttribPointer(q->pK, 3, GL_FLOAT, GL_FALSE, PER * 4, (const void*)(uintptr_t)64);
        glVertexAttribDivisor(q->pK, 1);
    }
}
void stukken_teken(const Kijk* k) {
    static const float NIET[16] = { 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 };
    for (uint32_t i = 0; i < s_n; i++) {
        Stuk* q = &s_st[i];
        uint32_t n = 0;
        float dicht = 1e12f;
        // tot waar de platte bomen het overnemen (uNear in de shaders), en iets verder omdat ze in elkaar overvloeien
        const float R = (q->boom == 1 ? 23.4f : q->boom == 2 ? (q->v.n > 3000 ? 15.0f : 32.0f) : q->R) / (q->boom ? 1 : sqrtf(g_grof));
        for (uint32_t h = 0; h < q->hokken; h++) {
            const Hok* o = &q->hok[h];
            const float dx = o->x - k->oog.x, dz = o->z - k->oog.z;
            if (dx * dx + dz * dz > (R + o->r) * (R + o->r) || !schilder_te_zien(o->x, o->y, o->z, o->r)) continue;
            for (uint32_t a = o->van; a < o->van + o->n && n < KEER; a++) {
                const float *s = q->s + a * PER, x = s[12] - k->oog.x, y = s[13] - k->oog.y, z = s[14] - k->oog.z, d = x * x + z * z;
                if (d > R * R) continue;
                memcpy(s_rij + n++ * PER, s, PER * 4);
                dicht = fminf(dicht, d + y * y);
            }
        }
        if (!n) continue;
        const float klein = fmaxf(0, sqrtf(dicht) - 3) * 0.011f * g_grof;
        int c = KLASSEN - 1;
        while (c > 0 && ldexpf(1, 6 - c) < klein) c--;
        if (!q->tot[c] || !schilder_stof(q->stof)) continue;
        if (!q->buf) maak(q);
        schilder_plaats(NIET, false);
        glBindVertexArray(q->v.vao);
        glBindBuffer(GL_ARRAY_BUFFER, q->buf);
        glBufferData(GL_ARRAY_BUFFER, n * PER * 4, s_rij, GL_STREAM_DRAW);
        vorm_teken(&q->v, q->tot[c], n);
        g_telling.keer++; g_telling.drie += (int)(q->tot[c] / 3 * n);
    }
}
void stukken_einde(void) {
    for (uint32_t i = 0; i < s_n; i++) { vorm_weg(&s_st[i].v); free(s_st[i].s); free(s_st[i].hok); if (s_st[i].buf) glDeleteBuffers(1, &s_st[i].buf); }
    free(s_st); s_st = NULL; s_n = 0;
}
