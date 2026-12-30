#include "bijwerken.h"
#include <stdio.h>
#include <string.h>
#include "overzicht.h"
#include "spelgegevens.h"
#include "starter.h"

#define MEEST (MAX_STEDEN + 2)
static BijDeel s_deel[MEEST];
static int s_n = 0, s_nu = -1;
static bool s_kan_zelf = false, s_mag = false, s_nee = false, s_gezocht = false, s_gelukt = false;
static char s_sd[200], s_wacht[16];

void bijwerken_begin(const char* sd, bool zelf) {
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    s_kan_zelf = zelf;
    s_n = 0; s_nu = -1; s_mag = s_nee = s_gezocht = s_gelukt = false;
    starter_wacht(s_sd, s_wacht);
}
bool bijwerken_kan_zelf(void) { return s_kan_zelf; }
bool bijwerken_zoek(void) {
    if (!net_haal_lijst()) return false;
    s_mag = s_nee = false;
    return true;
}
static void erbij(NetTaak taak, const char* id, const char* naam, const char* versie, uint32_t grootte) {
    if (s_n >= MEEST) return;
    BijDeel* d = &s_deel[s_n++];
    memset(d, 0, sizeof(*d));
    d->taak = taak;
    d->grootte = grootte;
    snprintf(d->id, sizeof(d->id), "%s", id);
    snprintf(d->naam, sizeof(d->naam), "%s", naam);
    snprintf(d->versie, sizeof(d->versie), "%s", versie);
}
static void maak_lijst(void) {
    s_n = 0;
    s_nu = -1;
    // eerst het kleine; het programma als laatste, want dat gaat pas in bij de volgende start
    const Deel* p = &g_overzicht.spel;
    if (p->er && overzicht_past(p->vraagt) && versie_vergelijk(p->versie, g_sg.versie) > 0) erbij(TAAK_SPEL, "", "Spelgegevens", p->versie, p->grootte);
    for (int i = 0; i < g_n_steden; i++) {
        const Stad* s = &g_steden[i];
        if (s->plek != PLEK_GEEN && steden_stand(s) == STAND_NIEUWERE) erbij(TAAK_STAD, s->id, s->naam, s->daar.versie, s->daar.grootte);
    }
    p = &g_overzicht.programma;
    if (s_kan_zelf && p->er && versie_vergelijk(p->versie, VERSIE) > 0 && (!s_wacht[0] || versie_vergelijk(p->versie, s_wacht) > 0) && !starter_slecht(s_sd, p->versie))
        erbij(TAAK_PROGRAMMA, "", "Programma", p->versie, p->grootte);
}
uint32_t bijwerken_samen(void) {
    uint32_t n = 0;
    for (int i = 0; i < s_n; i++) if (s_deel[i].stand == BIJ_WACHT) n += s_deel[i].grootte;
    return n;
}
bool bijwerken_vraagt(void) { return !s_mag && !s_nee && bijwerken_samen() > BIJ_VANZELF_TOT; }
void bijwerken_antwoord(bool ja) { s_mag = ja; s_nee = !ja; }

BijMelding bijwerken_stap(bool vanzelf) {
    const NetStand st = net_stand();
    if (st == NET_BEZIG) return MELDING_NIETS;
    if (st != NET_VRIJ) {
        const NetTaak taak = net_taak();
        if (taak == TAAK_LIJST) {
            s_gezocht = true;
            const bool lijst = st == NET_KLAAR && overzicht_lees(net_lijst()) >= 0;
            const StadInfo* aanbod = NULL;
            const int n = st == NET_KLAAR ? net_aanbod(&aanbod) : -1;
            // lukte het niet, dan blijft het vorige aanbod staan
            if (n >= 0) steden_aanbod(aanbod, n);
            const Extra* extras = NULL;
            const int m = st == NET_KLAAR ? net_extras(&extras) : -1;
            if (m >= 0) extras_aanbod(extras, m, vanzelf);
            s_gelukt = lijst || n >= 0;
            net_weg();
            if (s_gelukt) { steden_zoek(); maak_lijst(); }
            return MELDING_LIJST;
        }
        if (s_nu < 0) return MELDING_NIETS;  // van iemand anders
        BijDeel* d = &s_deel[s_nu];
        s_nu = -1;
        snprintf(d->fout, sizeof(d->fout), "%s", st == NET_MIS ? net_fout() : "");
        net_weg();
        d->stand = st == NET_KLAAR ? BIJ_KLAAR : st == NET_GESTOPT ? BIJ_WACHT : BIJ_MIS;
        if (st != NET_KLAAR) return MELDING_NIETS;
        if (taak == TAAK_PROGRAMMA) starter_wacht(s_sd, s_wacht);
        return taak == TAAK_STAD ? MELDING_STAD : taak == TAAK_SPEL ? MELDING_SPEL : MELDING_PROGRAMMA;
    }
    if ((!vanzelf && !s_mag) || s_nee || bijwerken_vraagt()) return MELDING_NIETS;
    for (int i = 0; i < s_n; i++) {
        BijDeel* d = &s_deel[i];
        if (d->stand != BIJ_WACHT) continue;
        const int k = d->taak == TAAK_STAD ? steden_index(d->id) : -1;
        const bool ok = d->taak == TAAK_STAD ? k >= 0 && g_steden[k].in_lijst && net_haal_stad(&g_steden[k].daar)
                                             : net_haal_deel(d->taak, d->taak == TAAK_SPEL ? &g_overzicht.spel : &g_overzicht.programma);
        d->stand = ok ? BIJ_BEZIG : BIJ_MIS;
        if (ok) { s_nu = i; break; }
    }
    return MELDING_NIETS;
}
void bijwerken_wijk(void) { if (net_stand() == NET_BEZIG) net_stop(); }
int bijwerken_aantal(void) { return s_n; }
const BijDeel* bijwerken_deel(int i) { return &s_deel[i]; }
bool bijwerken_loopt(void) { return s_nu >= 0; }
bool bijwerken_zocht(bool* gelukt) { *gelukt = s_gelukt; return s_gezocht; }
const char* bijwerken_klaar_programma(void) { return s_wacht; }
