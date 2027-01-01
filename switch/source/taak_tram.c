// Zelf de tram rijden: optrekken, op tijd remmen, netjes bij het perron stoppen en de deuren open.
#include "taakdeel.h"
#include "kaart.h"
#include "leven.h"
#include "rijtuig.h"
#include "speler.h"
#include "trams.h"
#include "verkeer.h"
#include "wegen.h"
#include "wiskunde.h"
#include <stdio.h>

static Tram* s_t; static int s_k, s_h, s_eerste, s_wachten, s_in, s_binnen, s_mee, s_goed, s_gemist; static float s_deur, s_tijd, s_plan, s_laat, s_route, s_comfort, s_vorig; static bool s_open, s_ogen;

static int eerste(int k) {      // de eerste halte waar de hele tram in de stad past
    const Spoor* p = &g_spoor[k];
    for (int i = 0; i < p->sn - 1; i++) if (p->st[i].s > TRAM_L + 1) return i;
    return 0;
}
static bool plek(int k, float* x, float* z) { float p[3]; spoor_plek(&g_spoor[k], g_spoor[k].st[eerste(k)].s, p); *x = p[0]; *z = p[2]; return true; }
static void volg(void) {        // de speler zit voorin; de stad, het verkeer en de kaart kijken naar hem
    g_ik.x = s_t->m[0].x; g_ik.y = s_t->m[0].y; g_ik.z = s_t->m[0].z; g_ik.h = s_t->m[0].h; g_ik.op = s_t->m[0].op;
    g_ik.v = s_t->v; g_ik.vx = cosf(g_ik.h) * s_t->v; g_ik.vz = -sinf(g_ik.h) * s_t->v; g_ik.gas = fabsf(s_t->hendel);
}
static void volgende(void) {
    const Spoor* p = &g_spoor[s_k];
    s_plan += s_h > s_eerste ? (p->st[s_h].s - p->st[s_h - 1].s) / 9.5f + 24 : 0;
    s_wachten = s_h + 1 < p->sn ? 2 + (int)(kans() * 5.99f) : 0; s_in = 0; s_open = false; s_deur = 0;
}
static void begin(int k) {
    s_k = k; s_h = s_eerste = eerste(k);
    s_binnen = 3; s_mee = s_goed = s_gemist = 0; s_tijd = s_plan = s_laat = s_route = s_vorig = 0; s_comfort = 100;
    s_t = tram_neem(k, g_spoor[k].st[s_h].s);
    s_t->laatst = s_h - 1; s_t->kant = g_spoor[k].st[s_h].kant;
    speler_ander("bus", 21, 5.2f, 1.72f, 2.02f);
    s_ogen = g_ik.ogen; g_ik.ogen = true; g_ik.neer = -0.1f;
    volgende(); volg();
    zeg(6, "ZR rijden, ZL remmen, RS van buiten kijken");
}
static void stop(void) { tram_los(); s_t = NULL; g_ik.ogen = s_ogen; speler_uit_ander(); }
static void stap(const Invoer* k, float dt) {
    const Spoor* p = &g_spoor[s_k]; const Station* H = &p->st[s_h];
    s_tijd += dt;
    const float nog = H->s - s_t->s, mag = tram_mag(s_k, s_t->s + s_t->v * 1.5f);
    // het rijden: hij rolt lang door, en remt vanzelf voor een tram die ervoor staat
    float a = -0.035f - 0.0009f * s_t->v * s_t->v;
    const uint32_t gas = k->los ? K_A : K_ZR, rem = k->los ? K_B : K_ZL;
    if (!s_open && s_t->open <= 0 && (k->vast & gas)) a = 1.15f * (1 - fminf(1, s_t->v / 19));
    if (k->vast & rem) a = -1.5f;
    if (k->vast & (k->los ? K_SR : K_B)) a = -2.6f;
    if (s_t->v > sqrtf(2.4f * fmaxf(0, s_t->vrij - 8))) { a = -2.6f; zeg(0.3f, "Er staat een tram voor je"); }
    if (s_t->v > mag + 2.5f) { a = fminf(a, -0.8f); s_comfort -= 3 * dt; zeg(0.3f, "Rustig, hier mag %d", (int)(mag * 3.6f / 5 + 0.5f) * 5); }
    if (s_open) a = -3;
    if (fabsf(a - s_vorig) > 3) s_comfort -= 0.6f;
    s_vorig = a;
    s_t->hendel += (clampf(a > 0.2f ? a / 1.15f : a < -0.2f ? a / 2.6f : 0, -1, 1) - s_t->hendel) * (1 - expf(-dt * 10));
    s_t->v = clampf(s_t->v + a * dt, 0, 19.4f);
    if (s_t->v < 0.05f && a < 0) s_t->v = 0;
    s_t->s = fminf(s_t->s + s_t->v * dt, p->L - 0.5f);
    s_t->opening = s_open;
    volg();
    if ((s_route -= dt) <= 0) {
        s_route = 1.5f;
        float R[400][2], q[3]; int n = 0;
        for (float s = s_t->s; s < H->s && n < 399; s += fmaxf(4, (H->s - s_t->s) / 390)) { spoor_plek(p, s, q); R[n][0] = q[0]; R[n++][1] = q[2]; }
        spoor_plek(p, H->s, q); R[n][0] = q[0]; R[n++][1] = q[2];
        if (n > 1) doel_pad(R, n, true); else doel_weg();
    }
    const float laat = s_tijd - s_plan;
    char t[48];
    if (laat < 45) snprintf(t, sizeof(t), "op tijd"); else snprintf(t, sizeof(t), "%d min te laat", (int)(laat / 60 + 0.7f));
    zeg_kop("%s", H->naam);
    if (g_ik.ogen) zeg_onder("Naar %s   halte %d van %d   %s", p->naar, s_h - s_eerste + 1, p->sn - s_eerste, t);   // de rest staat op de schermen in de cabine
    else zeg_onder("Lijn %s   halte %d van %d   %d m   %s", p->nr, s_h - s_eerste + 1, p->sn - s_eerste, (int)(fmaxf(0, nog) / 10) * 10, t);
    if (!s_open) {
        if (nog < -9 && s_h + 1 < p->sn) { s_gemist++; zeg(3, "Halte %s voorbijgereden", H->naam); s_h++; volgende(); return; }
        if (fabsf(nog) > 9 || s_t->v > 0.1f) return;
        zeg(0.2f, "A deuren open");
        if (!(k->nieuw & K_A)) return;
        s_open = true; s_deur = 0; s_t->kant = H->kant; s_t->laatst = s_h; s_laat = fmaxf(s_laat, laat);
        const int uit = s_h + 1 == p->sn ? s_binnen : s_h == s_eerste ? 0 : (int)(kans() * (float)(s_binnen + 1) * 0.6f);
        s_binnen -= uit; s_goed++;
        if (fabsf(nog) < 1.2f && s_h > s_eerste) zeg(2.5f, "Precies goed gestopt"); else if (uit) zeg(2, uit == 1 ? "1 reiziger stapt uit" : "%d reizigers stappen uit", uit);
        return;
    }
    s_deur += dt;
    if (s_in < s_wachten && s_deur > 1.6f + 0.5f * (float)s_in) { s_in++; s_binnen++; s_mee++; }
    if (s_in < s_wachten || s_deur < 3) return;
    if (s_h + 1 == p->sn) {
        uitslag("Eindhalte", "Lijn %s naar %s\n%d van %d haltes\n%d reizigers\n%s", p->nr, p->naar, s_goed, p->sn - s_eerste, s_mee, s_comfort < 70 ? "Wel een beetje schokkerig" : s_laat < 60 ? "Rustig gereden en op tijd" : "Rustig gereden, een beetje te laat");
        return;
    }
    zeg(0.2f, "A deuren dicht en rijden");
    if (k->nieuw & K_A) { s_h++; volgende(); }
}
static void teken(void) {
    if (!s_t) return;
    const Station* H = &g_spoor[s_k].st[s_h];
    for (int i = s_in; i < s_wachten; i++) {
        float q[4];
        spoor_naast(s_k, H->s - 5 - 6.3f * (float)i, H->kant * (H->w0 + 1.1f + 0.4f * (float)(i % 3)), q);
        const int wie = (s_h * 5 + i * 3) % g_figuren;
        const MensStand m = { q[0], q[1] + 0.35f, q[2], q[3] + H->kant * PI_F / 2 + 0.3f * sinf((float)i), 1, 0, 0, 0, KLEREN[(s_h + i * 5) % 12], KLEREN[12 + i % 6] };
        leven_mens(wie, H_STA, s_tijd / leven_pas(wie, H_STA) + 0.3f * (float)i, &m);
        leven_schaduw(m.x, m.y, m.z, m.h, 0, 0.2f, 0.21f, 0.5f);
    }
}
static void op_scherm(int welk, const char* groot, const char* klein) { float q[3]; if (rijtuig_scherm(welk, q)) cabinetekst(q, groot, klein); }
static void schermen(float nog) {
    char t[16];
    op_scherm(-1, g_spoor[s_k].nr, "lijn");
    snprintf(t, sizeof(t), "%d", (int)(s_t->v * 3.6f + 0.5f));
    op_scherm(0, t, "km/u");
    snprintf(t, sizeof(t), "%d", nog < 50 ? (int)fmaxf(0, nog) : (int)(nog / 10) * 10);
    if (s_open) op_scherm(1, "open", "deuren"); else op_scherm(1, t, "m tot halte");
}
static void scherm(void) {
    if (!s_t) return;
    const Station* H = &g_spoor[s_k].st[s_h];
    if (g_ik.ogen) schermen(H->s - s_t->s);
    if (s_open) return;
    float q[4];
    spoor_naast(s_k, H->s, H->kant * (H->w0 + 0.5f), q);
    if (fabsf(H->s - s_t->s) < 220 && fabsf(H->s - s_t->s) > 9) wijzer(q[0], q[1] + 3, q[2], H->naam);
}
const Spel SPEL_TRAM = { begin, stop, stap, teken, scherm, plek, NULL, NULL, NULL, NULL, NULL };
