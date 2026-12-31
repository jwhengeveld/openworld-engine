#include "app.h"
#include <stdio.h>
#include <string.h>
#include "bestand.h"
#include "bijwerken.h"
#include "keuze.h"
#include "menu.h"
#include "net.h"
#include "tegel.h"
#include "tekenen.h"
#include "web.h"

static char s_sd[200], s_starter[512];

static void bron_pad(char* uit, size_t n) { snprintf(uit, n, "%s/bron.txt", s_sd); }
bool app_begin(const char* sd, const char* rom, AppToestel t) {
    char bron[220];
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    snprintf(s_starter, sizeof(s_starter), "%s", t.starter ? t.starter : "");
    keuze_lees(sd);
    bijwerken_begin(sd, t.zelf_bijwerken);
    // een regel in bron.txt wijst naar een eigen bron in hetzelfde formaat
    bron_pad(bron, sizeof(bron));
    net_map(sd);
    const bool goed = !t.netwerk || net_begin(bron);
    if (!tekenen_begin(rom)) return false;
    web_begin(t.kaart ? t.kaart : sd);
    tegel_begin(t.kaart ? t.kaart : sd);
    menu_begin(sd, s_starter[0] != '\0', t.weinig_geheugen);
    if (!goed) menu_melding("bron.txt klopt niet", "Er hoort een adres in te staan dat met https:// begint. De gewone bron wordt gebruikt.");
    return true;
}
AppVraag app_beeld(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    AppVraag vraag = APP_DOOR;
    switch (menu_stap(in, raak, dt > 0.1f ? 0.1f : dt)) {
        case MENU_AFSLUITEN: return APP_STOP;
        case MENU_HERSTART: return APP_HERSTART;
        case MENU_TEGEL: return APP_TEGEL;
        case MENU_EIGEN: keuze_bewaar(); return APP_EIGEN;
        case MENU_WEB:
            keuze_bewaar();
            if (web_zet_start(g_keuze.stad, menu_zoekvraag(), s_starter)) return APP_WEB;
            menu_melding("Openen is niet gelukt", "De SD-kaart laat zich niet beschrijven.");
            break;
        case MENU_TYP: vraag = APP_TYP; break;
        case MENU_NIETS: break;
    }
    tekenen_leeg(RGB(0x071D47));
    menu_teken();
    tekenen_klaar();
    return vraag;
}
const char* app_eigen_map(void) {
    static char p[330];
    web_eigen_map(g_keuze.stad, p);
    return p;
}
void app_terug(const char* fout) {
    menu_ververs();
    if (fout) menu_melding("De stad ging niet open", fout);
}
const char* app_tekst(void) { return net_eigen_bron() ? net_bron() : ""; }
void app_getypt(const char* tekst) {
    char p[220], r[260];
    bron_pad(p, sizeof(p));
    if (tekst[0] && (strlen(tekst) > 180 || !net_bron_goed(tekst))) { menu_melding("Dit adres kan niet", "Een bron begint met https:// en heeft geen spaties."); return; }
    net_einde();
    if (tekst[0]) { snprintf(r, sizeof(r), "%s\n", tekst); bestand_schrijf(p, r); } else remove(p);
    net_begin(p);
    menu_zoek();
}
void app_einde(void) {
    keuze_bewaar();
    net_einde();
}
