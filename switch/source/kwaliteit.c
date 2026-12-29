#include "kwaliteit.h"
#include <string.h>
#include <time.h>

// Het scherm ververst 60 keer per seconde. 40 beelden per seconde is 25 ms per beeld; er wordt al ingegrepen als het
// gemiddeld boven de 19,5 ms komt, dus ruim daarvoor.
#define TE_ZWAAR 19.5f
#define VEEL_TE_ZWAAR 24.0f
#define RUIMTE 11.5f   // zo weinig mag een heel beeld kosten voordat er een trap bij mag

static const struct { float zicht, schaal; } TRAP[TRAPPEN] = {
    {520, 1.0f}, {440, 1.0f}, {380, 0.85f}, {320, 0.75f}, {260, 0.67f}, {200, 0.6f},
};
static int s_trap = 0, s_rust = 0, s_teller = 0, s_zwaar = 0;
static float s_gem = 16.7f, s_zicht = 520.0f, s_vol = 99.0f, s_ruim = 0.0f, s_sinds = 0.0f;
static float s_wacht[TRAPPEN];     // hoe lang het ruim moet zijn voordat deze trap weer geprobeerd wordt
static float s_werk;

double tijd_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (double)t.tv_sec * 1000.0 + (double)t.tv_nsec / 1e6;
}

// ---- meten ----
#define VAKJES 400                 // van een kwart milliseconde
static unsigned s_vak[VAKJES + 1];
static double s_som, s_dsom[DEEL_AANTAL];
static float s_dmeest[DEEL_AANTAL];
static int s_n, s_onder, s_laagst;

void meting_nul(void) {
    memset(s_vak, 0, sizeof(s_vak));
    memset(s_dsom, 0, sizeof(s_dsom));
    memset(s_dmeest, 0, sizeof(s_dmeest));
    s_som = 0; s_n = 0; s_onder = 0; s_laagst = s_trap;
}
Meetstand meting(void) {
    Meetstand m = {0};
    if (!s_n) return m;
    m.beelden = s_n;
    m.fps = (float)(1000.0 * s_n / s_som);
    m.onder40 = (float)s_onder / (float)s_n;
    int rest = s_n / 100, i = VAKJES;
    while (i > 0 && (rest -= (int)s_vak[i]) >= 0) i--;
    m.laagste = 1000.0f / ((float)(i + 1) * 0.25f);
    if (m.laagste > m.fps) m.laagste = m.fps;
    for (int d = 0; d < DEEL_AANTAL; d++) { m.deel[d] = (float)(s_dsom[d] / s_n); m.meest[d] = s_dmeest[d]; }
    m.gpu = s_vol;
    m.laagste_trap = s_laagst;
    return m;
}
void kwaliteit_deel(Deeltijd d, float ms) {
    s_dsom[d] += ms;
    if (ms > s_dmeest[d]) s_dmeest[d] = ms;
    if (d != DEEL_WISSELEN) s_werk += ms;
}

// ---- bijstellen ----
void kwaliteit_begin(int spelers) {
    // elk beeld erbij tekent de stad nog een keer
    s_trap = spelers > 2 ? 2 : spelers > 1 ? 1 : 0;
    s_zicht = TRAP[s_trap].zicht;
    s_gem = 16.7f; s_vol = 99.0f; s_ruim = 0.0f; s_sinds = 0.0f;
    s_rust = 30; s_zwaar = 0;
    for (int i = 0; i < TRAPPEN; i++) s_wacht[i] = 3.0f;
    meting_nul();
}
static void omlaag(int n) {
    // ging deze trap net pas omhoog, dan duurt het de volgende keer langer voor hij weer geprobeerd wordt
    if (s_sinds < 8.0f && s_wacht[s_trap] < 60.0f) s_wacht[s_trap] *= 2.5f;
    s_trap = s_trap + n >= TRAPPEN ? TRAPPEN - 1 : s_trap + n;
    if (s_trap > s_laagst) s_laagst = s_trap;
    s_rust = 20; s_zwaar = 0; s_ruim = 0.0f; s_vol = 99.0f; s_gem = 16.7f; s_sinds = 0.0f;
}
void kwaliteit_beeld(float ms) {
    s_n++;
    s_som += ms;
    s_onder += ms > 25.5f;
    const int v = (int)(ms * 4.0f);
    s_vak[v < 0 ? 0 : v > VAKJES ? VAKJES : v]++;
    s_teller++;

    const float s = ms * 0.001f, doel = TRAP[s_trap].zicht;
    s_sinds += s;
    // korter zicht mag vlot, verder zicht komt langzaam terug
    if (s_zicht > doel) { s_zicht -= 160.0f * s; if (s_zicht < doel) s_zicht = doel; }
    if (s_zicht < doel) { s_zicht += 25.0f * s; if (s_zicht > doel) s_zicht = doel; }

    const float werk = s_werk;
    s_werk = 0.0f;
    if (s_rust > 0) { s_rust--; return; }
    // één los traag beeld (de SD-kaart, het systeem) is geen reden om iets weg te laten
    s_gem += ((ms > 34.0f ? 34.0f : ms) - s_gem) * 0.15f;
    s_zwaar = s_gem > TE_ZWAAR ? s_zwaar + 1 : 0;
    if (s_zwaar > 8 && s_trap < TRAPPEN - 1) { omlaag(s_gem > VEEL_TE_ZWAAR ? 2 : 1); return; }
    if (s_trap == 0 || s_zicht < doel) return;
    s_ruim = s_gem < 17.6f && s_vol < RUIMTE && werk < RUIMTE ? s_ruim + s : 0.0f;
    if (s_ruim > s_wacht[s_trap - 1]) { s_trap--; s_ruim = 0.0f; s_vol = 99.0f; s_rust = 10; s_sinds = 0.0f; }
}
bool kwaliteit_wil_wachten(void) { return s_trap > 0 && s_rust == 0 && s_teller % 24 == 0; }
void kwaliteit_gewacht(float ms) { s_vol = s_vol > 90.0f ? ms : s_vol + (ms - s_vol) * 0.4f; }
int kwaliteit_trap(void) { return s_trap; }
float kwaliteit_zicht(void) { return s_zicht; }
float kwaliteit_schaal(void) { return TRAP[s_trap].schaal; }
