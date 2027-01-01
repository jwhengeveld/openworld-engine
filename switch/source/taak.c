// Zie taak.h en taakdeel.h.
#include "taakdeel.h"
#include "grond.h"
#include "kaart.h"
#include "leven.h"
#include "rijtuig.h"
#include "schilder.h"
#include "speler.h"
#include "tekenen.h"
#include "treinstel.h"
#include "wiskunde.h"
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define WIT RGB(0xffffff)
#define DONKER ((Kleur){ 0.03f, 0.06f, 0.12f, 0.80f })
#define GEEL RGB(0xffc83d)
TaakSoort g_taak;
static const Spel* const SPEL[TAKEN] = { NULL, &SPEL_RACE, &SPEL_BUS, &SPEL_TRAM, &SPEL_TREIN, &SPEL_AMBULANCE, &SPEL_POLITIE, &SPEL_KART };
static const char* const NAAM[TAKEN] = { "Vrij rondrijden", "Race", "Bus rijden", "Tram rijden", "Trein rijden", "Ambulance", "Politie", "Karten" };
static TaakSoort s_straks; static int s_keuze;
static char s_kop[96], s_onder[128], s_zeg[128], s_titel[64], s_uit[400], s_groot[8]; static float s_zegt, s_balk = -1;
static bool s_vast, s_klaar, s_sirene;

const char* taak_naam(TaakSoort s) { return NAAM[s]; }
static int lijn_nr(int i) { for (int q = 0; q < g_kaart.lijnen; q++) if (g_kaart.lijn[q].soort == 0 && i-- == 0) return q; return 0; }
int taak_keuzes(TaakSoort s) {
    if (s == T_GEEN) return 1;
    if (!kaart_er()) return 0;
    if (s == T_RACE) return g_kaart.races;
    if (s == T_TRAM) return g_sporen;
    if (s == T_TREIN) return g_tritten;
    if (s == T_KART) return g_kaart.karts;
    if (s == T_BUS) { int n = 0; for (int i = 0; i < g_kaart.lijnen; i++) n += g_kaart.lijn[i].soort == 0; return wagen_nr("bus") < 0 ? 0 : n; }
    if (s == T_AMBULANCE) return wagen_nr("ambu") >= 0;
    return wagen_nr("gran") >= 0;
}
void taak_keus(TaakSoort s, int i, char* uit, size_t n) {
    if (s == T_RACE) snprintf(uit, n, "%s", g_kaart.race[i].naam);
    else if (s == T_KART) snprintf(uit, n, "%s", g_kaart.kart[i].naam);
    else if (s == T_TRAM) snprintf(uit, n, "%s  %s", g_spoor[i].nr, g_spoor[i].naar);
    else if (s == T_TREIN) snprintf(uit, n, "%s", g_trit[i].naam);
    else if (s == T_BUS) { const Lijn* l = &g_kaart.lijn[lijn_nr(i)]; snprintf(uit, n, "%s  %s", l->nr, l->naar); }
    else snprintf(uit, n, "%s", NAAM[s]);
}
bool taak_kies(TaakSoort s, int i, float* x, float* z) {
    if (s == T_BUS) i = lijn_nr(i);
    if (s == T_GEEN || !SPEL[s]->plek(i, x, z)) return false;
    s_straks = s; s_keuze = i;
    return true;
}
void taak_begin(void) {
    if (s_straks == T_GEEN) return;
    taak_stop();
    g_taak = s_straks; s_straks = T_GEEN;
    s_kop[0] = s_onder[0] = s_zeg[0] = s_groot[0] = 0; s_balk = -1; s_vast = s_klaar = false; s_zegt = 0;
    s_sirene = g_taak == T_AMBULANCE || g_taak == T_POLITIE;
    SPEL[g_taak]->begin(s_keuze);
}
void taak_stop(void) {
    if (g_taak == T_GEEN) return;
    SPEL[g_taak]->stop();
    doel_weg();
    g_ik.licht = 0; g_ik.dienst = false;
    g_taak = T_GEEN; s_klaar = s_vast = s_sirene = false;
}
void taak_stap(const Invoer* k, float dt) {
    if (g_taak == T_GEEN) return;
    if (s_klaar) { if (k->nieuw & (K_A | K_B)) taak_stop(); return; }
    s_zegt -= dt; s_groot[0] = 0;
    if ((g_taak == T_AMBULANCE || g_taak == T_POLITIE) && (k->nieuw & K_X)) s_sirene = !s_sirene;
    SPEL[g_taak]->stap(k, dt);
    g_ik.licht = s_sirene && !s_klaar ? 8 : 0;
}
void taak_stap_allen(const Invoer in[MAX_SPELERS], float dt) {
    if (g_taak == T_GEEN) return;
    if (s_klaar) {
        for (int i = 0; i < MAX_SPELERS; i++) {
            if (in[i].nieuw & (K_A | K_B)) { taak_stop(); return; }
        }
        return;
    }
    s_zegt -= dt; s_groot[0] = 0;
    if (SPEL[g_taak]->stap_allen) SPEL[g_taak]->stap_allen(in, dt);
    else {
        const Invoer* k = &in[0];
        for (int i = 0; i < MAX_SPELERS; i++) if (in[i].vast || in[i].nieuw) { k = &in[i]; break; }
        if ((g_taak == T_AMBULANCE || g_taak == T_POLITIE) && (k->nieuw & K_X)) s_sirene = !s_sirene;
        SPEL[g_taak]->stap(k, dt);
    }
    g_ik.licht = s_sirene && !s_klaar ? 8 : 0;
}
int taak_schermen(void) {
    if (g_taak == T_GEEN || !SPEL[g_taak]->schermen) return 1;
    const int n = SPEL[g_taak]->schermen();
    return n < 1 ? 1 : n > MAX_SPELERS ? MAX_SPELERS : n;
}
bool taak_kijk(int speler, void* kijk_uit, float dt) {
    return g_taak != T_GEEN && SPEL[g_taak]->kijk && SPEL[g_taak]->kijk(speler, kijk_uit, dt);
}
void taak_teken_voor(int speler) {
    if (g_taak == T_GEEN) return;
    if (SPEL[g_taak]->teken_voor) SPEL[g_taak]->teken_voor(speler);
    else if (SPEL[g_taak]->teken) SPEL[g_taak]->teken();
}
void taak_vakken_focus(int beeld, float* x, float* z, float* vx, float* vz) {
    if (g_taak != T_GEEN && SPEL[g_taak]->focus) { SPEL[g_taak]->focus(beeld, x, z, vx, vz); return; }
    *x = g_ik.x; *z = g_ik.z; *vx = g_ik.vx; *vz = g_ik.vz;
}
bool taak_houdt(void) { return g_taak != T_GEEN && (s_vast || s_klaar); }
bool taak_klaar(void) { return g_taak != T_GEEN && s_klaar; }
bool taak_sirene(void) { return g_taak != T_GEEN && s_sirene && !s_klaar && g_ik.stand == S_AUTO; }
float taak_druk(void) { return g_taak == T_RACE ? 0.25f : g_taak == T_POLITIE ? 0.6f : g_taak == T_BUS ? 0.7f : g_taak == T_KART ? 0 : 1; }
void taak_teken(void) { if (g_taak != T_GEEN && SPEL[g_taak]->teken) SPEL[g_taak]->teken(); }

// ---- teksten
#define VUL(b) do { va_list a; va_start(a, f); vsnprintf(b, sizeof(b), f, a); va_end(a); } while (0)
bool taak_meter(void) { return (g_taak == T_TREIN || g_taak == T_TRAM) && g_ik.ogen; }
void cabinetekst(const float q[3], const char* groot, const char* klein) {
    float a, b;
    if (!schilder_plek(q[0], q[1], q[2], &a, &b)) return;
    ui_tekst(a - ui_breedte(5, groot) / 2, b - 20, 5, RGB(0xe8f0f2), groot);
    ui_tekst(a - ui_breedte(2, klein) / 2, b + 22, 2, RGB(0x8fa3ad), klein);
}
void zeg_kop(const char* f, ...) { VUL(s_kop); }
void zeg_onder(const char* f, ...) { VUL(s_onder); }
void zeg(float tellen, const char* f, ...) { VUL(s_zeg); s_zegt = tellen; }
void uitslag(const char* titel, const char* f, ...) { VUL(s_uit); snprintf(s_titel, sizeof(s_titel), "%s", titel); s_klaar = true; }
void groot_midden(const char* t) { snprintf(s_groot, sizeof(s_groot), "%s", t); }
void balk(float deel) { s_balk = deel; }
void vast_zet(bool vast) { s_vast = vast; }
void klok(float t, char uit[16]) { const int s = (int)t % 6000; snprintf(uit, 16, "%d:%02d", s / 60, s % 60); }
void wijzer(float x, float y, float z, const char* t) {
    float a, b;
    if (!schilder_plek(x, y, z, &a, &b) || a < 60 || a > 1220 || b < 90) return;
    b = fminf(b, 560);
    const float w = ui_breedte(2, t) + 20;
    ui_rect(a - w / 2, b - 46, w, 26, DONKER); ui_tekst(a - w / 2 + 10, b - 40, 2, WIT, t);
    ui_driehoek(a - 9, b - 20, a + 9, b - 20, a, b - 6, DONKER);
}
void taak_scherm(void) {
    if (g_taak == T_GEEN) return;
    if (s_klaar) {
        ui_rect(0, 0, 1280, 720, (Kleur){ 0.02f, 0.05f, 0.12f, 0.78f });
        ui_afgerond(256, 118, 768, 494, 22, (Kleur){ 0.05f, 0.14f, 0.32f, 0.96f });
        ui_kader(256, 118, 768, 494, 22, 2.5f, GEEL);
        ui_tekst(312, 160, 6, WIT, s_titel);
        ui_rect(312, 218, 64, 4, GEEL);
        float y = 256;
        for (const char* p = s_uit; *p;) {
            char r[128]; const size_t n = strcspn(p, "\n");
            snprintf(r, sizeof(r), "%.*s", (int)n, p);
            ui_tekst(312, y, 3, WIT, r);
            y += 42; p += n; if (*p) p++;
        }
        ui_pil(312, 536, 280, 48, GEEL);
        ui_tekst(344, 550, 3, RGB(0x05132E), "A verder rijden");
        return;
    }
    const float b = fmaxf(ui_breedte(3, s_kop), ui_breedte(2, s_onder)) + 40, h = s_balk >= 0 ? 94 : 76;
    if (s_kop[0]) {
        ui_afgerond(28, 24, b, h, 14, DONKER);
        ui_kader(28, 24, b, h, 14, 1.5f, (Kleur){ 1, 1, 1, 0.18f });
        ui_tekst(48, 39, 3, WIT, s_kop); ui_tekst(48, 71, 2, (Kleur){ 1, 1, 1, 0.82f }, s_onder);
        if (s_balk >= 0) { ui_pil(48, 100, b - 40, 8, (Kleur){ 1, 1, 1, 0.20f }); ui_pil(48, 100, fmaxf(8, (b - 40) * clampf(s_balk, 0, 1)), 8, GEEL); }
    }
    if (s_groot[0]) ui_tekst(640 - ui_breedte(16, s_groot) / 2, 210, 16, GEEL, s_groot);
    const float y = g_ik.ogen && (g_taak == T_TRAM || g_taak == T_TREIN) ? 420 : 590;        // in de cabine boven de tafel
    if (s_zegt > 0) { const float w = ui_breedte(3, s_zeg) + 48; ui_pil(640 - w / 2, y, w, 46, DONKER); ui_kader(640 - w / 2, y, w, 46, 23, 1.5f, (Kleur){ 1, 1, 1, 0.18f }); ui_tekst(640 - w / 2 + 24, y + 14, 3, WIT, s_zeg); }
    SPEL[g_taak]->scherm();
}

// ---- auto's en paden
void in_wagen(const char* naam, float r, float g, float b, float x, float z, float h) {
    const int nr = wagen_nr(naam);
    const float K[3] = { r, g, b };
    g_ik.x = x; g_ik.z = z; g_ik.h = h; g_ik.y = grond(x, z, 1e9f).h;
    g_ik.vx = g_ik.vz = g_ik.v = g_ik.draai = 0; g_ik.water = false; g_ik.ogen = false;
    speler_auto(nr < 0 ? 0 : nr, K);
}
bool staat_bij(float x, float z, float r) { return hypotf(g_ik.x - x, g_ik.z - z) < r && fabsf(g_ik.v) < 0.6f; }
void pad_weg(Pad* d) { free(d->p); free(d->h); free(d->v); memset(d, 0, sizeof(*d)); }
bool pad_maak(Pad* d, const float* wp, int n, bool rond) {
    enum { RUW = 12000 };
    float (*q)[2] = malloc(RUW * sizeof(*q)), (*w)[2] = malloc(1500 * sizeof(*w));
    int m = 0;
    memset(d, 0, sizeof(*d));
    for (int i = 0; q && w && i + 1 < n; i++) {
        const float *a = wp + i * 2, *b = a + 2, recht = hypotf(b[0] - a[0], b[1] - a[1]);
        int k = weg_zoek(a[0], a[1], b[0], b[1], w, 1500);
        float L = 0;
        for (int j = 1; j < k; j++) L += hypotf(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1]);
        if (k < 2 || L > recht * 2.2f + 120) { memcpy(w[0], a, 8); memcpy(w[1], b, 8); k = 2; }   // geen gewone weg: dan recht
        for (int j = 0; j < k && m < RUW; j++) if (!m || hypotf(w[j][0] - q[m - 1][0], w[j][1] - q[m - 1][1]) > 0.5f) memcpy(q[m++], w[j], 8);
    }
    free(w);
    float L = 0;
    for (int i = 1; i < m; i++) L += hypotf(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    d->n = (int)(L / PAD_STAP); d->rond = rond;
    if (m < 2 || d->n < 10) { free(q); d->n = 0; return false; }
    d->p = malloc((size_t)d->n * 8); d->h = malloc((size_t)d->n * 4); d->v = malloc((size_t)d->n * 4);
    float s = 0; int j = 1;
    for (int i = 0; i < d->n; i++) {
        const float wil = (float)i * PAD_STAP;
        float l = hypotf(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]);
        while (s + l < wil && j < m - 1) { s += l; j++; l = hypotf(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]); }
        const float t = clampf((wil - s) / fmaxf(l, 0.01f), 0, 1);
        d->p[i][0] = q[j - 1][0] + (q[j][0] - q[j - 1][0]) * t; d->p[i][1] = q[j - 1][1] + (q[j][1] - q[j - 1][1]) * t;
    }
    free(q);
#define P(i) d->p[rond ? ((i) + d->n) % d->n : (i) < 0 ? 0 : (i) >= d->n ? d->n - 1 : (i)]
    // hoeken rond maken: elk punt een beetje naar zijn buren
    for (int r = 0; r < 3; r++) for (int i = rond ? 0 : 1; i < d->n - !rond; i++) for (int c = 0; c < 2; c++) P(i)[c] = P(i)[c] * 0.5f + (P(i - 1)[c] + P(i + 1)[c]) * 0.25f;
    for (int i = 0; i < d->n; i++) d->h[i] = atan2f(-(P(i + 1)[1] - P(i - 1)[1]), P(i + 1)[0] - P(i - 1)[0]);
    for (int i = 0; i < d->n; i++) {
        const int a = i > 1 ? i - 2 : rond ? d->n + i - 2 : 0, b = i + 2 < d->n ? i + 2 : rond ? i + 2 - d->n : d->n - 1;
        d->v[i] = clampf(sqrtf(6.0f * 4 * PAD_STAP / fmaxf(0.001f, fabsf(remainderf(d->h[b] - d->h[a], 2 * PI_F)))), 5, 33);
    }
    // op tijd remmen
    for (int r = 0; r < 2; r++) for (int i = d->n - 1; i-- > (rond ? -d->n : 0);) {
        const int a = (i + d->n) % d->n, b = (a + 1) % d->n;
        if (b || rond) d->v[a] = fminf(d->v[a], sqrtf(d->v[b] * d->v[b] + 2 * 6 * PAD_STAP));
        if (i < 0 && !rond) break;
    }
#undef P
    return true;
}
void pad_op(const Pad* d, float s, float opzij, float* x, float* z, float* h, float* v) {
    float f = s / PAD_STAP;
    if (d->rond) f -= floorf(f / (float)d->n) * (float)d->n; else f = clampf(f, 0, (float)d->n - 1.01f);
    const int i = (int)f % d->n, j = d->rond ? (i + 1) % d->n : i + 1 < d->n ? i + 1 : i;
    const float t = f - floorf(f);
    *h = d->h[i] + remainderf(d->h[j] - d->h[i], 2 * PI_F) * t;
    *x = d->p[i][0] + (d->p[j][0] - d->p[i][0]) * t + sinf(*h) * opzij;
    *z = d->p[i][1] + (d->p[j][1] - d->p[i][1]) * t + cosf(*h) * opzij;
    if (v) *v = d->v[i];
}
int pad_bij(const Pad* d, int i, float x, float z, float* ver) {
    int b = i; *ver = 1e9f;
    for (int k = -8; k < 40; k++) {
        int j = i + k;
        if (d->rond) j = (j + d->n) % d->n; else if (j < 0 || j >= d->n) continue;
        const float a = hypotf(d->p[j][0] - x, d->p[j][1] - z);
        if (a < *ver) { *ver = a; b = j; }
    }
    return b;
}
