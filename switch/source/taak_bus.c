// Een buslijn rijden: over de echte route, langs de echte haltes, met mensen die in- en uitstappen.
#include "taakdeel.h"
#include "grond.h"
#include "kaart.h"
#include "leven.h"
#include "speler.h"
#include "verkeer.h"
#include "wiskunde.h"
#include <stdio.h>

static const Lijn* s_l;
static int s_h, s_i, s_wachten, s_in, s_binnen, s_gemist, s_mee; static float s_deur, s_tijd, s_plan, s_laat, s_route, s_klap; static bool s_open;

static int punt(float s) { int i = 0; while (i < s_l->n - 2 && s_l->p[i + 1][3] < s) i++; return i; }
// waar de voorkant van de bus moet staan; kant: meters rechts van de rijlijn
static void bij_lijn(float s, float kant, float* x, float* z, float* h) {
    const int i = punt(s); const float *a = s_l->p[i], *b = s_l->p[i + 1], t = clampf((s - a[3]) / fmaxf(0.1f, b[3] - a[3]), 0, 1);
    int j = i + 1;      // de punten liggen soms heel dicht op elkaar: de richting over een paar meter nemen
    while (j < s_l->n - 1 && hypotf(s_l->p[j][0] - a[0], s_l->p[j][2] - a[2]) < 6) j++;
    *h = atan2f(-(s_l->p[j][2] - a[2]), s_l->p[j][0] - a[0]);
    *x = a[0] + (b[0] - a[0]) * t + sinf(*h) * kant; *z = a[2] + (b[2] - a[2]) * t + cosf(*h) * kant;
}
static bool plek(int k, float* x, float* z) { *x = g_kaart.lijn[k].p[0][0]; *z = g_kaart.lijn[k].p[0][2]; return true; }
static void volgende(void) {
    const float van = s_h ? s_l->h[s_h - 1].s : 0;
    s_wachten = s_h + 1 < s_l->hn ? 1 + (int)(kans() * 3.99f) : 0; s_in = 0; s_open = false; s_deur = 0; s_route = 0;
    s_plan += (s_l->h[s_h].s - van) / 7.5f + (s_h ? 16 : 8);
}
static void begin(int k) {
    s_l = &g_kaart.lijn[k];
    s_h = s_i = s_binnen = s_gemist = s_mee = 0; s_tijd = s_plan = s_laat = s_klap = 0;
    float x, z, h;
    bij_lijn(0, 0, &x, &z, &h);
    in_wagen("bus", 0.8f, 0.42f, 0.004f, x, z, h);
    volgende();
    zeg(6, "Stop bij de halte en druk op A voor de deuren");
}
static void stop(void) {}
static void klaar(void) {
    const int goed = s_l->hn - s_gemist;
    uitslag("Eindhalte", "Lijn %s naar %s\n%d van %d haltes\n%d reizigers\n%s", s_l->nr, s_l->naar, goed, s_l->hn, s_mee, s_laat < 60 ? "Mooi op tijd" : s_klap > 12 ? "Er is flink gebotst" : "Een beetje te laat");
}
static void stap(const Invoer* k, float dt) {
    s_tijd += dt;
    float x, z, h;
    const Halte* H = &s_l->h[s_h];
    bij_lijn(H->s, 0, &x, &z, &h);
    // hoe ver we langs de lijn zijn
    float b = 1e9f; int bi = s_i;
    for (int i = s_i > 20 ? s_i - 20 : 0; i < s_l->n && i < s_i + 160; i++) { const float d = hypotf(s_l->p[i][0] - g_ik.x, s_l->p[i][2] - g_ik.z); if (d < b) { b = d; bi = i; } }
    if (b < 40) s_i = bi;
    const float nog = H->s - s_l->p[s_i][3];
    if ((s_route -= dt) <= 0) {
        s_route = 1;
        float R[600][2]; int n = 0;
        for (int i = s_i; i < s_l->n && n < 599 && s_l->p[i][3] < H->s; i++) if (!n || hypotf(R[n - 1][0] - s_l->p[i][0], R[n - 1][1] - s_l->p[i][2]) > 3) { R[n][0] = s_l->p[i][0]; R[n++][1] = s_l->p[i][2]; }
        R[n][0] = x; R[n++][1] = z;
        doel_pad(R, n, true);
    }
    if (g_ik.klap > 2) s_klap += g_ik.klap;
    zeg_kop("%s", H->naam);
    const float laat = s_tijd - s_plan;
    char t[48];
    if (laat < 45) snprintf(t, sizeof(t), "op tijd"); else snprintf(t, sizeof(t), "%d min te laat", (int)(laat / 60 + 0.7f));
    zeg_onder("Lijn %s   halte %d van %d   %d m   %s", s_l->nr, s_h + 1, s_l->hn, (int)(fmaxf(0, nog) / 10) * 10, t);
    const bool hier = staat_bij(x, z, 14);
    if (!s_open) {
        if (hier) { zeg(0.2f, "A deuren open"); if (k->nieuw & K_A) { s_open = true; s_deur = 0; vast_zet(true); const int uit = s_h + 1 == s_l->hn ? s_binnen : (int)(kans() * (float)(s_binnen + 1) * 0.6f); s_binnen -= uit; s_laat = fmaxf(s_laat, laat); if (uit) zeg(2, uit == 1 ? "1 reiziger stapt uit" : "%d reizigers stappen uit", uit); } }
        else if (nog < -45 && s_h + 1 < s_l->hn) { s_gemist++; zeg(3, "Halte %s voorbijgereden", H->naam); s_h++; volgende(); }
        return;
    }
    s_deur += dt;
    if (s_in < s_wachten && s_deur > 1.2f + 0.8f * (float)s_in) { s_in++; s_binnen++; s_mee++; }
    if (s_in < s_wachten || s_deur < 2.5f) return;
    if (s_h + 1 == s_l->hn) { vast_zet(false); klaar(); return; }
    zeg(0.2f, "A deuren dicht en rijden");
    if (k->nieuw & K_A) { vast_zet(false); s_h++; volgende(); }
}
static void teken(void) {
    float x, z, h;
    if (s_h >= s_l->hn) return;
    for (int i = s_in; i < s_wachten; i++) {     // wie nog niet binnen is staat op de stoep
        bij_lijn(s_l->h[s_h].s + 2 - 1.1f * (float)i, 3.4f + 0.5f * (float)(i % 2), &x, &z, &h);
        if (!grond_er(x, z)) return;
        const int wie = (s_h * 5 + i * 3) % g_figuren;
        const MensStand m = { x, grond(x, z, 2 + g_ik.y).h, z, h + PI_F / 2, 1, 0, 0, 0, KLEREN[(s_h + i * 5) % 12], KLEREN[12 + i] };
        leven_mens(wie, H_STA, s_tijd / leven_pas(wie, H_STA) + 0.3f * (float)i, &m);
        leven_schaduw(m.x, m.y, m.z, m.h, 0, 0.2f, 0.21f, 0.5f);
    }
}
static void scherm(void) {
    float x, z, h;
    bij_lijn(s_l->h[s_h].s, 3, &x, &z, &h);
    if (hypotf(x - g_ik.x, z - g_ik.z) < 160 && !s_open) wijzer(x, grond(x, z, g_ik.y + 2).h + 3, z, s_l->h[s_h].naam);
}
const Spel SPEL_BUS = { begin, stop, stap, teken, scherm, plek, NULL, NULL, NULL, NULL, NULL };
