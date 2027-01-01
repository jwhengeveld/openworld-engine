// De race: drie tegenstanders over de straten van de stad, langs de punten uit stad.json.
#include "taakdeel.h"
#include "grond.h"
#include "kaart.h"
#include "leven.h"
#include "speler.h"
#include "verkeer.h"
#include "wiskunde.h"
#include <stdio.h>
#include <string.h>

#define TEGEN 3
#define NUMMER 300001
static Pad s_p;
static const Baan* s_b;
static struct { VAuto a; float s, opzij, vlug, tijd; } s_t[TEGEN];
static int s_i, s_ronde; static float s_wacht, s_tijd, s_af, s_route, s_ver; static bool s_begon;

static bool plek(int k, float* x, float* z) { *x = g_kaart.race[k].p[0]; *z = g_kaart.race[k].p[1]; return true; }
static void op_pad(float s) {
    float x, z, h;
    pad_op(&s_p, s, 0.2f, &x, &z, &h, NULL);
    in_wagen("mustang", 0.78f, 0.03f, 0.03f, x, z, h);
}
static void begin(int k) {
    s_b = &g_kaart.race[k];
    const float* p = s_b->p;
    if (!pad_maak(&s_p, p, s_b->n, hypotf(p[0] - p[s_b->n * 2 - 2], p[1] - p[s_b->n * 2 - 1]) < 5)) { uitslag(s_b->naam, "Deze race is hier niet te rijden."); return; }
    op_pad(6);
    static const char* const W[TEGEN] = { "tt", "merc", "tesla" };
    static const float K[TEGEN][3] = { { .02f, .14f, .5f }, { .8f, .45f, .01f }, { .6f, .61f, .62f } };
    memset(s_t, 0, sizeof(s_t));
    for (int i = 0; i < TEGEN; i++) {
        const int nr = wagen_nr(W[i]);
        s_t[i].a.soort = nr < 0 ? 0 : nr; s_t[i].a.id = NUMMER + i; s_t[i].a.wie = 2 + i;
        memcpy(s_t[i].a.kleur, K[i], 12);
        s_t[i].s = 14 + 8 * (float)i; s_t[i].opzij = i & 1 ? 0.9f : -0.9f; s_t[i].vlug = 0.80f + 0.05f * (float)i;
    }
    s_i = 2; s_ronde = 0; s_wacht = 4; s_tijd = s_af = s_route = 0; s_begon = false;
    vast_zet(true);
    zeg(4, "Volg de blauwe lijn op de kaart");
}
static void stop(void) { for (int i = 0; i < TEGEN; i++) verkeer_haal(NUMMER + i); pad_weg(&s_p); }
static float ronde(void) { return (float)s_p.n * PAD_STAP; }
static float einde(void) { return s_p.rond ? ronde() * (float)s_b->rondes : ronde() - 12; }
static int plaats(float ik) { int n = 1; for (int i = 0; i < TEGEN; i++) n += s_t[i].tijd > 0 || s_t[i].s > ik; return n; }
static void stap(const Invoer* k, float dt) {
    if (s_wacht > 0) {
        s_wacht -= dt;
        char t[8]; snprintf(t, sizeof(t), "%d", (int)ceilf(s_wacht));
        if (s_wacht < 3 && s_wacht > 0) groot_midden(t);
        if (s_wacht <= 0) { vast_zet(false); s_begon = true; zeg(1.2f, "Rijden!"); }
    }
    const int oud = s_i;
    s_i = pad_bij(&s_p, s_i, g_ik.x, g_ik.z, &s_ver);
    if (s_p.rond && oud > s_p.n * 3 / 4 && s_i < s_p.n / 4) s_ronde++;
    if (s_p.rond && oud < s_p.n / 4 && s_i > s_p.n * 3 / 4) s_ronde--;
    const float ik = (float)s_ronde * ronde() + (float)s_i * PAD_STAP;
    if (s_begon) s_tijd += dt;
    for (int i = 0; i < TEGEN; i++) {
        VAuto* a = &s_t[i].a;
        float x, z, h, v;
        pad_op(&s_p, s_t[i].s + 2, s_t[i].opzij, &x, &z, &h, &v);
        // wie ver voor ligt doet het rustiger aan, wie ver achter ligt zet aan: dan blijft het spannend
        const float gat = s_t[i].s - ik, wil = s_t[i].tijd > 0 ? 0 : v * (s_t[i].vlug + clampf(-gat / 400, -0.22f, 0.12f));
        a->v += s_begon ? clampf(wil - a->v, -9 * dt, 5.2f * dt) : 0;
        a->rem = wil < a->v - 1;
        s_t[i].s += a->v * dt; a->weg += a->v * dt;
        if (!s_t[i].tijd && s_t[i].s > einde()) s_t[i].tijd = s_tijd;
        pad_op(&s_p, s_t[i].s, s_t[i].opzij, &x, &z, &h, NULL);
        a->stuur = clampf(-remainderf(h - a->h, 2 * PI_F) * 6, -0.5f, 0.5f);
        a->x = x; a->z = z; a->h = h; a->y = grond(x, z, a->y ? a->y + 1 : 1e9f).h;
        if (hypotf(x - g_ik.x, z - g_ik.z) < 240 && grond_er(x, z)) verkeer_volg(a); else verkeer_haal(a->id);
    }
    if ((s_route -= dt) <= 0) {      // de lijn op de kaart: de volgende kilometer, maar nooit een hele ronde, want dan loopt hij over zichzelf heen
        s_route = 0.7f;
        float R[340][2]; int n = 0;
        const int tot = s_p.rond && s_p.n * 3 / 5 < 340 ? s_p.n * 3 / 5 : 340;
        for (int i = 0; i < tot; i++) { const int j = s_i + i; if (!s_p.rond && j >= s_p.n) break; memcpy(R[n++], s_p.p[j % s_p.n], 8); }
        doel_pad(R, n, false);
    }
    char t[16];
    klok(s_tijd, t);
    const int nu = plaats(ik);
    zeg_kop("%de van %d", nu, TEGEN + 1);
    if (s_b->rondes > 1) { const int r = s_ronde < 0 ? 1 : s_ronde + 1; zeg_onder("Ronde %d van %d   %s", r > s_b->rondes ? s_b->rondes : r, s_b->rondes, t); }
    else zeg_onder("Nog %.0f m   %s", fmaxf(0, roundf((einde() - ik) / 50) * 50), t);
    if (s_ver > 45) { s_af += dt; if (s_af > 1.5f) zeg(0.2f, "X zet je terug op de baan"); } else s_af = 0;
    if ((k->nieuw & K_X) && s_begon) op_pad((float)s_i * PAD_STAP);
    if (ik >= einde()) uitslag(nu == 1 ? "Gewonnen!" : "Over de streep", "%s\nPlaats %d van %d\nTijd %s", s_b->naam, nu, TEGEN + 1, t);
}
static void scherm(void) {}
const Spel SPEL_RACE = { begin, stop, stap, NULL, scherm, plek, NULL, NULL, NULL, NULL, NULL };
