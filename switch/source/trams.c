// Zie trams.h.
#include "trams.h"
#include "leven.h"
#include "rijtuig.h"
#include "speler.h"
#include "verkeer.h"
#include "wiskunde.h"
#include <stdlib.h>
#include <string.h>

static const float BAK[BAKKEN] = { 6.4f, 5.5f, 5.5f, 5.5f, 5.5f, 5.5f, 6.4f };
static const int SOORT[BAKKEN] = { 0, 1, 2, 1, 2, 1, 0 };
Tram g_tram[MAX_TRAM]; int g_trams;
static float s_kijk;

float tram_mag(int k, float s) {
    const Spoor* p = &g_spoor[k];
    float a[3], b[3], c[3];
    spoor_plek(p, s, a); spoor_plek(p, s + 14, b); spoor_plek(p, s + 28, c);
    if (hypotf(c[0] - b[0], c[2] - b[2]) < 1) return 17;
    const float d = fabsf(remainderf(atan2f(c[2] - b[2], c[0] - b[0]) - atan2f(b[2] - a[2], b[0] - a[0]), 2 * PI_F));
    return clampf(17 - d * 66, 4.5f, 17);
}
int tram_halte(const Tram* t) {
    const Spoor* p = &g_spoor[t->k];
    for (int i = t->laatst + 1; i < p->sn; i++) if (p->st[i].s > t->s - (t->mijn ? 9 : 0.5f)) return i;
    return -1;
}
void spoor_naast(int k, float s, float opzij, float uit[4]) { spoor_opzij(&g_spoor[k], s, opzij, uit); }
void spoor_opzij(const Spoor* p, float s, float opzij, float uit[4]) {
    float a[3], b[3];
    spoor_plek(p, s - 1, a); spoor_plek(p, s + 1, b); spoor_plek(p, s, uit);
    const float l = fmaxf(0.01f, hypotf(b[0] - a[0], b[2] - a[2])), fx = (b[0] - a[0]) / l, fz = (b[2] - a[2]) / l;
    uit[0] -= fz * opzij; uit[2] += fx * opzij; uit[3] = atan2f(-fz, fx);
}
static void zet(Tram* t) {
    float s = t->s;
    const Spoor* p = &g_spoor[t->k];
    for (int i = 0; i < BAKKEN; i++) {
        float a[3], b[3];
        spoor_plek(p, s - 0.9f, a); spoor_plek(p, s - BAK[i] + 0.9f, b);
        t->m[i].er = s - BAK[i] > 0 && s < p->L;
        t->m[i].x = (a[0] + b[0]) / 2; t->m[i].y = (a[1] + b[1]) / 2 + 0.05f; t->m[i].z = (a[2] + b[2]) / 2;
        t->m[i].h = atan2f(-(a[2] - b[2]), a[0] - b[0]); t->m[i].op = atan2f(a[1] - b[1], BAK[i] - 1.8f);
        s -= BAK[i];
    }
}
static void op_spoor(Tram* t, int k, float s) {
    t->k = k; t->s = s; t->laatst = -1; t->wacht = t->open = 0; t->opening = false;
    while (t->laatst + 1 < g_spoor[k].sn && g_spoor[k].st[t->laatst + 1].s < s - 0.5f) t->laatst++;
    zet(t);
}
void tram_keer(Tram* t) {
    const Spoor *o = &g_spoor[t->k], *n = &g_spoor[t->k ^ 1];
    const float* e = o->p[o->n - 1];
    const float s = n->sn && hypotf(e[0] - n->p[0][0], e[2] - n->p[0][2]) > 1 ? n->st[0].s : o->L - (t->s - TRAM_L);
    const float open = t->open, kant = t->kant;
    op_spoor(t, t->k ^ 1, s);
    t->v = 0; t->open = open; t->kant = -kant;
    if (n->sn && fabsf(n->st[0].s - s) < 25) t->laatst = 0;      // hier staat hij al
}
void trams_begin(void) {
    g_trams = 0; s_kijk = 0;
    for (int k = 0; k < g_sporen; k++) {
        const int n = (int)clampf(g_spoor[k].L / 1700, 1, g_sporen > 4 ? 2 : 4);
        for (int i = 0; i < n && g_trams < MAX_TRAM; i++) {
            Tram* t = &g_tram[g_trams++];
            memset(t, 0, sizeof(*t));
            t->kant = 1; t->v = 8; t->vrij = 1e9f;
            op_spoor(t, k, clampf(((float)i + 0.35f + (k & 1 ? 0.4f : 0)) / (float)n * g_spoor[k].L, 60, g_spoor[k].L - 60));
        }
    }
}
Tram* tram_neem(int k, float s) {
    tram_los();
    float p[3], q[3];
    spoor_plek(&g_spoor[k], s, p); spoor_plek(&g_spoor[k], s + 120, q);
    for (int i = g_trams; i--;) for (int b = 0; b < BAKKEN; b++) {
        const float x = g_tram[i].m[b].x, z = g_tram[i].m[b].z;
        if (hypotf(x - p[0], z - p[2]) < 90 || (g_tram[i].k == k && hypotf(x - q[0], z - q[2]) < 120)) { g_tram[i] = g_tram[--g_trams]; break; }
    }
    if (g_trams == MAX_TRAM) g_trams--;
    Tram* t = &g_tram[g_trams++];
    memset(t, 0, sizeof(*t));
    t->kant = 1; t->mijn = true; t->vrij = 1e9f;
    op_spoor(t, k, s);
    return t;
}
void tram_los(void) { for (int i = 0; i < g_trams; i++) if (g_tram[i].mijn) { g_tram[i].mijn = false; g_tram[i].opening = false; } }

// Hoe ver het spoor vrij is. Trams op een ander spoor tellen ook mee, want lijnen delen soms hun rails.
static float ruimte(const Tram* t) {
    const Spoor* p = &g_spoor[t->k];
    float r = 1e9f;
    for (int i = 0; i < g_trams; i++) {
        const Tram* o = &g_tram[i];
        if (o == t || hypotf(o->m[3].x - t->m[0].x, o->m[3].z - t->m[0].z) > 230) continue;
        for (float d = 2; d < 180 && d < r; d += 5) {
            float a[3];
            if (t->s + d > p->L) break;
            spoor_plek(p, t->s + d, a);
            for (int b = 0; b < BAKKEN; b++) if (o->m[b].er && hypotf(o->m[b].x - a[0], o->m[b].z - a[2]) < 3 && fabsf(o->m[b].y - a[1]) < 3) {
                // wie ons op zijn eigen spoor tegemoet komt staat naast ons
                if (fabsf(-(a[0] - o->m[b].x) * sinf(o->m[b].h) - (a[2] - o->m[b].z) * cosf(o->m[b].h)) < 1.6f) r = d - 2;
                break;
            }
        }
        // aan een eindpunt past er maar één
        if (p->sn && p->st[p->sn - 1].eind > 0 && p->L - t->s > 150 && ((o->k == t->k && p->L - o->s < 140) || (o->k == (t->k ^ 1) && o->s < 190))) r = fminf(r, fmaxf(0, p->L - 150 - t->s) + 8);
    }
    return r;
}
static void rijd(Tram* t, float dt) {
    const Spoor* p = &g_spoor[t->k];
    if (t->wacht > 0) {
        t->wacht -= dt; t->v = 0;
        t->opening = t->wacht > 3;
        if (t->wacht <= 0 && t->laatst >= 0 && p->st[t->laatst].eind > 0) { tram_keer(t); t->wacht = 9; }
        return;
    }
    if (t->open > 0) { t->v = 0; return; }
    const int n = tram_halte(t);
    float wil = tram_mag(t->k, t->s);
    for (float d = 12; d < 90; d += 13) { const float m = tram_mag(t->k, t->s + d); wil = fminf(wil, sqrtf(m * m + 1.6f * d)); }
    const float vrij = t->vast > 25 ? 1e9f : t->vrij;            // staan ze op elkaar te wachten, dan gaat er na een poosje één
    wil = fminf(wil, sqrtf(1.8f * fmaxf(0, vrij - 9)));
    if (n >= 0) {
        const float d = p->st[n].s - t->s;
        wil = fminf(wil, sqrtf(1.8f * fmaxf(0.02f, d)));
        if (d < 0.35f) { t->s = p->st[n].s; t->laatst = n; t->kant = p->st[n].kant; t->wacht = 14 + (float)(rand() % 60) * 0.1f; t->v = 0; return; }
    }
    t->v = fmaxf(0, t->v + clampf(wil - t->v, -2.2f * dt, 1.0f * dt));
    t->vast = t->v < 0.1f ? t->vast + dt : t->v > 3 ? 0 : t->vast;
    t->s += t->v * dt;
    if (t->s > p->L + 45) op_spoor(t, t->k ^ 1, -20 - (float)(rand() % 80));
}
// Wat er op het spoor staat gaat opzij, en jij ook.
static void duwen(const Tram* t) {
    const float c = cosf(t->m[0].h), s = -sinf(t->m[0].h), x = t->m[0].x + c * 3.2f, z = t->m[0].z + s * 3.2f;
    const Drukte* d = verkeer();
    for (int i = 0; t->v > 1 && i < d->na; i++) {
        const float dx = d->a[i].x - x, dz = d->a[i].z - z, a = dx * c + dz * s, b = -dx * s + dz * c;
        if (a < -1 || a > 3.1f || fabsf(b) > 1.9f || fabsf(d->a[i].y - t->m[0].y) > 2.5f) continue;
        const float kant = b < 0 ? -1.0f : 1.0f;
        verkeer_duw(d->a[i].id, c * t->v * 1.1f - s * kant * 3.5f, s * t->v * 1.1f + c * kant * 3.5f, kant);
    }
    if (g_ik.stand == S_ANDERS) return;
    const float R = 1.35f + (g_ik.stand == S_AUTO ? 0.9f : 0.35f);
    for (int i = 0; i < BAKKEN; i++) {
        if (!t->m[i].er || fabsf(t->m[i].y - g_ik.y) > 2.5f) continue;
        const float ch = cosf(t->m[i].h), sh = -sinf(t->m[i].h), dx = g_ik.x - t->m[i].x, dz = g_ik.z - t->m[i].z, a = dx * ch + dz * sh, b = -dx * sh + dz * ch, hl = BAK[i] / 2 + 0.2f;
        if (fabsf(a) > hl || fabsf(b) > R) continue;
        const float kant = b < 0 ? -1.0f : 1.0f, diep = R - fabsf(b), nx = -sh * kant, nz = ch * kant;
        g_ik.x += nx * diep; g_ik.z += nz * diep;
        const float vn = g_ik.vx * nx + g_ik.vz * nz;
        if (vn < 0) { g_ik.vx -= nx * vn * 1.2f; g_ik.vz -= nz * vn * 1.2f; if (vn < -2 && g_ik.stand == S_AUTO) g_ik.klap = fmaxf(g_ik.klap, -vn); }
    }
}
void trams_stap(float dt) {
    const bool kijk = (s_kijk -= dt) < 0;
    if (kijk) s_kijk = 0.2f;
    for (int i = 0; i < g_trams; i++) {
        Tram* t = &g_tram[i];
        if (kijk) t->vrij = ruimte(t); else t->vrij -= t->v * dt;
        if (!t->mijn) rijd(t, dt);
        t->open = clampf(t->open + (t->opening ? dt : -dt) * 0.8f, 0, 1);
        zet(t);
        if (hypotf(t->m[3].x - g_ik.x, t->m[3].z - g_ik.z) < 160) duwen(t);
    }
}
int trams_dozen(float (*uit)[4], int max) {
    int n = 0;
    for (int i = 0; i < g_trams; i++) {
        const Tram* t = &g_tram[i];
        if (hypotf(t->m[3].x - g_ik.x, t->m[3].z - g_ik.z) > 260) continue;
        for (int b = 0; b < BAKKEN && n < max; b++) if (t->m[b].er) { uit[n][0] = t->m[b].x; uit[n][1] = t->m[b].z; uit[n][2] = t->m[b].h; uit[n++][3] = BAK[b] / 2 + 0.4f; }
        // een overweg is al dicht voordat hij er is
        for (float d = 5; d < t->v * 3.2f && n < max; d += 9) { float p[4]; spoor_naast(t->k, t->s + d, 0, p); uit[n][0] = p[0]; uit[n][1] = p[2]; uit[n][2] = p[3]; uit[n++][3] = 4.8f; }
    }
    return n;
}
void trams_teken(void) {
    for (int i = 0; i < g_trams; i++) {
        const Tram* t = &g_tram[i];
        if (hypotf(t->m[3].x - g_ik.x, t->m[3].z - g_ik.z) > 900) continue;
        const float ver = hypotf(t->m[0].x - g_ik.x, t->m[0].z - g_ik.z);
        const bool cabine = t->mijn && g_ik.ogen;
        if (cabine) rijtuig_cabine(t->m[0].x, t->m[0].y, t->m[0].z, t->m[0].h, t->m[0].op, t->hendel);
        for (int b = 0; b < BAKKEN; b++) {
            if (!t->m[b].er || (b == 0 && cabine)) continue;
            const float f = b == BAKKEN - 1 ? -1.0f : 1.0f; const bool r = f * t->kant > 0;
            const float vier[4] = { r ? t->open : 0, r ? 0 : t->open, f * (1 + ((float)t->k + 0.5f) / 32), (float)SOORT[b] };
            rijtuig_bak(SOORT[b], t->m[b].x, t->m[b].y, t->m[b].z, t->m[b].h + (f < 0 ? PI_F : 0), t->m[b].op * f, vier);
            leven_schaduw(t->m[b].x, t->m[b].y - 0.02f, t->m[b].z, t->m[b].h, tanf(t->m[b].op), BAK[b] / 2, 1.3f, 0.7f);
            // wie er staat
            const float c = cosf(t->m[b].h), s = -sinf(t->m[b].h);
            if (hypotf(t->m[b].x - g_ik.x, t->m[b].z - g_ik.z) < 60 && !cabine) for (int q = 0; q < 2; q++) {
                const int nr = i * 14 + b * 2 + q;
                if (!g_figuren || (nr * 7 + 3) % 5 > 2 || b == 0) continue;
                const float a = q ? -1.4f : 1.1f, z = nr & 1 ? 0.35f : -0.4f;
                const MensStand m = { t->m[b].x + c * a - s * z, t->m[b].y + 0.36f, t->m[b].z + s * a + c * z, t->m[b].h + (float)(nr % 6), 1, 0, 0, 0, KLEREN[nr % 12], KLEREN[12 + nr % 6] };
                leven_mens(nr % g_figuren, H_STA, 0.1f * (float)(nr % 9), &m);
            }
        }
        if (ver < 70 && !cabine && t->m[0].er && g_figuren > 4) {     // de bestuurder
            const float c = cosf(t->m[0].h), s = -sinf(t->m[0].h);
            const MensStand m = { t->m[0].x + c * 1.75f, t->m[0].y + 1.62f, t->m[0].z + s * 1.75f, t->m[0].h, 1, 0, 0, 0, NULL, NULL };
            leven_bestuurder(4, wagen_nr("bus"), &m);
        }
    }
}
