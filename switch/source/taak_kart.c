// Karten: acht karts op een baan door de stad, met munten, turbo's en driften.
#include "taakdeel.h"
#include "grond.h"
#include "kaart.h"
#include "kart.h"
#include "leven.h"
#include "rijtuig.h"
#include "speler.h"
#include "verkeer.h"
#include "wiskunde.h"
#include <stdio.h>
#include <string.h>

#define KARTS 8
#define TOP 23.5f
#define TREK 13.0f
static Kart s_k[KARTS]; static float s_klaar[KARTS], s_wegM[128], s_wegK[64]; static int s_vorig[KARTS];
static const Baan* s_b; static float s_wacht, s_tijd, s_ronde, s_beste, s_route, s_vast; static bool s_goed;

static bool plek(int k, float* x, float* z) { *x = g_kaart.kart[k].p[0]; *z = g_kaart.kart[k].p[1]; return true; }
static void volg(void) {
    const Kart* k = &s_k[0];
    g_ik.x = k->x; g_ik.y = k->y; g_ik.z = k->z; g_ik.h = k->h; g_ik.v = k->v; g_ik.vx = cosf(k->h) * k->v; g_ik.vz = -sinf(k->h) * k->v; g_ik.draai = k->draai * -0.6f;
    g_ik.gas = 0.4f; g_ik.slip = k->drift ? 0.7f : 0;
}
static void begin(int nr) {
    s_b = &g_kaart.kart[nr];
    s_goed = rijtuig_baan(nr);
    if (!s_goed) { uitslag(s_b->naam, "Deze baan is er nog niet. Werk de stad bij."); return; }
    memset(s_k, 0, sizeof(s_k)); memset(s_klaar, 0, sizeof(s_klaar)); memset(s_wegM, 0, sizeof(s_wegM)); memset(s_wegK, 0, sizeof(s_wegK));
    for (int i = 0; i < KARTS; i++) {      // jij start achteraan
        const int p = i ? i - 1 : KARTS - 1;
        kart_zet(&s_k[i], 6 - 2.4f * (float)p, p & 1 ? 1.7f : -1.7f);
        s_k[i].tempo = i ? 0.985f - 0.013f * (float)i : 1; s_k[i].mens = i == 0; s_k[i].ronde = s_k[i].s > g_baan.L / 2 ? -1 : 0;
        s_vorig[i] = s_k[i].i;
    }
    s_wacht = 4; s_tijd = s_ronde = s_route = s_vast = s_beste = 0;
    speler_ander("mini21", 3.3f, 1.25f, 1.12f, -0.1f);
    volg();
    zeg(4, "ZR gas   B vasthouden en sturen is driften");
}
static void stop(void) { rijtuig_baan(-1); s_goed = false; speler_uit_ander(); }
static float ver(int i) { return (float)s_k[i].ronde * g_baan.L + s_k[i].s; }
static int plaats(void) { int n = 1; for (int i = 1; i < KARTS; i++) n += s_klaar[i] > 0 || ver(i) > ver(0); return n; }
static KartStuur denk(int i) {
    const Kart* k = &s_k[i];
    // naar een punt verderop kijken, en voor een scherpe bocht van het gas
    const int d = 3 + (int)(k->v * 0.26f);
    const float* p = g_baan.r[(k->i + d) % g_baan.n];
    float bocht = 0, kant = sinf((float)i * 2.1f + k->s * 0.012f) * (p[R_W] - 1.3f) * 0.7f;
    for (int j = 2; j < 5 + (int)(k->v * 0.7f); j++) bocht = fmaxf(bocht, fabsf(g_baan.r[(k->i + j) % g_baan.n][R_K]));
    for (int j = 0; j < KARTS; j++) {      // om iemand heen die vlak voor je rijdt
        const float a = ver(j) - ver(i);
        if (j != i && a > 0.5f && a < 9 && fabsf(s_k[j].opzij - k->opzij) < 1.5f && s_k[j].v < k->v + 1) kant = clampf(s_k[j].opzij + (s_k[j].opzij > 0 ? -2.3f : 2.3f), -p[R_W] + 0.9f, p[R_W] - 0.9f);
    }
    const float x = p[R_X] + sinf(p[R_H]) * kant, z = p[R_Z] + cosf(p[R_H]) * kant, h = remainderf(atan2f(-(z - k->z), x - k->x) - k->h, 2 * PI_F), mag = fminf(60, 1.22f / fmaxf(0.001f, bocht));
    return (KartStuur){ clampf(-h * 2.6f, -1, 1), k->v < mag ? 1 : 0, k->v > mag + 2.5f ? 1 : 0, false };
}
static void botsen(void) {
    for (int i = 0; i < KARTS; i++) for (int j = i + 1; j < KARTS; j++) {
        Kart *a = &s_k[i], *b = &s_k[j];
        const float dx = b->x - a->x, dz = b->z - a->z, d = hypotf(dx, dz);
        if (d > 1.45f || d < 0.01f || fabsf(a->y - b->y) > 1 || a->rust > 0 || b->rust > 0) continue;
        const float nx = dx / d, nz = dz / d, diep = (1.45f - d) / 2;
        a->x -= nx * diep; a->z -= nz * diep; b->x += nx * diep; b->z += nz * diep;
        const float v = (cosf(a->h) * a->v - cosf(b->h) * b->v) * nx + (-sinf(a->h) * a->v + sinf(b->h) * b->v) * nz;
        if (v <= 0) continue;
        a->px -= nx * v * 0.45f; a->pz -= nz * v * 0.45f; b->px += nx * v * 0.45f; b->pz += nz * v * 0.45f;
        if (v > 3 && !i) a->klap = fmaxf(a->klap, v * 0.6f);
    }
}
static void pakken(float dt) {
    Kart* k = &s_k[0];
    for (int i = 0; i < g_baan.munten && i < 128; i++) {
        s_wegM[i] = fmaxf(0, s_wegM[i] - dt);
        const float* m = g_baan.munt[i];
        if (!s_wegM[i] && hypotf(m[0] - k->x, m[2] - k->z) < 1.35f && fabsf(m[1] - k->y) < 1.8f) { s_wegM[i] = 12; if (k->munten < 10) k->munten++; }
    }
    for (int i = 0; i < g_baan.kisten && i < 64; i++) {
        s_wegK[i] = fmaxf(0, s_wegK[i] - dt);
        const float* m = g_baan.kist[i];
        if (!s_wegK[i] && hypotf(m[0] - k->x, m[2] - k->z) < 1.5f && fabsf(m[1] - k->y) < 2) { s_wegK[i] = 6; if (k->turbo < 3) { k->turbo++; zeg(1.6f, "Turbo! Druk op A"); } }
    }
}
static void stap(const Invoer* k, float dt) {
    if (!s_goed) return;
    if (s_wacht > 0) {
        s_wacht -= dt;
        char t[8]; snprintf(t, sizeof(t), "%d", (int)ceilf(s_wacht));
        if (s_wacht < 3 && s_wacht > 0) groot_midden(t);
        if (s_wacht <= 0) zeg(1.2f, "Rijden!");
    } else { s_tijd += dt; s_ronde += dt; }
    const bool rijdt = s_wacht <= 0;
    const uint32_t gas = k->los ? K_A : K_ZR, rem = k->los ? K_B : K_ZL, dr = k->los ? K_SR : K_B, tu = k->los ? K_X : K_A;
    KartStuur in[KARTS] = { { k->x, k->vast & gas ? 1 : 0, k->vast & rem ? 1 : 0, (k->vast & dr) != 0 } };
    if (rijdt && (k->nieuw & tu) && s_k[0].turbo > 0) { s_k[0].turbo--; kart_boost(&s_k[0], 1.5f); }
    if ((k->nieuw & K_X) && !k->los && rijdt && s_k[0].terug <= 0) s_k[0].terug = 0.4f;
    for (int i = 1; i < KARTS; i++) {
        in[i] = denk(i);
        const float gat = ver(i) - ver(0);          // spannend houden
        s_k[i].tempo = 0.97f - 0.014f * (float)i + clampf(-gat / 350, -0.22f, 0.07f);
        if (s_klaar[i] > 0) in[i] = (KartStuur){ in[i].x, 0.3f, 0, false };
    }
    const int n = (int)ceilf(dt * 60 - 0.25f) > 1 ? (int)ceilf(dt * 60 - 0.25f) : 1;
    for (int q = 0; q < n && rijdt; q++) {
        for (int i = 0; i < KARTS; i++) kart_stap(&s_k[i], &in[i], TOP, TREK, dt / (float)n);
        botsen();
    }
    for (int i = 0; i < KARTS; i++) {
        const int nu = s_k[i].i, was = s_vorig[i], N = g_baan.n;
        if (was > N * 3 / 4 && nu < N / 4) {
            s_k[i].ronde++;
            if (!i && s_k[0].ronde > 0) { if (!s_beste || s_ronde < s_beste) s_beste = s_ronde; s_ronde = 0; if (s_k[0].ronde == s_b->rondes - 1) zeg(2.5f, "Laatste ronde"); }
            if (s_k[i].ronde >= s_b->rondes && !s_klaar[i]) s_klaar[i] = s_tijd;
        } else if (was < N / 4 && nu > N * 3 / 4) s_k[i].ronde--;
        s_vorig[i] = nu;
    }
    pakken(dt);
    s_vast = rijdt && fabsf(s_k[0].v) < 4 ? s_vast + dt : 0;
    if (s_vast > 2.5f) zeg(0.2f, k->los ? "Vast? Rijd even achteruit" : "X zet je terug op de baan");
    volg();
    g_ik.klap = fmaxf(g_ik.klap, s_k[0].klap); s_k[0].klap = 0;
    if ((s_route -= dt) <= 0) {
        s_route = 0.6f;
        static float R[420][2];
        const int tot = g_baan.n * 3 / 5 < 420 ? g_baan.n * 3 / 5 : 420;
        for (int i = 0; i < tot; i++) { const float* p = g_baan.r[(s_k[0].i + i) % g_baan.n]; R[i][0] = p[R_X]; R[i][1] = p[R_Z]; }
        doel_pad((const float (*)[2])R, tot, false);
    }
    char t[16], b[16];
    klok(s_tijd, t);
    const int nu = plaats(), r = s_k[0].ronde < 0 ? 1 : s_k[0].ronde + 1;
    zeg_kop("%de van %d", nu, KARTS);
    zeg_onder("Ronde %d van %d   %s   %d munten   turbo %d", r > s_b->rondes ? s_b->rondes : r, s_b->rondes, t, s_k[0].munten, s_k[0].turbo);
    if (s_klaar[0] > 0) { klok(s_beste, b); uitslag(nu == 1 ? "Gewonnen!" : "Over de streep", "%s\nPlaats %d van %d\nTijd %s\nSnelste ronde %s", s_b->naam, nu, KARTS, t, b); }
}
static void teken(void) {
    if (!s_goed) return;
    const float nu = s_tijd + s_wacht;
    for (int i = 0; i < KARTS; i++) {
        const Kart* k = &s_k[i];
        if (k->terug > 0 || (k->rust > 0 && ((int)(k->rust * 12) & 1))) continue;
        const float h = k->h + k->hoek, tril = sinf(nu * 58 + (float)i) * 0.003f;
        const KartStand s = { k->x, k->y + tril, k->z, h, k->duik, k->rol * 0.8f, 1, k->stuur, k->weg, k->boost > 0 ? 1 : k->drift && k->lading > 0.75f ? 0.35f : 0 };
        rijtuig_kart(i, &s);
        if (!i && g_ik.ogen) continue;
        const float c = cosf(h), e = -sinf(h);
        const MensStand m = { k->x - c * 0.16f, k->y + 1.0f, k->z - e * 0.16f, h, 0.92f, k->duik, k->rol * 0.8f, 0, KLEREN[(i * 5 + 2) % 12], NULL };
        leven_bestuurder(i ? (i * 3 + 1) % g_figuren % 6 : 1, wagen_nr("mini21"), &m);
        leven_schaduw(k->x, k->y - tril, k->z, h, 0, 0.9f, 0.62f, 0.7f);
    }
    for (int i = 0; i < g_baan.munten && i < 128; i++) if (!s_wegM[i]) { const float* m = g_baan.munt[i]; rijtuig_munt(false, m[0], m[1] + sinf(nu * 2.2f + (float)i) * 0.08f, m[2], nu * 3 + (float)i * 0.7f, 1); }
    for (int i = 0; i < g_baan.kisten && i < 64; i++) if (!s_wegK[i]) { const float* m = g_baan.kist[i]; rijtuig_munt(true, m[0], m[1] + sinf(nu * 2.2f + (float)i) * 0.08f, m[2], nu * 1.5f + (float)i * 0.7f, 1); }
}
static void scherm(void) {}
const Spel SPEL_KART = { begin, stop, stap, teken, scherm, plek };
