// De ambulance: vijf meldingen. Haal de patiënt op en breng hem voorzichtig naar het ziekenhuis.
#include "taakdeel.h"
#include "grond.h"
#include "kaart.h"
#include "leven.h"
#include "speler.h"
#include "wiskunde.h"
#include <stdio.h>

#define DIENST 5
static const struct { const char *wat, *zegt; bool teer; } M[] = {
    { "Iemand is flauwgevallen", "Alles draait nog een beetje", false }, { "De baby komt", "Het gaat echt beginnen!", true },
    { "Wespensteek", "Die wesp was sneller dan ik", false }, { "Hoofd gestoten", "Welke dag is het ook alweer?", false },
    { "Verkeersongeval", "Au, mijn nek", true }, { "Sportblessure", "Au, mijn enkel", false }, { "Val van het klimrek", "Au, mijn arm", false },
    { "Fietsongeval", "Die stoeprand zag ik niet", false }, { "Zere pols", "Niet aankomen graag", false } };
#define SOORTEN (int)(sizeof(M) / sizeof(M[0]))
enum { HEEN, HELPEN, TERUG, AFGEVEN };
static int s_nr, s_stap, s_wat, s_wie; static float s_x, s_z, s_h, s_zx, s_zz, s_t, s_tijd, s_rust, s_som;

static bool plek(int k, float* x, float* z) {
    (void)k;
    const Punt* q = &g_kaart.ziekenhuis;
    if (q->x < 1e8f) { *x = q->x; *z = q->z; } else { *x = g_ik.x; *z = g_ik.z; }
    return true;
}
static void melding(void) {
    const int oud = s_wat;
    do s_wat = (int)(kans() * ((float)SOORTEN - 0.01f)); while (s_wat == oud);
    // een plek langs een gewone straat, niet te dichtbij en niet te ver
    const float r0 = 280 + 90 * (float)s_nr;
    s_x = g_ik.x; s_z = g_ik.z;
    for (int i = 0; i < 200; i++) {
        const Weg* w = &g_weg[(uint32_t)(kans() * (float)(g_wegen - 1))];
        const WegPunt a = w->p[w->n / 2], b = w->p[w->n / 2 ? w->n / 2 - 1 : 1];
        const float d = hypotf(a.x - g_ik.x, a.z - g_ik.z);
        if (w->k < 3 || w->k > 5 || w->L < 25 || d < r0 * 0.7f || d > r0 * 1.7f || !kaart_straat(a.x, a.z)[0]) continue;
        float R[600][2];
        if (weg_zoek(g_ik.x, g_ik.z, a.x, a.z, R, 600) < 2) continue;
        s_h = atan2f(-(a.z - b.z), a.x - b.x); s_x = a.x; s_z = a.z;
        break;
    }
    s_stap = HEEN; s_wie = (int)(kans() * 6.9f); s_t = 0;
    doel_zet(s_x, s_z, "patiënt");
    zeg(4, "%s op de %s", M[s_wat].wat, kaart_straat(s_x, s_z));
}
static void begin(int k) {
    (void)k;
    float y, h;
    s_nr = 0; s_wat = -1; s_tijd = s_som = 0; s_rust = 100;
    s_zx = g_ik.x; s_zz = g_ik.z;
    if (!weg_bij(g_ik.x, g_ik.z, 300, W_AUTO, NULL, NULL, &s_zx, &y, &s_zz, &h)) h = 0;
    in_wagen("ambu", 0.86f, 0.66f, 0.02f, s_zx, s_zz, h);
    melding();
}
static void stop(void) {}
static void stap(const Invoer* k, float dt) {
    (void)k;
    s_tijd += dt; s_t += dt;
    zeg_kop("%s", s_stap == HEEN ? M[s_wat].wat : s_stap == HELPEN ? "Patiënt helpen" : s_stap == TERUG ? "Naar het ziekenhuis" : "Patiënt overdragen");
    if (s_stap >= TERUG) zeg_onder("Melding %d van %d   Rustig rijden: %d", s_nr + 1, DIENST, (int)s_rust); else zeg_onder("Melding %d van %d   X sirene", s_nr + 1, DIENST);
    if (s_stap == HEEN) {
        if (staat_bij(s_x, s_z, 13)) { s_stap = HELPEN; s_t = 0; vast_zet(true); doel_weg(); zeg(3, "%s", M[s_wat].zegt); }
        else if (hypotf(g_ik.x - s_x, g_ik.z - s_z) < 13) zeg(0.2f, "Stop hier");
    } else if (s_stap == HELPEN) {
        balk(s_t / 4);
        if (s_t > 4) { balk(-1); vast_zet(false); s_stap = TERUG; s_rust = 100; doel_zet(s_zx, s_zz, "ziekenhuis"); zeg(3, "Rijd voorzichtig, de patiënt ligt achterin"); }
    } else if (s_stap == TERUG) {
        if (g_ik.klap > 1.5f) s_rust = fmaxf(0, s_rust - g_ik.klap * (M[s_wat].teer ? 3.2f : 2));
        if (staat_bij(s_zx, s_zz, 14)) { s_stap = AFGEVEN; s_t = 0; vast_zet(true); doel_weg(); }
        else if (hypotf(g_ik.x - s_zx, g_ik.z - s_zz) < 14) zeg(0.2f, "Stop hier");
    } else {
        balk(s_t / 2.5f);
        if (s_t < 2.5f) return;
        balk(-1); vast_zet(false); s_som += s_rust;
        if (++s_nr < DIENST) { melding(); return; }
        char t[16]; klok(s_tijd, t);
        uitslag("Dienst klaar", "%d patiënten geholpen\nRustig gereden: %d van de 100\nTijd %s", DIENST, (int)(s_som / DIENST + 0.5f), t);
    }
}
static void teken(void) {
    if (s_stap > HELPEN || (s_stap == HELPEN && s_t > 3)) return;
    const float x = s_x + sinf(s_h) * 4, z = s_z + cosf(s_h) * 4;
    if (!grond_er(x, z)) return;
    const float y = grond(x, z, 4).h;
    const MensStand m = { x, y, z, s_h - PI_F / 2, 1, 0, 0, 0, NULL, NULL };
    leven_mens(s_wie, H_STA, s_tijd / leven_pas(s_wie, H_STA), &m);
    leven_schaduw(x, y, z, 0, 0, 0.2f, 0.21f, 0.5f);
}
static void scherm(void) {
    if (s_stap == HEEN && hypotf(g_ik.x - s_x, g_ik.z - s_z) < 220) wijzer(s_x + sinf(s_h) * 4, g_ik.y + 2.6f, s_z + cosf(s_h) * 4, "Patiënt");
    if (s_stap == TERUG && hypotf(g_ik.x - s_zx, g_ik.z - s_zz) < 220) wijzer(s_zx, g_ik.y + 3, s_zz, "Hier stoppen");
}
const Spel SPEL_AMBULANCE = { begin, stop, stap, teken, scherm, plek, NULL, NULL, NULL, NULL, NULL };
