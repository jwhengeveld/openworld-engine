// Zie leven.h.
#include "leven.h"
#include "stukken.h"
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define PER 24        // plaats (16) en nog acht getallen
#define TEGELIJK 64   // exemplaren per model en maat
#define VLEKKEN 160

WagenSoort g_wagen[WAGENS]; int g_wagens;
FiguurSoort g_figuur[FIGUREN]; int g_figuren;

typedef struct { uint32_t stof, glas, plek[4]; Vorm v; GLuint buf; } Laag;
enum { NIETS, GEVRAAGD, GELEZEN, KLAAR, STUK };
typedef struct {
    atomic_int stand;
    Laag l[3][2]; uint32_t lagen[3];
    float* rij[3]; int n[3];
bool aan; } Model;
static Model s_w[WAGENS], s_m[FIGUREN];
static int s_van[FIGUREN][HOUDINGEN], s_stuur[FIGUREN][WAGENS], s_aantal[HOUDINGEN];
static float s_pas[FIGUREN][HOUDINGEN];
static Ding s_lucht, s_wolk, s_vlek; static uint32_t s_vC, s_vD; static GLuint s_vbuf;
static float s_vl[VLEKKEN * 8]; static int s_vn;
static char s_map[512];
static Plek s_oog;

int wagen_nr(const char* naam) { for (int i = 0; i < g_wagens; i++) if (!strcmp(g_wagen[i].naam, naam)) return i; return -1; }
float leven_pas(int nr, Houding h) { return nr >= 0 && nr < g_figuren && s_pas[nr][h] > 0.1f ? s_pas[nr][h] : 1.4f; }

bool leven_begin(const char* map) {
    char pad[600];
    Pak p;
    snprintf(s_map, sizeof(s_map), "%s", map);
    snprintf(pad, sizeof(pad), "%s/leven.bin", map);
    memset(s_w, 0, sizeof(s_w)); memset(s_m, 0, sizeof(s_m));
    g_wagens = g_figuren = 0;
    if (!pak_open(&p, pad)) return false;
    for (uint32_t k = pak_u32(&p); k-- && !p.fout;) {
        const uint32_t soort = pak_u32(&p), c = pak_u32(&p), d = pak_u32(&p);
        Ding q;
        if (!ding_lees(&q, &p)) break;
        vorm_kaart(&q.v);
        if (soort == 0) s_lucht = q; else if (soort == 1) s_wolk = q; else { s_vlek = q; s_vC = c; s_vD = d; }
    }
    const uint32_t nw = pak_u32(&p);
    if (nw > WAGENS) p.fout = true;
    for (uint32_t i = 0; i < nw && !p.fout; i++) {
        WagenSoort* w = &g_wagen[i];
        snprintf(w->naam, sizeof(w->naam), "%s", pak_tekst(&p)); snprintf(w->soort, sizeof(w->soort), "%s", pak_tekst(&p));
        w->sport = pak_u32(&p); w->groot = pak_u32(&p);
        float f[11]; pak_f32s(&p, f, 11);
        w->deel = f[0]; w->L = f[1]; w->B = f[2]; w->H = f[3]; w->wiel = f[4]; w->voor = f[5]; w->achter = f[6]; w->half = f[7];
        memcpy(w->oog, f + 8, 12);
        g_wagens++;
    }
    const uint32_t nh = pak_u32(&p), nf = pak_u32(&p);
    if (nh != HOUDINGEN || nf > FIGUREN) p.fout = true;
    static const int STAPPEN[HOUDINGEN] = { 24, 16, 16, 16, 16 };
    memcpy(s_aantal, STAPPEN, sizeof(s_aantal));
    for (uint32_t i = 0; i < nf && !p.fout; i++) {
        FiguurSoort* f = &g_figuur[i];
        snprintf(f->naam, sizeof(f->naam), "%s", pak_tekst(&p)); snprintf(f->rol, sizeof(f->rol), "%s", pak_tekst(&p));
        f->vrouw = pak_u32(&p); f->kind = pak_u32(&p); f->jas = pak_u32(&p); f->broek = pak_u32(&p); f->kans = pak_f32(&p);
        for (int h = 0; h < HOUDINGEN; h++) { s_van[i][h] = (int)pak_u32(&p); s_pas[i][h] = pak_f32(&p); }
        for (uint32_t w = 0; w < nw; w++) s_stuur[i][w] = pak_i32(&p);
        g_figuren++;
    }
    const bool goed = !p.fout;
    pak_dicht(&p);
    if (!goed) g_wagens = g_figuren = 0;
    return goed;
}
static void lees(Model* m, const char* map, int nr) {
    char pad[600];
    Pak p;
    const bool mens = map[0] == 'm';
    snprintf(pad, sizeof(pad), "%s/%s/%d.bin", s_map, map, nr);
    if (!pak_open(&p, pad)) { atomic_store(&m->stand, STUK); return; }
    for (int k = 0; k < 3 && !p.fout; k++) {
        m->lagen[k] = mens ? 1 : pak_u32(&p);
        if (m->lagen[k] > 2) { m->lagen[k] = 0; p.fout = true; }
        for (uint32_t i = 0; i < m->lagen[k] && !p.fout; i++) {
            Laag* l = &m->l[k][i];
            l->glas = mens ? 0 : pak_u32(&p);
            l->stof = pak_u32(&p);
            for (int q = 0; q < (mens ? 3 : 4); q++) l->plek[q] = pak_u32(&p);
            vorm_lees(&l->v, &p);
        }
    }
    const bool goed = !p.fout;
    pak_dicht(&p);
    atomic_store(&m->stand, goed ? GELEZEN : STUK);
}
bool leven_haal(void) {
    for (int i = 0; i < g_wagens; i++) if (atomic_load(&s_w[i].stand) == GEVRAAGD) { lees(&s_w[i], "wagen", i); return true; }
    for (int i = 0; i < g_figuren; i++) if (atomic_load(&s_m[i].stand) == GEVRAAGD) { lees(&s_m[i], "mens", i); return true; }
    return false;
}
static void naar_kaart(Model* m, bool mens) {
    // achter de plaats: bij een wagen kleur (3), afgelegde weg (1) en de rest (4); bij een mens twee keer vier
    static const struct { int n, van; } W[4] = { { 4, 0 }, { 3, 16 }, { 1, 19 }, { 4, 20 } }, M[4] = { { 4, 0 }, { 4, 16 }, { 4, 20 }, { 0, 0 } };
    for (int k = 0; k < 3; k++) {
        if (!(m->rij[k] = malloc(TEGELIJK * PER * 4))) { atomic_store(&m->stand, STUK); return; }
        for (uint32_t i = 0; i < m->lagen[k]; i++) {
            Laag* l = &m->l[k][i];
            vorm_kaart(&l->v);
            glGenBuffers(1, &l->buf);
            glBindVertexArray(l->v.vao); glBindBuffer(GL_ARRAY_BUFFER, l->buf);
            for (GLuint c = 0; c < 4; c++) {
                glEnableVertexAttribArray(l->plek[0] + c);
                glVertexAttribPointer(l->plek[0] + c, 4, GL_FLOAT, GL_FALSE, PER * 4, (const void*)(uintptr_t)(c * 16));
                glVertexAttribDivisor(l->plek[0] + c, 1);
            }
            for (int q = 1; q < 4; q++) {
                const int n = mens ? M[q].n : W[q].n, van = mens ? M[q].van : W[q].van;
                if (!n || l->plek[q] > 15) continue;
                glEnableVertexAttribArray(l->plek[q]);
                glVertexAttribPointer(l->plek[q], n, GL_FLOAT, GL_FALSE, PER * 4, (const void*)(uintptr_t)(van * 4));
                glVertexAttribDivisor(l->plek[q], 1);
            }
        }
    }
    glBindVertexArray(0);
    atomic_store(&m->stand, KLAAR);
}
bool leven_kaart(void) {
    for (int i = 0; i < g_wagens; i++) if (atomic_load(&s_w[i].stand) == GELEZEN) { naar_kaart(&s_w[i], false); return true; }
    for (int i = 0; i < g_figuren; i++) if (atomic_load(&s_m[i].stand) == GELEZEN) { naar_kaart(&s_m[i], true); return true; }
    return false;
}
void leven_leeg(const Kijk* k) {
    s_vn = 0; s_oog = k->oog;
    for (int k = 0; k < 3; k++) { for (int i = 0; i < g_wagens; i++) s_w[i].n[k] = 0; for (int i = 0; i < g_figuren; i++) s_m[i].n[k] = 0; }
}
static float* plek(Model* m, int k) {
    int n = NIETS;
    if (atomic_load(&m->stand) != KLAAR) { atomic_compare_exchange_strong(&m->stand, &n, GEVRAAGD); return NULL; }
    return m->n[k] < TEGELIJK ? m->rij[k] + PER * m->n[k]++ : NULL;
}
// gedraaid om de as omhoog (h), dan neus omhoog (op), dan rollen; net als Euler 'YZX' in de engine
static void zet(float* m, float x, float y, float z, float h, float op, float rol, float maat) {
    const float ch = cosf(h), sh = sinf(h), cz = cosf(op), sz = sinf(op), cx = cosf(rol), sx = sinf(rol);
    const float u[16] = {
        ch * cz * maat, sz * maat, -sh * cz * maat, 0,
        (sh * sx - ch * cx * sz) * maat, cx * cz * maat, (sh * cx * sz + ch * sx) * maat, 0,
        (sh * cx + ch * sz * sx) * maat, -cz * sx * maat, (ch * cx - sh * sz * sx) * maat, 0,
        x, y, z, 1 };
    memcpy(m, u, sizeof(u));
}
static float afstand(float x, float y, float z) { const float a = x - s_oog.x, b = y - s_oog.y, c = z - s_oog.z; return sqrtf(a * a + b * b + c * c); }
void leven_wagen(int nr, const WagenStand* w, bool dichtbij) {
    if (nr < 0 || nr >= g_wagens || !schilder_te_zien(w->x, w->y + 1, w->z, g_wagen[nr].L)) return;
    const float d = afstand(w->x, w->y, w->z) * sqrtf(g_grof) * 4.3f / fmaxf(4.3f, g_wagen[nr].L);
    float* r = plek(&s_w[nr], dichtbij ? 0 : d < 38 ? 1 : 2);
    if (!r) return;
    zet(r, w->x, w->y, w->z, w->h, w->op, w->rol, 1);
    memcpy(r + 16, w->kleur, 12);
    r[19] = w->weg; r[20] = w->id; r[21] = w->stuur; r[22] = w->licht; r[23] = w->dienst ? 9 : -1;
}
static float pak_kleur(const float* c) {
    float u = 0;
    for (int i = 0; i < 3; i++) u = u * 256 + roundf(sqrtf(fminf(1, c[i])) * 255);
    return u;
}
static void mens(int nr, int rij, const MensStand* m) {
    if (rij < 0) return;
    const float d = afstand(m->x, m->y, m->z) * sqrtf(g_grof);
    float* r = plek(&s_m[nr], d < 5 ? 0 : d < 20 ? 1 : 2);
    if (!r) return;
    zet(r, m->x, m->y, m->z, m->h, m->op, m->rol, m->maat);
    r[16] = (float)rij; r[17] = m->oog; r[18] = 0; r[19] = 0;
    r[20] = m->jas ? pak_kleur(m->jas) : 0; r[21] = m->jas ? 0.93f : 0;
    r[22] = m->broek ? pak_kleur(m->broek) : 0; r[23] = m->broek ? 0.92f : 0;
}
void leven_mens(int nr, Houding h, float fase, const MensStand* m) {
    if (nr < 0 || nr >= g_figuren || !schilder_te_zien(m->x, m->y + 1, m->z, 1.2f)) return;
    fase -= floorf(fase);
    mens(nr, s_van[nr][h] + (int)(fase * (float)s_aantal[h]) % s_aantal[h], m);
}
void leven_bestuurder(int nr, int wagen, const MensStand* m) { if (nr >= 0 && nr < g_figuren && wagen >= 0 && wagen < g_wagens) mens(nr, s_stuur[nr][wagen], m); }
void leven_schaduw(float x, float y, float z, float h, float helling, float L, float B, float sterk) {
    if (s_vn == VLEKKEN || !schilder_te_zien(x, y, z, L + 1)) return;
    const float v[8] = { x, y, z, h, helling, L, B, sterk };
    memcpy(s_vl + 8 * s_vn++, v, sizeof(v));
}
// Iemand van wie de kleren nog geladen worden blijft weg, anders loopt er een losse tas over straat.
static bool aangekleed(Model* m) {
    if (atomic_load(&m->stand) != KLAAR) return false;
    if (m->aan) return true;
    bool alle = true;
    for (int k = 0; k < 3; k++) for (uint32_t i = 0; i < m->lagen[k]; i++) alle &= schilder_platen(m->l[k][i].stof);
    return m->aan = alle;
}
static void lagen(Model* m, bool glas) {
    if (atomic_load(&m->stand) != KLAAR) return;
    static const float EEN[16] = { 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 };
    for (int k = 0; k < 3; k++) for (uint32_t i = 0; m->n[k] && i < m->lagen[k]; i++) {
        Laag* l = &m->l[k][i];
        if ((l->glas != 0) != glas || !schilder_stof(l->stof)) continue;
        schilder_plaats(EEN, false);
        glBindVertexArray(l->v.vao);
        glBindBuffer(GL_ARRAY_BUFFER, l->buf);
        glBufferData(GL_ARRAY_BUFFER, m->n[k] * PER * 4, m->rij[k], GL_STREAM_DRAW);
        vorm_teken(&l->v, l->v.n, (uint32_t)m->n[k]);
        g_telling.keer++; g_telling.drie += (int)l->v.n / 3 * m->n[k];
    }
}
static void ding(Ding* d, uint32_t stuks) {
    if (!d->v.vao || !schilder_stof(d->stof)) return;
    schilder_plaats(d->M, d->spiegel);
    glBindVertexArray(d->v.vao);
    vorm_teken(&d->v, d->v.n, stuks);
    g_telling.keer++;
}
void leven_teken(int keer, const Kijk* k) {
    if (keer == 0) { for (int i = 0; i < g_wagens; i++) lagen(&s_w[i], false); for (int i = 0; i < g_figuren; i++) if (aangekleed(&s_m[i])) lagen(&s_m[i], false); }
    else if (keer == 1) { s_lucht.M[12] = k->oog.x; s_lucht.M[13] = k->oog.y; s_lucht.M[14] = k->oog.z; ding(&s_lucht, 0); }
    else if (keer == 2 && s_vn && s_vlek.v.vao) {
        if (!s_vbuf) {
            glGenBuffers(1, &s_vbuf);
            glBindVertexArray(s_vlek.v.vao); glBindBuffer(GL_ARRAY_BUFFER, s_vbuf);
            for (int i = 0; i < 2; i++) {
                const GLuint p = i ? s_vD : s_vC;
                glEnableVertexAttribArray(p);
                glVertexAttribPointer(p, 4, GL_FLOAT, GL_FALSE, 32, (const void*)(uintptr_t)(i * 16));
                glVertexAttribDivisor(p, 1);
            }
        }
        glBindBuffer(GL_ARRAY_BUFFER, s_vbuf);
        glBufferData(GL_ARRAY_BUFFER, s_vn * 32, s_vl, GL_STREAM_DRAW);
        ding(&s_vlek, (uint32_t)s_vn);
    } else if (keer == 3) { for (int i = 0; i < g_wagens; i++) lagen(&s_w[i], true); ding(&s_wolk, s_wolk.v.stuks); }
}
static void weg(Model* m) {
    for (int k = 0; k < 3; k++) { for (int i = 0; i < 2; i++) { vorm_weg(&m->l[k][i].v); if (m->l[k][i].buf) glDeleteBuffers(1, &m->l[k][i].buf); } free(m->rij[k]); }
    memset(m, 0, sizeof(*m));
}
void leven_einde(void) {
    for (int i = 0; i < WAGENS; i++) weg(&s_w[i]);
    for (int i = 0; i < FIGUREN; i++) weg(&s_m[i]);
    ding_weg(&s_lucht); ding_weg(&s_wolk); ding_weg(&s_vlek);
    if (s_vbuf) glDeleteBuffers(1, &s_vbuf);
    s_vbuf = 0; g_wagens = g_figuren = 0;
}
