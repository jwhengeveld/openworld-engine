#include "app.h"
#include <stdio.h>
#include "menu.h"
#include "net.h"
#include "spel.h"
#include "steden.h"
#include "tekenen.h"

static bool s_in_menu = true;
static float s_speelt = 0.0f;  // seconden sinds het begin; de lange uitleg staat er alleen in het begin

bool app_begin(const char* sd, const char* rom, bool netwerk) {
    char bron[160];
    steden_begin(sd, rom);
    // een regel in bron.txt wijst naar een eigen lijst met steden in hetzelfde formaat
    snprintf(bron, sizeof(bron), "%s/bron.txt", sd);
    const bool goed = !netwerk || net_begin(bron);
    if (!tekenen_begin()) return false;
    menu_begin();
    menu_startscherm(TAB_STAD);
    if (!goed) menu_melding("bron.txt klopt niet", "Er hoort een adres in te staan dat met https:// begint. De gewone lijst wordt gebruikt.");
    s_in_menu = true;
    return true;
}
static bool begin_spel(void) {
    const int i = steden_index(g_keuze.stad);
    if (i >= 0 && g_steden[i].plek != PLEK_GEEN) {
        char pad[320];
        steden_pad(&g_steden[i], pad, sizeof(pad));
        if (!wereld_lees(&g_wereld, pad)) {
            menu_startscherm(TAB_STAD);
            menu_melding("Deze stad is niet te lezen", "Het bestand is beschadigd. Verwijder het en haal de stad opnieuw op.");
            return false;
        }
    } else wereld_nood(&g_wereld);
    tekenen_wereld(&g_wereld);
    g_mode = g_keuze.spel;
    g_baan = baan_voor(g_keuze.baan, &g_wereld, g_keuze.stad);
    g_players = g_keuze.spelers;
    setup_race();
    return true;
}
AppVraag app_beeld(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    if (s_in_menu) {
        switch (menu_stap(in, raak, dt)) {
            case MENU_AFSLUITEN: return APP_STOP;
            case MENU_KOPPEL: return APP_KOPPEL;
            case MENU_START: if (begin_spel()) { s_in_menu = false; s_speelt = 0.0f; } break;
            case MENU_OPNIEUW: setup_race(); s_in_menu = false; break;
            case MENU_VERDER: s_in_menu = false; break;
            case MENU_NIETS: break;
        }
    } else {
        bool pauze = raak->nieuw && raak->x < 200 && raak->y > SCREEN_H - 80;
        for (int i = 0; i < MAX_SPELERS; i++) if (in[i].nieuw & (K_PLUS | K_MIN)) pauze = true;
        if (pauze) { menu_pauze(); s_in_menu = true; }
        else { step_game(dt, in); s_speelt += dt; }
    }
    if (s_in_menu && !menu_is_pauze()) tekenen_leeg(RGB(0x071D47));
    else tekenen_spel(!s_in_menu);
    if (s_in_menu) menu_teken(); else menu_spelhulp(s_speelt < 10.0f);
    tekenen_klaar();
    return APP_DOOR;
}
void app_koppel_mislukt(void) {
    menu_melding("Koppelen kan hier niet", "Koppel de controllers in het HOME-menu van het toestel, bij Controllers.");
}
void app_einde(void) {
    net_einde();
    wereld_vrij(&g_wereld);
}
