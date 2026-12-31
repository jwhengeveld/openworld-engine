// Zie rijtuig.h.
#include "rijtuig.h"
#include "stukken.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define PER 20           // plaats (16) en vier losse getallen
#define TEGELIJK 160
Spoor* g_spoor; int g_sporen;
KartBaan g_baan;

typedef struct { uint32_t stof, glas, plek[2]; Vorm v; GLuint buf; } Laag;
typedef struct { Laag l[3]; int lagen, n; bool aan; float rij[TEGELIJK * PER]; } Serie;
enum { VLAM, VOORWIEL, ACHTERWIEL, STUUR, MUNT, KIST, LOS };
static Serie *s_bak, *s_los; static int s_bakken, s_losse;
typedef struct { Ding* d; int n; } Groep;
static Groep s_romp[8]; static int s_rompen;
static struct { int nr; float M[16]; } s_kart[8]; static int s_karts;
static Groep s_cab; static float s_cabM[4][16]; static bool s_cabAan;
static Pak s_pak; static char s_map[512];

static bool laag(Laag* l, Pak* p) {
    l->stof = pak_u32(p); l->plek[0] = pak_u32(p); l->plek[1] = pak_u32(p);
    if (p->fout || !vorm_lees(&l->v, p)) return false;
    vorm_kaart(&l->v);
    glGenBuffers(1, &l->buf);
    glBindVertexArray(l->v.vao); glBindBuffer(GL_ARRAY_BUFFER, l->buf);
    for (GLuint c = 0; c < 5; c++) {
        const GLuint q = c < 4 ? l->plek[0] + c : l->plek[1];
        if (q > 15) continue;
        glEnableVertexAttribArray(q);
        glVertexAttribPointer(q, 4, GL_FLOAT, GL_FALSE, PER * 4, (const void*)(uintptr_t)(c * 16));
        glVertexAttribDivisor(q, 1);
    }
    glBindVertexArray(0);
    schilder_platen(l->stof);
    return true;
}
static void series_weg(Serie** s, int* n) {
    for (int i = 0; i < *n; i++) for (int k = 0; k < (*s)[i].lagen; k++) { vorm_weg(&(*s)[i].l[k].v); glDeleteBuffers(1, &(*s)[i].l[k].buf); }
    free(*s); *s = NULL; *n = 0;
}
static Ding* dingen(Pak* p, int* n) {
    const uint32_t wil = pak_u32(p);
    *n = 0;
    Ding* d = wil < 256 && !p->fout ? calloc(wil + 1, sizeof(Ding)) : NULL;
    while (d && *n < (int)wil && ding_lees(&d[*n], p)) { vorm_kaart(&d[*n].v); schilder_platen(d[*n].stof); ++*n; }
    return d;
}
static void dingen_weg(Ding** d, int* n) { for (int i = 0; i < *n; i++) ding_weg(&(*d)[i]); free(*d); *d = NULL; *n = 0; }

void rijtuig_begin(const char* map) {
    char pad[600];
    snprintf(s_map, sizeof(s_map), "%s", map);
    snprintf(pad, sizeof(pad), "%s/rij.bin", map);
    if (!pak_open(&s_pak, pad)) return;
    Pak* p = &s_pak;
    const uint32_t vorm = pak_u32(p), n = pak_u32(p);
    if (vorm != 1 || n > 64 || !(g_spoor = calloc(n + 1, sizeof(Spoor)))) { rijtuig_einde(); return; }
    for (; g_sporen < (int)n && !p->fout; g_sporen++) {
        Spoor* q = &g_spoor[g_sporen];
        uint32_t k, st;
        q->nr = pak_tekst(p); q->naar = pak_tekst(p); q->n = (int)pak_u32(p);
        q->p = pak_rij(p, &k, &st);
        if (!q->p || (int)k != q->n || st != 16 || k < 2) { p->fout = true; break; }
        q->L = q->p[k - 1][3];
        const uint32_t h = pak_u32(p);
        if (h > 200 || !(q->st = calloc(h + 1, sizeof(Station)))) { p->fout = true; break; }
        for (; q->sn < (int)h; q->sn++) { q->st[q->sn].naam = pak_tekst(p); pak_f32s(p, &q->st[q->sn].s, 7); }
    }
    Pak t;
    snprintf(pad, sizeof(pad), "%s/rij/tram.bin", map);
    if (!p->fout && g_sporen && (s_bak = calloc(3, sizeof(Serie))) && pak_open(&t, pad)) {
        for (; s_bakken < 3 && !t.fout; s_bakken++) {
            Serie* s = &s_bak[s_bakken];
            const uint32_t l = pak_u32(&t);
            if (l > 3) { t.fout = true; break; }
            for (; s->lagen < (int)l; s->lagen++) { s->l[s->lagen].glas = pak_u32(&t); if (!laag(&s->l[s->lagen], &t)) break; }
        }
        pak_dicht(&t);
    }
    snprintf(pad, sizeof(pad), "%s/rij/cabine.bin", map);
    if (s_bakken && pak_open(&t, pad)) { s_cab.d = dingen(&t, &s_cab.n); pak_dicht(&t); }
    if (p->fout || !s_bakken) rijtuig_einde();
}
void rijtuig_einde(void) {
    rijtuig_baan(-1);
    series_weg(&s_bak, &s_bakken);
    dingen_weg(&s_cab.d, &s_cab.n);
    for (int i = 0; i < g_sporen; i++) { free(g_spoor[i].p); free(g_spoor[i].st); }
    free(g_spoor); g_spoor = NULL; g_sporen = 0;
    if (s_pak.b) pak_dicht(&s_pak);
    memset(&s_pak, 0, sizeof(s_pak));
}
static void* punten(Pak* p, int* n, uint32_t maat) {
    uint32_t k, st;
    *n = (int)pak_u32(p);
    void* r = pak_rij(p, &k, &st);
    if (p->fout || (int)k != *n || (k && st != maat)) { *n = 0; if (k) p->fout = true; }
    return r;
}
bool rijtuig_baan(int nr) {
    KartBaan* b = &g_baan;
    dingen_weg(&b->d, &b->dn);
    free(b->r); free(b->munt); free(b->kist); free(b->plaat); free(b->schans);
    memset(b, 0, sizeof(*b));
    if (nr < 0) {
        for (int i = 0; i < s_rompen; i++) dingen_weg(&s_romp[i].d, &s_romp[i].n);
        s_rompen = 0;
        series_weg(&s_los, &s_losse);
        return true;
    }
    char pad[600];
    Pak p;
    if (!s_los) {
        snprintf(pad, sizeof(pad), "%s/rij/kart.bin", s_map);
        if (!pak_open(&p, pad)) return false;
        const uint32_t n = pak_u32(&p);
        for (; s_rompen < (int)n && s_rompen < 8 && !p.fout; s_rompen++) s_romp[s_rompen].d = dingen(&p, &s_romp[s_rompen].n);
        if (pak_u32(&p) != LOS || !(s_los = calloc(LOS, sizeof(Serie)))) p.fout = true;
        for (; !p.fout && s_losse < LOS; s_losse++) { if (!laag(&s_los[s_losse].l[0], &p)) break; s_los[s_losse].lagen = 1; }
        const bool goed = !p.fout && s_losse == LOS && s_rompen == 8;
        pak_dicht(&p);
        if (!goed) { rijtuig_baan(-1); return false; }
        s_los[VLAM].l[0].glas = 1;
    }
    snprintf(pad, sizeof(pad), "%s/rij/baan%d.bin", s_map, nr);
    if (!pak_open(&p, pad)) return false;
    uint32_t k, st;
    pak_tekst(&p); b->L = pak_f32(&p); b->n = (int)pak_u32(&p);
    if (pak_u32(&p) != RIJ_KOL) p.fout = true;
    b->r = pak_rij(&p, &k, &st);
    if ((int)k != b->n || st != RIJ_KOL * 4 || k < 60) p.fout = true;
    b->munt = punten(&p, &b->munten, 12); b->kist = punten(&p, &b->kisten, 12); b->plaat = punten(&p, &b->platen, 16); b->schans = punten(&p, &b->schansen, 16);
    if (!p.fout) b->d = dingen(&p, &b->dn);
    const bool goed = !p.fout;
    pak_dicht(&p);
    if (!goed) rijtuig_baan(-1);
    return goed;
}
void spoor_plek(const Spoor* p, float s, float uit[3]) {
    int a = 0, b = p->n - 1;
    s = s < 0 ? 0 : s > p->L ? p->L : s;
    while (b - a > 1) { const int m = (a + b) / 2; if (p->p[m][3] <= s) a = m; else b = m; }
    const float t = (s - p->p[a][3]) / fmaxf(0.01f, p->p[b][3] - p->p[a][3]);
    for (int i = 0; i < 3; i++) uit[i] = p->p[a][i] + (p->p[b][i] - p->p[a][i]) * t;
}

// ---- tekenen
void rijtuig_leeg(void) {
    for (int i = 0; i < s_bakken; i++) s_bak[i].n = 0;
    for (int i = 0; i < s_losse; i++) s_los[i].n = 0;
    s_karts = 0; s_cabAan = false;
    for (int i = 0; i < g_baan.dn; i++) schilder_ding(&g_baan.d[i]);
}
static float* plek(Serie* s) { return s->n < TEGELIJK ? s->rij + PER * s->n++ : NULL; }
void rijtuig_bak(int soort, float x, float y, float z, float h, float op, const float vier[4]) {
    if (soort >= s_bakken || !schilder_te_zien(x, y + 1.8f, z, 4)) return;
    float* r = plek(&s_bak[soort]);
    if (!r) return;
    m4_draai(r, x, y, z, h, op, 0, 1);
    memcpy(r + 16, vier, 16);
}
static void deel(int nr, const float* K, float x, float y, float z, float h, float op, float rol, float lang, float dik) {
    float* r = plek(&s_los[nr]), M[16];
    if (!r) return;
    m4_draai(M, x, y, z, h, op, rol, 1);
    for (int i = 0; i < 3; i++) { M[i] *= lang; M[4 + i] *= dik; M[8 + i] *= dik; }
    m4_keer(r, K, M);
    memset(r + 16, 0, 16);
}
void rijtuig_cabine(float x, float y, float z, float h, float op, float hendel) {
    float B[16], G[16], N[16];
    m4_draai(B, x, y, z, h, op, 0, 1);
    m4_zet(G, 3.2f, 0, 0, -1.5707963f, 1);       // de tafel is getekend met de neus op nul en kijkt naar -z
    m4_keer(N, B, G);
    for (int i = 0; i < s_cab.n && i < 4; i++) {
        float D[16], H[16];
        memcpy(D, s_cab.d[i].M, 64);
        if (i == 1) { const float c = cosf(-hendel * 0.35f), s = sinf(-hendel * 0.35f); const float R[16] = { 1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1 }; m4_keer(H, D, R); memcpy(D, H, 64); }
        m4_keer(s_cabM[i], N, D);
    }
    s_cabAan = s_cab.n > 0;
}
void rijtuig_kart(int nr, const KartStand* k) {
    if (nr >= s_rompen || s_karts == 8 || !s_los || !schilder_te_zien(k->x, k->y + 0.6f, k->z, 1.6f)) return;
    float* K = s_kart[s_karts].M;
    s_kart[s_karts++].nr = nr;
    m4_draai(K, k->x, k->y, k->z, k->h, k->op, k->rol, k->maat);
    for (float z = -1; z < 2; z += 2) {
        deel(VOORWIEL, K, 0.62f, 0.155f, z * 0.545f, -k->stuur * 0.38f, -fmodf(k->weg / 0.155f, 6.2831853f), 0, 1, 1);
        deel(ACHTERWIEL, K, -0.62f, 0.19f, z * 0.6f, 0, -fmodf(k->weg / 0.19f, 6.2831853f), 0, 1, 1);
        if (k->vlam > 0.04f) deel(VLAM, K, -1.13f, 0.455f, z * 0.2f, 0, 0, 0, k->vlam * (0.8f + 0.2f * sinf(k->weg * 9 + z)), k->vlam);
    }
    deel(STUUR, K, 0.185f, 0.615f, 0, 0, 0.62f, k->stuur * 1.1f, 1, 1);
}
void rijtuig_munt(bool kist, float x, float y, float z, float h, float maat) {
    if (!s_los || !schilder_te_zien(x, y, z, 1)) return;
    float* r = plek(&s_los[kist ? KIST : MUNT]);
    if (r) { m4_draai(r, x, y, z, h, 0, 0, maat); memset(r + 16, 0, 16); }
}
static void serie(Serie* s, bool glas) {
    static const float EEN[16] = { 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 };
    for (int k = 0; s->n && k < s->lagen; k++) {
        Laag* l = &s->l[k];
        if ((l->glas == 1) != glas || !schilder_stof(l->stof)) continue;
        schilder_plaats(EEN, false);
        glBindVertexArray(l->v.vao);
        glBindBuffer(GL_ARRAY_BUFFER, l->buf);
        glBufferData(GL_ARRAY_BUFFER, s->n * PER * 4, s->rij, GL_STREAM_DRAW);
        vorm_teken(&l->v, l->v.n, (uint32_t)s->n);
        g_telling.keer++; g_telling.drie += (int)l->v.n / 3 * s->n;
    }
}
static void los_ding(const Ding* d, const float* M) {
    if (!schilder_stof(d->stof)) return;
    schilder_plaats(M, false);
    glBindVertexArray(d->v.vao);
    vorm_teken(&d->v, d->v.n, 0);
    g_telling.keer++; g_telling.drie += (int)d->v.n / 3;
}
void rijtuig_teken(int keer) {
    if (keer != 0 && keer != 3) return;
    for (int i = 0; i < s_bakken; i++) serie(&s_bak[i], keer == 3);
    for (int i = 0; i < s_losse; i++) serie(&s_los[i], keer == 3);
    if (keer) return;
    for (int i = 0; s_cabAan && i < s_cab.n && i < 4; i++) los_ding(&s_cab.d[i], s_cabM[i]);
    for (int i = 0; i < s_karts; i++) for (int q = 0; q < s_romp[s_kart[i].nr].n; q++) {
        const Ding* d = &s_romp[s_kart[i].nr].d[q];
        float M[16];
        m4_keer(M, s_kart[i].M, d->M);
        los_ding(d, M);
    }
}
