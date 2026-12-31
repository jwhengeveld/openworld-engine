// Zie treinstel.h.
#include "treinstel.h"
#include "leven.h"
#include "serie.h"
#include "speler.h"
#include "treinen.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define VER 110.0f       // vanaf hier de lichte uitvoering
TreinSpoor* g_tspoor; int g_tsporen;
TreinMaat g_tmaat[4];
Dienst* g_dienst; int g_diensten;
TreinRit* g_trit; int g_tritten;
Overweg* g_over; int g_overwegen;
static Serie *s_bak, *s_stel; static int s_types, s_bakken, s_stellen;   // per type kop, midden, en die twee licht; daarna de draaistellen
static Ding* s_cab; static int s_cn; static float s_cabM[8][16]; static float s_cabS[2][3]; static bool s_cabAan;
static Pak s_pak;

static void* erbij(uint32_t n, uint32_t max, size_t maat) { if (n > max) s_pak.fout = true; return s_pak.fout ? NULL : calloc(n + 1, maat); }
static void sporen(Pak* p) {
    const uint32_t n = pak_u32(p);
    if (!(g_tspoor = erbij(n, 200, sizeof(TreinSpoor)))) return;
    for (; g_tsporen < (int)n && !p->fout; g_tsporen++) {
        TreinSpoor* t = &g_tspoor[g_tsporen]; Spoor* q = &t->s;
        uint32_t k, st;
        q->nr = q->naar = ""; q->n = (int)pak_u32(p); q->p = pak_rij(p, &k, &st);
        if (!q->p || (int)k != q->n || st != 16 || k < 2) { p->fout = true; return; }
        q->L = q->p[k - 1][3];
        const uint32_t h = pak_u32(p);
        if (!(q->st = erbij(h, 60, sizeof(Station)))) return;
        for (; q->sn < (int)h; q->sn++) { q->st[q->sn].naam = pak_tekst(p); pak_f32s(p, &q->st[q->sn].s, 7); }
        const uint32_t d = pak_u32(p);
        if (!(t->dicht = erbij(d, 60, 8))) return;
        t->dn = (int)d; pak_f32s(p, &t->dicht[0][0], d * 2);
    }
}
static void diensten(Pak* p) {
    uint32_t n = pak_u32(p);
    if (!(g_dienst = erbij(n, 40, sizeof(Dienst)))) return;
    for (; g_diensten < (int)n && !p->fout; g_diensten++) {
        Dienst* d = &g_dienst[g_diensten];
        d->type = (int)pak_u32(p); d->n = (int)pak_u32(p); d->regel = pak_f32(p); d->ronde = pak_f32(p); d->fase = pak_f32(p);
        const uint32_t m = pak_u32(p);
        if (m < 1 || m > 2 || d->type >= s_types || d->ronde < 1) { p->fout = true; return; }
        for (; d->delen < (int)m; d->delen++) {
            Deel* e = &d->d[d->delen];
            e->spoor = (int)pak_u32(p); e->n = (int)pak_u32(p);
            if (e->spoor >= g_tsporen || e->n < 1 || !(e->v = erbij((uint32_t)e->n, 60, sizeof(Stuk)))) { p->fout = true; return; }
            pak_f32s(p, &e->v[0].van, (uint32_t)e->n * 5);
        }
    }
    n = pak_u32(p);
    if (!(g_trit = erbij(n, 40, sizeof(TreinRit)))) return;
    for (; g_tritten < (int)n && !p->fout; g_tritten++) {
        TreinRit* r = &g_trit[g_tritten];
        r->naam = pak_tekst(p); r->spoor = (int)pak_u32(p); r->type = (int)pak_u32(p); r->n = (int)pak_u32(p); r->regel = pak_f32(p); r->stops = (int)pak_u32(p);
        if (r->spoor >= g_tsporen || r->type >= s_types || r->stops < 1 || r->stops > 4) { p->fout = true; return; }
        for (int i = 0; i < r->stops; i++) if ((r->stop[i] = (int)pak_u32(p)) >= g_tspoor[r->spoor].s.sn) p->fout = true;
    }
}
static void overwegen(Pak* p) {
    const uint32_t n = pak_u32(p);
    if (!(g_over = erbij(n, 200, sizeof(Overweg)))) return;
    for (; g_overwegen < (int)n && !p->fout; g_overwegen++) {
        Overweg* o = &g_over[g_overwegen];
        pak_f32s(p, &o->x, 6);
        const uint32_t m = pak_u32(p);
        for (uint32_t i = 0; i < m && !p->fout; i++) {
            const int k = (int)pak_u32(p); const float s = pak_f32(p);
            if (k < g_tsporen && o->punten < 16) { o->p[o->punten].spoor = k; o->p[o->punten++].s = s; }
        }
        const uint32_t b = pak_u32(p);
        if (!(o->boom = erbij(b, 8, 16))) return;
        o->bn = (int)b; pak_f32s(p, &o->boom[0][0], b * 4);
        o->b = rij_lees(p, &o->bomen); o->lamp = rij_lees(p, &o->lampen);
        if (o->bomen != o->bn) p->fout = true;
    }
}
void treinstel_begin(const char* map) {
    char pad[600];
    snprintf(pad, sizeof(pad), "%s/rij/trein.bin", map);
    if (!pak_open(&s_pak, pad)) return;
    Pak* p = &s_pak;
    if (pak_u32(p) != 1) p->fout = true;
    if (!p->fout) sporen(p);
    const uint32_t t = p->fout ? 0 : pak_u32(p);
    if (t > 4 || !(s_bak = calloc(t * 4 + 1, sizeof(Serie))) || !(s_stel = calloc(2, sizeof(Serie)))) p->fout = true;
    for (; s_types < (int)t && !p->fout; s_types++) {
        pak_f32s(p, &g_tmaat[s_types].kop, 8);
        for (int i = 0; i < 4 && !p->fout; i++, s_bakken++) { if (laag_lees(&s_bak[s_bakken].l[0], p)) s_bak[s_bakken].lagen = 1; else p->fout = true; }
    }
    for (; s_stellen < 2 && !p->fout; s_stellen++) { if (laag_lees(&s_stel[s_stellen].l[0], p)) s_stel[s_stellen].lagen = 1; else p->fout = true; }
    if (!p->fout) diensten(p);
    if (!p->fout) overwegen(p);
    if (!p->fout) s_cab = rij_lees(p, &s_cn);
    if (p->fout) treinstel_einde();
}
void treinstel_einde(void) {
    serie_weg(&s_bak, &s_bakken); serie_weg(&s_stel, &s_stellen); rij_weg(&s_cab, &s_cn);
    for (int i = 0; g_tspoor && i <= g_tsporen; i++) { free(g_tspoor[i].s.p); free(g_tspoor[i].s.st); free(g_tspoor[i].dicht); if (i == g_tsporen) break; }
    for (int i = 0; g_dienst && i <= g_diensten; i++) { free(g_dienst[i].d[0].v); free(g_dienst[i].d[1].v); }
    for (int i = 0; g_over && i <= g_overwegen; i++) { free(g_over[i].boom); rij_weg(&g_over[i].b, &g_over[i].bomen); rij_weg(&g_over[i].lamp, &g_over[i].lampen); }
    free(g_tspoor); free(g_dienst); free(g_trit); free(g_over);
    g_tspoor = NULL; g_dienst = NULL; g_trit = NULL; g_over = NULL;
    g_tsporen = g_diensten = g_tritten = g_overwegen = s_types = 0;
    if (s_pak.b) pak_dicht(&s_pak);
    memset(&s_pak, 0, sizeof(s_pak));
}

// ---- tekenen
void treinstel_leeg(void) {
    for (int i = 0; i < s_bakken; i++) s_bak[i].n = 0;
    for (int i = 0; i < s_stellen; i++) s_stel[i].n = 0;
    s_cabAan = false;
}
static bool zichtbaar(const TreinSpoor* t, float s) {
    if (s < 12 || s > t->s.L - 12) return false;
    for (int i = 0; i < t->dn; i++) if (s > t->dicht[i][0] - 4 && s < t->dicht[i][1] + 4) return false;
    return true;
}
static void leg(Serie* s, const BakStand* b, float a, float c, float d, float e) {
    if (!schilder_te_zien(b->x, b->y + 2, b->z, b->L / 2 + 2)) return;
    float* r = serie_plek(s);
    if (!r) return;
    m4_draai(r, b->x, b->y, b->z, b->h, b->op, 0, 1);
    r[16] = a; r[17] = c; r[18] = d; r[19] = e;
}
static BakStand tussen(const TreinSpoor* t, float s1, float s2, float deel) {   // s1 voor, s2 achter
    float a[3], b[3];
    spoor_plek(&t->s, s1, a); spoor_plek(&t->s, s2, b);
    return (BakStand){ a[0] + (b[0] - a[0]) * deel, a[1] + (b[1] - a[1]) * deel + 0.06f, a[2] + (b[2] - a[2]) * deel, atan2f(b[2] - a[2], a[0] - b[0]), atan2f(a[1] - b[1], fabsf(s1 - s2)), 0, true };
}
static void draaistel(const TreinSpoor* t, float s) {
    if (!zichtbaar(t, s)) return;
    BakStand b = tussen(t, s + 1.3f, s - 1.3f, 0.5f);
    b.L = 3;
    leg(&s_stel[hypotf(b.x - g_ik.x, b.z - g_ik.z) > VER * 0.55f], &b, 0, 0, 1, 0);
}
BakStand treinstel_zet(int type, int n, int spoor, float s, float open, float regel, bool cabine) {
    const TreinMaat* m = &g_tmaat[type]; const TreinSpoor* t = &g_tspoor[spoor];
    BakStand uit = { 0 };
    float o = 0;
    for (int i = 0; i < n; i++) {
        const bool eind = i == n - 1 && i > 0, kop = !i || eind;
        const float L = kop ? m->kop : m->mid, d = eind ? -1.0f : 1.0f, c = o + L / 2;   // de achterste bak staat andersom
        float a = kop ? m->draai[0] : m->draai[2], b = kop ? m->draai[1] : -m->draai[2];
        if (a == 0) a = L / 2;
        if (b == 0) b = -L / 2;
        if (kop) draaistel(t, s - c + d * a);
        if (m->deelt < 0.5f) { if (!kop) draaistel(t, s - c + a); draaistel(t, s - c + d * b); }
        else if (!eind) draaistel(t, s - o - L);
        o += L;
        BakStand q = tussen(t, s - c + d * a, s - c + d * b, a / (a - b));
        q.L = L; q.er = zichtbaar(t, s - c);
        if (!i) uit = q;
        if (!q.er) continue;
        leven_schaduw(q.x, q.y - 0.02f, q.z, q.h, tanf(q.op), L / 2, 1.45f, 0.75f);
        if (!i && cabine) continue;
        const float r = open * d;
        leg(&s_bak[type * 4 + (kop ? 0 : 1) + (hypotf(q.x - g_ik.x, q.z - g_ik.z) > VER ? 2 : 0)], &q, fmaxf(0, r), fmaxf(0, -r), d, regel);
    }
    return uit;
}
BakStand treinstel_kop(int type, int spoor, float s) {
    const TreinMaat* m = &g_tmaat[type];
    const float L = m->kop, a = m->draai[0], b = m->draai[1] == 0 ? -L / 2 : m->draai[1];
    BakStand q = tussen(&g_tspoor[spoor], s - L / 2 + a, s - L / 2 + b, a / (a - b));
    q.L = L;
    return q;
}
void treinstel_cabine(int type, const BakStand* b, float hendel) {
    float B[16], S[16], N[16];
    m4_draai(B, b->x, b->y, b->z, b->h, b->op, 0, 1);
    m4_zet(S, b->L / 2 - 10.5f - g_tmaat[type].diep, g_tmaat[type].hoog, 0, 0, 1);
    m4_keer(N, B, S);
    for (int i = 0; i < s_cn && i < 8; i++) {
        float D[16];
        memcpy(D, s_cab[i].M, 64);
        if (i == 1) { float H[16]; const float a = 0.05f - hendel * 0.62f, c = cosf(a), q = sinf(a); const float R[16] = { c, q, 0, 0, -q, c, 0, 0, 0, 0, 1, 0, D[12], D[13], D[14], 1 }; memcpy(H, R, 64); memcpy(D, H, 64); }
        m4_keer(s_cabM[i], N, D);
    }
    for (int i = 0; i < 3; i++) { s_cabS[0][i] = N[i] * 9.177f + N[4 + i] * 2.304f + N[8 + i] * -0.1f + N[12 + i]; s_cabS[1][i] = N[8 + i] * 0.375f; }
    s_cabAan = s_cn > 0;
}
bool treinstel_scherm(int welk, float uit[3]) { for (int i = 0; i < 3; i++) uit[i] = s_cabS[0][i] + s_cabS[1][i] * (float)welk; return s_cabAan; }
void treinstel_teken(int keer) {
    if (keer) return;
    for (int i = 0; i < s_bakken; i++) serie_teken(&s_bak[i], false);
    for (int i = 0; i < s_stellen; i++) serie_teken(&s_stel[i], false);
    for (int i = 0; s_cabAan && i < s_cn && i < 8; i++) los_teken(&s_cab[i], s_cabM[i]);
    for (int i = 0; i < g_overwegen; i++) {
        const Overweg* o = &g_over[i];
        if (hypotf(o->x - g_ik.x, o->z - g_ik.z) > 260 || !schilder_te_zien(o->x, g_ik.y + 1, o->z, 16)) continue;
        const float k = o->stand * o->stand * (3 - 2 * o->stand), a = (1 - k) * 1.42f;
        for (int q = 0; q < o->bomen; q++) {
            // eerst om de as omhoog, dan de boom om zijn eigen as omhoog; dat is 'YXZ' in de engine
            const float* p = o->boom[q]; const float cy = cosf(p[3]), sy = sinf(p[3]), cx = cosf(a), sx = sinf(a);
            const float M[16] = { cy, 0, -sy, 0, sy * sx, cx, cy * sx, 0, sy * cx, -sx, cy * cx, 0, p[0], p[1], p[2], 1 };
            los_teken(&o->b[q], M);
        }
        if (o->lampen == 2 && (o->dicht || o->stand > 0.1f)) { const Ding* d = &o->lamp[fmodf(treinen_tijd() * 1.6f, 1) < 0.5f ? 0 : 1]; los_teken(d, d->M); }
    }
}
