// Zelf de trein rijden: van het ene station naar het andere, met de cabine voor je neus. Een trein remt veel trager dan een tram.
#include "taakdeel.h"
#include "kaart.h"
#include "leven.h"
#include "schilder.h"
#include "speler.h"
#include "tekenen.h"
#include "trams.h"
#include "treinen.h"
#include "verkeer.h"
#include "wegen.h"
#include "wiskunde.h"
#include <stdio.h>

static const TreinRit* s_r; static const Spoor* s_p;
static int s_h, s_wachten, s_in, s_binnen, s_mee, s_goed; static float s_deur, s_tijd, s_route, s_comfort, s_vorig, s_hard, s_mag; static bool s_open, s_ogen;

// de neus stopt zo dat de trein midden langs het perron staat
static float stopt(int h) { const Station* q = &s_p->st[s_r->stop[h]]; return fminf((q->a + q->b) / 2 + g_mijn.lang / 2, s_p->L); }
static const Station* halte(void) { return &s_p->st[s_r->stop[s_h]]; }
static float begint(const TreinRit* r) {
    const Spoor* p = &g_tspoor[r->spoor].s; const Station* q = &p->st[r->stop[0]];
    const float L = trein_lang(r->type, r->n), s = fminf((q->a + q->b) / 2 + L / 2, p->L);
    return r->stops > 1 ? s : fmaxf(L + 14, s - 1500);       // met één station rijd je er eerst een stuk naartoe
}
static bool plek(int k, float* x, float* z) { float q[3]; spoor_plek(&g_tspoor[g_trit[k].spoor].s, begint(&g_trit[k]), q); *x = q[0]; *z = q[2]; return true; }
static void volg(void) {
    const BakStand b = treinstel_kop(g_mijn.type, g_mijn.spoor, g_mijn.s);
    g_ik.x = b.x; g_ik.y = b.y; g_ik.z = b.z; g_ik.h = b.h; g_ik.op = b.op;
    g_ik.v = g_mijn.v; g_ik.vx = cosf(b.h) * g_mijn.v; g_ik.vz = -sinf(b.h) * g_mijn.v; g_ik.gas = fabsf(g_mijn.hendel);
}
static void volgende(void) { s_wachten = s_h + 1 < s_r->stops ? 5 + (int)(kans() * 6.99f) : 0; s_in = 0; s_open = false; s_deur = 0; }
static void begin(int k) {
    s_r = &g_trit[k]; s_p = &g_tspoor[s_r->spoor].s; s_h = 0;
    s_binnen = 24; s_mee = s_goed = 0; s_tijd = s_route = s_vorig = s_hard = 0; s_comfort = 100;
    trein_neem(s_r, begint(s_r));
    const TreinMaat* m = &g_tmaat[s_r->type];
    speler_ander("bus", 27, 7.5f, 2.86f + m->hoog, 8.15f + m->kop / 2 - 10.5f - m->diep);
    s_ogen = g_ik.ogen; g_ik.ogen = true; g_ik.neer = -0.08f;
    volgende(); volg();
    zeg(6, "ZR rijden, ZL remmen, RS van buiten kijken");
}
static void stop(void) { trein_los(); s_r = NULL; g_ik.ogen = s_ogen; speler_uit_ander(); }
static void stap(const Invoer* k, float dt) {
    Trein* t = &g_mijn;
    s_tijd += dt;
    const float eind = stopt(s_h), nog = eind - t->s;
    float mag = trein_mag(t->spoor, t->s + t->v);
    for (float d = 60; d < 260; d += 50) { const float q = trein_mag(t->spoor, t->s + d); mag = fminf(mag, sqrtf(q * q + 1.6f * d)); }
    s_mag = mag;
    float a = -0.02f - 0.0002f * t->v * t->v;
    const uint32_t gas = k->los ? K_A : K_ZR, rem = k->los ? K_B : K_ZL;
    if (!s_open && t->open == 0 && (k->vast & gas)) a = 0.95f * (1 - fminf(1, t->v / 32));
    if (k->vast & rem) a = -1.0f;
    if (k->vast & (k->los ? K_SR : K_B)) a = -2.0f;
    if (t->v > mag + 3) { a = fminf(a, -0.7f); s_comfort -= 2 * dt; zeg(0.3f, "Rustig, hier mag %d", (int)(mag * 3.6f / 10 + 0.5f) * 10); }
    if (s_open) a = -3;
    if (fabsf(a - s_vorig) > 2.5f) s_comfort -= 0.8f;
    s_vorig = a;
    t->hendel += (clampf(a > 0.1f ? a / 0.95f : a < -0.3f ? a / 1.6f : 0, -1, 1) - t->hendel) * (1 - expf(-dt * 8));
    t->v = clampf(t->v + a * dt, 0, 32);
    if (t->v < 0.05f && a < 0) t->v = 0;
    t->s = fminf(t->s + t->v * dt, s_p->L - 0.5f);
    s_hard = fmaxf(s_hard, t->v);
    const float wil = s_open ? (halte()->kant < 0 ? -1.0f : 1.0f) : 0;
    t->open += clampf(wil - t->open, -0.7f * dt, 0.7f * dt);
    volg();
    if ((s_route -= dt) <= 0) {
        s_route = 1.5f;
        float R[400][2], q[3]; int n = 0;
        for (float s = t->s; s < eind && n < 399; s += fmaxf(6, nog / 390)) { spoor_plek(s_p, s, q); R[n][0] = q[0]; R[n++][1] = q[2]; }
        spoor_plek(s_p, eind, q); R[n][0] = q[0]; R[n++][1] = q[2];
        if (n > 1) doel_pad(R, n, true); else doel_weg();
    }
    zeg_kop("%s", halte()->naam);
    // in de cabine staan de afstand en de snelheid al op de schermen
    if (g_ik.ogen) zeg_onder("%s   station %d van %d", s_r->naam, s_h + 1, s_r->stops);
    else zeg_onder("%s   station %d van %d   %d m   hier mag %d", s_r->naam, s_h + 1, s_r->stops, (int)(fmaxf(0, nog) / 10) * 10, (int)(fminf(mag, 28) * 3.6f / 10) * 10);
    if (!s_open) {
        const float ruim = fmaxf(8, (halte()->b - halte()->a - t->lang) / 2 + 6);       // zolang alle deuren maar langs het perron staan
        if (nog < -ruim) { uitslag("Voorbij het perron", "Je reed door station %s heen.\nEen trein heeft een lange remweg:\nbegin op tijd.", halte()->naam); return; }
        if (nog < t->v * t->v / 1.6f + 60 && t->v > 8) zeg(0.2f, "Remmen");
        if (fabsf(nog) > ruim || t->v > 0.1f) return;
        zeg(0.2f, "A deuren open");
        if (!(k->nieuw & K_A)) return;
        s_open = true; s_deur = 0; s_goed++;
        const int uit = s_h + 1 == s_r->stops ? s_binnen : s_h ? (int)(kans() * (float)s_binnen * 0.5f) : 0;
        s_binnen -= uit;
        if (fabsf(nog) < 2 && (s_h || s_r->stops == 1)) zeg(2.5f, "Precies goed gestopt"); else if (uit) zeg(2, "%d reizigers stappen uit", uit);
        return;
    }
    s_deur += dt;
    if (s_in < s_wachten && s_deur > 2 + 0.4f * (float)s_in) { s_in++; s_binnen++; s_mee++; }
    if (s_in < s_wachten || s_deur < 4) return;
    if (s_h + 1 == s_r->stops) {
        uitslag("Aangekomen", "%s\nStation %s\nHoogste snelheid %d km/u\n%s", s_r->naam, halte()->naam, (int)(s_hard * 3.6f + 0.5f), s_comfort < 70 ? "Wel een beetje schokkerig" : "Rustig gereden");
        return;
    }
    zeg(0.2f, "A deuren dicht en rijden");
    if (k->nieuw & K_A) { s_h++; volgende(); }
}
static void teken(void) {
    if (!s_r) return;
    const Station* H = halte();
    const TreinSpoor* t = &g_tspoor[s_r->spoor];
    for (int i = s_in; i < s_wachten; i++) {
        float q[4];
        spoor_opzij(&t->s, stopt(s_h) - 12 - 8.1f * (float)i, H->kant * (H->w0 + 1.2f + 0.5f * (float)(i % 3)), q);
        const int wie = (s_h * 5 + i * 3) % g_figuren;
        const MensStand m = { q[0], q[1] + 0.84f, q[2], q[3] + H->kant * PI_F / 2 + 0.3f * sinf((float)i), 1, 0, 0, 0, KLEREN[(s_h + i * 5) % 12], KLEREN[12 + i % 6] };
        leven_mens(wie, H_STA, s_tijd / leven_pas(wie, H_STA) + 0.3f * (float)i, &m);
        leven_schaduw(m.x, m.y, m.z, m.h, 0, 0.2f, 0.21f, 0.5f);
    }
}
static void op_scherm(int welk, const char* groot, const char* klein) { float q[3]; if (treinstel_scherm(welk, q)) cabinetekst(q, groot, klein); }
static void schermen(void) {
    char t[16];
    const float nog = fmaxf(0, stopt(s_h) - g_mijn.s);
    if (s_open) op_scherm(-1, "open", "deuren");
    else {
        if (nog >= 1000) snprintf(t, sizeof(t), "%d,%d", (int)(nog / 1000), (int)(nog / 100) % 10);
        else snprintf(t, sizeof(t), "%d", nog < 50 ? (int)nog : (int)(nog / 10) * 10);
        op_scherm(-1, t, nog >= 1000 ? "km tot station" : "m tot station");
    }
    snprintf(t, sizeof(t), "%d", (int)(g_mijn.v * 3.6f + 0.5f));
    op_scherm(0, t, "km/u");
    snprintf(t, sizeof(t), "%d", (int)(fminf(s_mag, 28) * 3.6f / 10) * 10);
    op_scherm(1, t, "hier mag");
}
static void scherm(void) {
    if (!s_r) return;
    float q[4];
    if (g_ik.ogen) schermen();
    if (s_open) return;
    const float nog = stopt(s_h) - g_mijn.s;
    spoor_opzij(s_p, stopt(s_h), halte()->kant * (halte()->w0 + 0.5f), q);
    if (fabsf(nog) < 350 && fabsf(nog) > 9) wijzer(q[0], q[1] + 4, q[2], halte()->naam);
}
const Spel SPEL_TREIN = { begin, stop, stap, teken, scherm, plek, NULL, NULL, NULL, NULL, NULL };
