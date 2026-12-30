#include "bijwerken.h"
#include <stdio.h>
#include <string.h>
#include "extras.h"
#include "overzicht.h"
#include "starter.h"
#include "steden.h"

static BijStand s_stand = BIJ_NIETS;
static char s_fout[96];
static bool s_kan_zelf = false, s_nu = false, s_gezocht = false, s_gelukt = false;
static char s_sd[200], s_wacht[16];

void bijwerken_begin(const char* sd, bool zelf) {
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    s_kan_zelf = zelf;
    s_stand = BIJ_NIETS;
    s_nu = s_gezocht = s_gelukt = false;
    starter_wacht(s_sd, s_wacht);
}
bool bijwerken_zoek(void) { return net_haal_lijst(); }

static void lijst_klaar(NetStand st) {
    const Stad* steden = NULL;
    const Extra* extras = NULL;
    const bool goed = st == NET_KLAAR, lijst = goed && overzicht_lees(net_lijst());
    const int n = goed ? net_aanbod(&steden) : -1, m = goed ? net_extras(&extras) : -1;
    // lukte het niet, dan blijft het vorige aanbod staan
    if (n >= 0) steden_aanbod(steden, n);
    if (m >= 0) extras_aanbod(extras, m);
    s_gezocht = true;
    s_gelukt = lijst || n >= 0;
    const Deel* p = &g_overzicht.programma;
    const bool nieuw = s_kan_zelf && p->er && versie_vergelijk(p->versie, VERSIE) > 0 && (!s_wacht[0] || versie_vergelijk(p->versie, s_wacht) > 0) && !starter_slecht(s_sd, p->versie);
    if (lijst) s_stand = nieuw ? BIJ_WACHT : BIJ_NIETS;
}
BijMelding bijwerken_stap(bool vanzelf) {
    const NetStand st = net_stand();
    if (st == NET_BEZIG) return MELDING_NIETS;
    if (st != NET_VRIJ) {
        if (net_taak() == TAAK_LIJST) {
            lijst_klaar(st);
            net_weg();
            return MELDING_LIJST;
        }
        if (net_taak() != TAAK_PROGRAMMA) return MELDING_NIETS;  // van iemand anders
        snprintf(s_fout, sizeof(s_fout), "%s", st == NET_MIS ? net_fout() : "");
        net_weg();
        s_stand = st == NET_KLAAR ? BIJ_KLAAR : st == NET_GESTOPT ? BIJ_WACHT : BIJ_MIS;
        if (st != NET_KLAAR) return MELDING_NIETS;
        starter_wacht(s_sd, s_wacht);
        return MELDING_PROGRAMMA;
    }
    if (s_stand == BIJ_WACHT && (vanzelf || s_nu)) s_stand = net_haal_programma(&g_overzicht.programma) ? BIJ_BEZIG : BIJ_MIS;
    return MELDING_NIETS;
}
void bijwerken_nu(void) { s_nu = true; if (s_stand == BIJ_MIS) s_stand = BIJ_WACHT; }
void bijwerken_wijk(void) { if (net_stand() == NET_BEZIG) net_stop(); }
BijStand bijwerken_stand(void) { return s_stand; }
const char* bijwerken_versie(void) { return g_overzicht.programma.versie; }
const char* bijwerken_fout(void) { return s_fout; }
bool bijwerken_zocht(bool* gelukt) { *gelukt = s_gelukt; return s_gezocht; }
const char* bijwerken_klaar_programma(void) { return s_wacht; }
