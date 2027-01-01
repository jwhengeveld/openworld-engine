// De politie: vijf meldingen. Achterhaal de vluchtauto; wie lang in de buurt blijft of hem raakt, maakt hem moe, en dan stopt hij.
#include "taakdeel.h"
#include "grond.h"
#include "kaart.h"
#include "leven.h"
#include "speler.h"
#include "verkeer.h"
#include "wiskunde.h"
#include <stdio.h>
#include <string.h>

#define DIENST 5
#define NUMMER 300011
static const struct { const char *zaak, *auto_; float k[3]; } Z[] = {
    { "Kaasroof op de markt", "tesla", { .08f, .09f, .11f } }, { "Tasjesroof", "mini21", { .02f, .3f, .16f } }, { "Winkeldiefstal", "tesla", { .55f, .56f, .58f } },
    { "Gestolen bestelbus", "sprinter", { .04f, .1f, .34f } }, { "Koperdieven", "merc", { .1f, .08f, .05f } }, { "Rijden zonder rijbewijs", "tt", { .02f, .34f, .5f } },
    { "Inbraak in een garage", "mustang", { .85f, .3f, .01f } }, { "Gestolen fietsen", "sprinter", { .62f, .6f, .52f } }, { "Zakkenroller", "mini21", { .7f, .04f, .03f } } };
#define ZAKEN (int)(sizeof(Z) / sizeof(Z[0]))
static VAuto s_a; static Route s_r;
static int s_nr, s_zaak, s_vast; static float s_fut, s_tijd, s_weg, s_doel, s_pak, s_opzij, s_even;

static bool plek(int k, float* x, float* z) { (void)k; *x = g_ik.x; *z = g_ik.z; return true; }
static void melding(void) {
    const int oud = s_zaak;
    do s_zaak = (int)(kans() * ((float)ZAKEN - 0.01f)); while (s_zaak == oud);
    memset(&s_a, 0, sizeof(s_a));
    const int nr = wagen_nr(Z[s_zaak].auto_);
    s_a.soort = nr < 0 ? 0 : nr; s_a.id = NUMMER; s_a.wie = 1 + s_nr; memcpy(s_a.kleur, Z[s_zaak].k, 12);
    for (int i = 0; i < 80; i++) {
        const float h = kans() * 6.283f, d = 90 + kans() * 110;
        uint32_t e, k; float x, y, z, wh;
        if (!weg_bij(g_ik.x + cosf(h) * d, g_ik.z + sinf(h) * d, 60, W_AUTO, &e, &k, &x, &y, &z, &wh) || g_weg[e].k > 5) continue;
        route_begin(&s_r, W_AUTO, 0, e, g_weg[e].een || kans() < 0.5f ? 1 : -1, 0);
        RoutePunt q;
        if (s_r.eind || s_r.n < 2) continue;
        route_op(&s_r, 0, &q);
        s_a.x = q.x; s_a.z = q.z; s_a.y = q.y; s_a.h = atan2f(-q.dz, q.dx);
        if (hypotf(q.x - g_ik.x, q.z - g_ik.z) > 60) break;
    }
    s_fut = 1; s_weg = s_doel = s_pak = s_opzij = s_even = 0;
    zeg(4, "%s bij de %s", Z[s_zaak].zaak, kaart_straat(s_a.x, s_a.z));
}
static void begin(int k) {
    (void)k;
    speler_op_weg();
    in_wagen("gran", 0.9f, 0.91f, 0.92f, g_ik.x, g_ik.z, g_ik.h);
    g_ik.dienst = true;
    s_nr = s_vast = 0; s_zaak = -1; s_tijd = 0;
    melding();
}
static void stop(void) { verkeer_haal(NUMMER); }
static void volgende(void) {
    verkeer_haal(NUMMER); doel_weg(); balk(-1);
    if (++s_nr < DIENST) { s_even = 3; return; }
    char t[16]; klok(s_tijd, t);
    uitslag("Dienst klaar", "%d van %d aangehouden\nTijd %s", s_vast, DIENST, t);
}
static void stap(const Invoer* k, float dt) {
    (void)k;
    s_tijd += dt;
    zeg_onder("Melding %d van %d   %d aangehouden   X sirene", s_nr + 1, DIENST, s_vast);
    if (s_even > 0) { zeg_kop("Wachten op een melding"); if ((s_even -= dt) <= 0) melding(); return; }
    const float d = hypotf(s_a.x - g_ik.x, s_a.z - g_ik.z);
    zeg_kop("%s", Z[s_zaak].zaak); balk(1 - s_fut);
    if (d < 45) s_fut -= dt / 34;
    if (g_ik.raak == NUMMER) { s_fut -= 0.10f; g_ik.raak = 0; zeg(1.2f, "Hij slingert!"); }
    route_verder(&s_r);
    RoutePunt q, w;
    route_op(&s_r, s_r.s + 4 + s_a.v * 0.8f, &w);
    const bool op = s_fut <= 0 || (s_r.eind && s_r.s > s_r.p[s_r.n - 1].s - 6);
    if (op) s_fut = 0;
    const float wil = op ? 0 : fminf(w.v * 1.35f, 22) * (0.62f + 0.38f * s_fut) * (d > 170 ? 0.6f : 1);
    s_a.v = fmaxf(0, s_a.v + clampf(wil - s_a.v, -8 * dt, 4.6f * dt));
    s_a.rem = wil < s_a.v - 0.8f || s_a.v < 0.2f;
    s_r.s += s_a.v * dt; s_a.weg += s_a.v * dt;
    // om het verkeer heen
    route_op(&s_r, s_r.s, &q);
    float opzij = 0;
    const Drukte* v = verkeer();
    for (int i = 0; i < v->na; i++) {
        const float ax = v->a[i].x - q.x, az = v->a[i].z - q.z, voor = ax * q.dx + az * q.dz, zij = -ax * q.dz + az * q.dx;
        if (v->a[i].id != NUMMER && voor > -4 && voor < 8 + s_a.v * 1.2f && fabsf(zij) < 1.9f) opzij = -2.9f;
    }
    s_opzij += clampf(opzij - s_opzij, -3.5f * dt, 2.2f * dt);
    const float h = atan2f(-q.dz, q.dx), dh = remainderf(h - s_a.h, 2 * PI_F);
    s_a.stuur = clampf(-dh * 4, -0.5f, 0.5f); s_a.h += dh * fminf(1, dt * 9);
    s_a.x = q.x - q.dz * s_opzij; s_a.z = q.z + q.dx * s_opzij;
    if (grond_er(s_a.x, s_a.z)) s_a.y = grond(s_a.x, s_a.z, q.y + 1).h; else s_a.y = q.y;
    if (d < 235 && grond_er(s_a.x, s_a.z)) verkeer_volg(&s_a); else verkeer_haal(NUMMER);
    if ((s_doel -= dt) <= 0) { s_doel = 1.5f; doel_zet(s_a.x, s_a.z, "vluchtauto"); }
    if (op && s_a.v < 0.3f && d < 14) {
        if (fabsf(g_ik.v) > 1.5f) { zeg(0.2f, "Stop bij de auto"); return; }
        s_pak += dt; zeg(0.2f, "Aanhouden...");
        if (s_pak > 2) { s_vast++; zeg(3, "Aangehouden!"); volgende(); }
        return;
    }
    s_weg = d > 400 ? s_weg + dt : 0;
    if (s_weg > 15) { zeg(3, "Ontsnapt. Volgende keer beter"); volgende(); }
}
static void scherm(void) { if (s_even <= 0) wijzer(s_a.x, s_a.y + 2.2f, s_a.z, s_fut > 0 ? "Vluchtauto" : "Aanhouden"); }
const Spel SPEL_POLITIE = { begin, stop, stap, NULL, scherm, plek, NULL, NULL, NULL, NULL, NULL };
