// Zie treinen.h. Waar een trein is volgt uit de tijd alleen, zoals in game/engine/ov/trein.js: dan loopt er nooit iets uit de pas.
#include "treinen.h"
#include "speler.h"
#include "wiskunde.h"
#include <string.h>

#define MAX 40
#define STAAT 34.0f                        // zo lang staat hij stil, zie tools/switch/opname/treindienst.mjs
static Trein s_t[MAX]; static bool s_niet[MAX]; static float s_tijd, s_kijk;
Trein g_mijn;

float treinen_tijd(void) { return s_tijd; }
void treinen_begin(void) { memset(s_t, 0, sizeof(s_t)); memset(s_niet, 0, sizeof(s_niet)); memset(&g_mijn, 0, sizeof(g_mijn)); s_tijd = 60; s_kijk = 0; }
// aan welke kant het perron ligt waar hij nu staat: 1 rechts, -1 links, 0 nergens
static float perron(const Spoor* p, float s) {
    for (int i = 0; i < p->sn; i++) if (s > p->st[i].a - 6 && s < p->st[i].b + 9) return p->st[i].kant < 0 ? -1.0f : 1.0f;
    return 0;
}
static void waar(const Dienst* d, Trein* t) {
    const float u = fmodf(s_tijd + d->fase, d->ronde);
    int k = 0;
    if (d->delen > 1 && u >= d->d[1].v[0].van - STAAT) k = 1;
    const Deel* e = &d->d[k];
    float sinds = -1, tot = -1;            // hoe lang hij al staat, en hoe lang nog
    t->spoor = e->spoor; t->v = 0; t->open = 0;
    for (int i = 0; i < e->n; i++) {
        const Stuk* q = &e->v[i];
        if (u < q->van) {
            t->s = q->s; tot = q->van - u;
            sinds = i ? u - e->v[i - 1].van - e->v[i - 1].duur : k ? u - d->d[0].v[d->d[0].n - 1].van - d->d[0].v[d->d[0].n - 1].duur : -1;
            break;
        }
        const float w = u - q->van, m = q->d / (q->duur - q->ta), r = q->duur - w;
        if (r <= 0) {
            t->s = q->s + q->d; sinds = -r; tot = -1;
            if (i == e->n - 1 && k + 1 < d->delen) tot = d->d[1].v[0].van - u;
            continue;
        }
        sinds = tot = -1;
        if (w < q->ta) { t->s = q->s + 0.5f * m / q->ta * w * w; t->v = m * w / q->ta; }
        else if (r < q->ta) { t->s = q->s + q->d - 0.5f * m / q->ta * r * r; t->v = m * r / q->ta; }
        else { t->s = q->s + m * (w - q->ta / 2); t->v = m; }
        break;
    }
    t->er = t->s > 0 && t->s - t->lang < g_tspoor[t->spoor].s.L - 1;
    if (sinds >= 0 && tot >= 0) t->open = clampf(fminf(sinds - 1.5f, tot - 3) / 1.6f, 0, 1) * perron(&g_tspoor[t->spoor].s, t->s - t->lang / 2);
}
float trein_mag(int spoor, float s) {
    const Spoor* p = &g_tspoor[spoor].s;
    float a[3], b[3], c[3];
    if (s < 0 || s + 50 > p->L) return 22;
    spoor_plek(p, s, a); spoor_plek(p, s + 25, b); spoor_plek(p, s + 50, c);
    const float d = fabsf(remainderf(atan2f(c[2] - b[2], c[0] - b[0]) - atan2f(b[2] - a[2], b[0] - a[0]), 2 * PI_F));
    return clampf(sqrtf(1.1f * 25 / fmaxf(d, 0.001f)), 11, 28);
}
static bool raakt(int a, int b) {          // delen deze sporen ergens hun rails?
    const Spoor *p = &g_tspoor[a].s, *q = &g_tspoor[b].s;
    if (a == b) return true;
    for (float s = 0; s < p->L; s += 20) {
        float x[3];
        spoor_plek(p, s, x);
        for (int i = 1; i < q->n; i++) {
            const float ex = q->p[i][0] - q->p[i - 1][0], ez = q->p[i][2] - q->p[i - 1][2], fx = x[0] - q->p[i - 1][0], fz = x[2] - q->p[i - 1][2];
            const float t = clampf((fx * ex + fz * ez) / fmaxf(0.01f, ex * ex + ez * ez), 0, 1);
            if (hypotf(fx - ex * t, fz - ez * t) < 2.8f && fabsf(x[1] - q->p[i][1]) < 3.5f) return true;
        }
    }
    return false;
}
void trein_neem(const TreinRit* r, float s) {
    memset(&g_mijn, 0, sizeof(g_mijn));
    g_mijn = (Trein){ .er = true, .mijn = true, .spoor = r->spoor, .type = r->type, .n = r->n, .s = s, .lang = trein_lang(r->type, r->n), .regel = r->regel };
    for (int i = 0; i < g_diensten; i++) {
        s_niet[i] = false;
        for (int k = 0; k < g_dienst[i].delen; k++) s_niet[i] |= raakt(r->spoor, g_dienst[i].d[k].spoor);
    }
}
void trein_los(void) { g_mijn.er = false; memset(s_niet, 0, sizeof(s_niet)); }

// wie op het spoor staat gaat opzij: niemand wordt aangereden
static void duwen(const Trein* t) {
    if (g_ik.stand == S_ANDERS || t->v < 0.5f) return;
    const Spoor* p = &g_tspoor[t->spoor].s;
    const float R = g_ik.stand == S_AUTO ? 2.7f : 2.1f;
    float beste = R; float n[3] = { 0 };
    for (float u = -t->v * 0.5f - 6; u < t->lang; u += 2.5f) {
        float a[3], b[3];
        if (t->s - u < 1 || t->s - u > p->L - 1) continue;
        spoor_plek(p, t->s - u, a);
        const float d = hypotf(g_ik.x - a[0], g_ik.z - a[2]);
        if (d >= beste || fabsf(g_ik.y - a[1]) > 2.5f) continue;
        spoor_plek(p, t->s - u + 1, b);
        const float l = fmaxf(0.01f, hypotf(b[0] - a[0], b[2] - a[2])), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l, w = (g_ik.x - a[0]) * nx + (g_ik.z - a[2]) * nz;
        beste = d; n[0] = nx * (w < 0 ? -1 : 1); n[1] = nz * (w < 0 ? -1 : 1); n[2] = R + 0.1f - fabsf(w);
    }
    if (n[2] > 0) { const float d = fminf(n[2], 0.15f); g_ik.x += n[0] * d; g_ik.z += n[1] * d; }
}
void treinen_stap(float dt) {
    s_tijd += dt;
    if (s_tijd > 86400) s_tijd -= 86400;
    for (int i = 0; i < g_diensten && i < MAX; i++) {
        Trein* t = &s_t[i]; const Dienst* d = &g_dienst[i];
        t->type = d->type; t->n = d->n; t->regel = d->regel; t->lang = trein_lang(d->type, d->n); t->er = false;
        if (!s_niet[i]) waar(d, t);
        if (t->er) duwen(t);
    }
    const bool kijk = (s_kijk -= dt) < 0;
    if (kijk) s_kijk = 0.4f;
    for (int i = 0; i < g_overwegen; i++) {
        Overweg* o = &g_over[i];
        if (kijk) {
            o->dicht = false;
            for (int j = 0; j <= g_diensten && j <= MAX; j++) {
                const Trein* t = j < g_diensten && j < MAX ? &s_t[j] : &g_mijn;
                if (t->er) for (int k = 0; k < o->punten; k++) if (o->p[k].spoor == t->spoor && o->p[k].s > t->s - t->lang - 8 && o->p[k].s < t->s + t->v * 15 + 14) o->dicht = true;
            }
        }
        o->stand = clampf(o->stand + (o->dicht ? dt / 5 : -dt / 4), 0, 1);
    }
}
float treinen_bel(void) {
    float b = 0;
    for (int i = 0; i < g_overwegen; i++) if (g_over[i].dicht && g_over[i].stand < 0.999f) b = fmaxf(b, 1 - hypotf(g_over[i].x - g_ik.x, g_over[i].z - g_ik.z) / 130);
    return clampf(b, 0, 1) * clampf(b, 0, 1);
}
int treinen_dozen(float (*uit)[4], int max) {
    int n = 0;
    for (int i = 0; i < g_overwegen; i++) {
        const Overweg* o = &g_over[i];
        if (!o->dicht || hypotf(o->x - g_ik.x, o->z - g_ik.z) > 280) continue;
        for (int k = 0; k < o->punten && n < max; k++) {
            float a[3], b[3];
            spoor_plek(&g_tspoor[o->p[k].spoor].s, o->p[k].s - 2, a); spoor_plek(&g_tspoor[o->p[k].spoor].s, o->p[k].s + 2, b);
            uit[n][0] = (a[0] + b[0]) / 2; uit[n][1] = (a[2] + b[2]) / 2; uit[n][2] = atan2f(-(b[2] - a[2]), b[0] - a[0]); uit[n++][3] = o->w + 2.5f;
        }
    }
    return n;
}
void treinen_teken(void) {
    for (int i = 0; i < g_diensten && i < MAX; i++) {
        Trein* t = &s_t[i];
        if (!t->er) continue;
        float a[3];
        spoor_plek(&g_tspoor[t->spoor].s, t->s - t->lang / 2, a);
        if (hypotf(a[0] - g_ik.x, a[2] - g_ik.z) < 950) treinstel_zet(t->type, t->n, t->spoor, t->s, t->open, t->regel, false);
    }
    if (!g_mijn.er) return;
    g_mijn.kop = treinstel_zet(g_mijn.type, g_mijn.n, g_mijn.spoor, g_mijn.s, g_mijn.open, g_mijn.regel, g_ik.ogen);
    if (g_ik.ogen) treinstel_cabine(g_mijn.type, &g_mijn.kop, g_mijn.hendel);
}
