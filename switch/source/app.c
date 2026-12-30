#include "app.h"
#include <stdio.h>
#include <string.h>
#include "bestand.h"
#include "bijwerken.h"
#include "geluid.h"
#include "hud.h"
#include "kwaliteit.h"
#include "menu.h"
#include "net.h"
#include "spel.h"
#include "starter.h"
#include "steden.h"
#include "tekenen.h"
#include "web.h"
#include "wiskunde.h"

static bool s_in_menu = true;
static int s_laden = 0;        // eerst een beeld met 'even geduld', dan pas laden
static bool s_net_geladen = false, s_mat = false;
static float s_speelt = 0.0f;  // seconden sinds het begin; de lange uitleg staat er alleen in het begin
static char s_sd[200], s_starter[512];
static bool s_aan[MAX_SPELERS];
static int s_hoog = SCREEN_H;
// meetrit: eerst één speler, dan vier
static int s_rit = 0;
static Keuze s_voor_rit;
static Meetstand s_rit_uit[2];
#define RIT_TIJD 40.0f

void pedalen(Invoer in[MAX_SPELERS], float dt) {
    static float g[MAX_SPELERS], r[MAX_SPELERS];
    for (int i = 0; i < MAX_SPELERS; i++) {
        g[i] = in[i].vast & (K_A | K_ZR) ? clampf(g[i] + dt / 0.15f, 0.25f, 1.0f) : 0.0f;
        r[i] = in[i].vast & (K_B | K_ZL) ? clampf(r[i] + dt / 0.12f, 0.3f, 1.0f) : 0.0f;
        in[i].gas = fmaxf(in[i].gas, g[i]);
        in[i].rem = fmaxf(in[i].rem, r[i]);
    }
}
static void bron_pad(char* uit, size_t n) { snprintf(uit, n, "%s/bron.txt", s_sd); }
bool app_begin(const char* sd, const char* rom, AppToestel t) {
    char bron[220];
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    steden_begin(sd, t.oude_steden ? t.oude_steden : rom);
    spelgegevens_begin(sd, rom);
    keuze_lees(sd);
    bijwerken_begin(sd, t.zelf_bijwerken);
    // een regel in bron.txt wijst naar een eigen bron in hetzelfde formaat
    bron_pad(bron, sizeof(bron));
    net_map(sd);
    const bool goed = !t.netwerk || net_begin(bron);
    if (!tekenen_begin()) return false;
    web_begin(t.kaart ? t.kaart : sd);
    snprintf(s_starter, sizeof(s_starter), "%s", t.starter ? t.starter : "");
    menu_web_mag(s_starter[0] != '\0');
    menu_begin(sd, rom, t.weinig_geheugen);
    menu_startscherm(TAB_START);
    if (!goed) menu_melding("bron.txt klopt niet", "Er hoort een adres in te staan dat met https:// begint. De gewone bron wordt gebruikt.");
    s_in_menu = true;
    return true;
}
// Schrijft de meting van een race onder de vorige, zodat je hem later kunt nalezen of doorsturen.
static void bewaar_meting(void) {
    const Meetstand m = meting();
    if (!s_mat || m.beelden < 300) return;
    s_mat = false;
    char p[220];
    snprintf(p, sizeof(p), "%s/meting.txt", s_sd);
    FILE* f = fopen(p, bestand_maat(p) > 64 * 1024 ? "wb" : "ab");
    if (!f) return;
    fprintf(f, "versie %s | %s | %s | %d speler(s) | %s | %d beelden | gemiddeld %.1f | traagste 1%% %.1f | onder 40: %.2f%% | knoppen %.2f wereld %.2f tekenen %.2f wisselen %.2f ms | meest %.1f %.1f %.1f %.1f | trap %d, laagste %d\n",
            VERSIE, g_keuze.stad, g_spel.naam, g_players, s_hoog > SCREEN_H ? "houder" : "hand", m.beelden, (double)m.fps, (double)m.laagste, (double)(m.onder40 * 100.0f),
            (double)m.deel[0], (double)m.deel[1], (double)m.deel[2], (double)m.deel[3], (double)m.meest[0], (double)m.meest[1], (double)m.meest[2], (double)m.meest[3], kwaliteit_trap(), m.laagste_trap);
    fclose(f);
}
static void gaan(void) {
    s_in_menu = false;
    s_speelt = 0.0f;
    s_mat = true;
    g_grote_kaart = false;
    for (int i = 0; i < MAX_SPELERS; i++) s_aan[i] = false;
    kwaliteit_begin(g_players);
}
static bool laad_spel(void) {
    menu_rust();  // de kaart in het menu gebruikt dezelfde rekentafels
    const int i = steden_index(g_keuze.stad);
    if (i >= 0 && g_steden[i].plek != PLEK_GEEN) {
        char pad[320];
        steden_pad(&g_steden[i], pad, sizeof(pad));
        if (!wereld_lees(&g_wereld, pad)) {
            menu_startscherm(TAB_STAD);
            menu_melding("Deze stad is niet te lezen", "Het bestand is beschadigd. Verwijder het en haal de stad opnieuw op.");
            return false;
        }
    } else {
        menu_startscherm(TAB_STAD);
        menu_melding("Nog geen stad", "Haal eerst een stad op. Daarvoor is internet nodig.");
        return false;
    }
    extras_pas(g_steden[i].regio);
    vnet_bouw(&g_wereld);
    int banen[SG_BANEN_LIJST];
    const int n = banen_van(g_keuze.stad, banen);
    const int baan = n ? banen[g_keuze.baan < n ? g_keuze.baan : 0] : -1;
    menu_spel_weg();
    if (!spel_begin(&g_sg.spellen[g_keuze.spel], baan, g_keuze.spelers)) {
        menu_startscherm(TAB_BAAN);
        menu_melding("Deze baan past hier niet", "In deze stad is er geen rondje over de straten te maken met deze baan. Kies een andere.");
        return false;
    }
    if (!tekenen_wereld(&g_wereld)) {
        menu_startscherm(TAB_STAD);
        menu_melding("Er is te weinig geheugen", "Open het programma met R ingedrukt bij een gewoon spel, niet vanuit het album.");
        return false;
    }
    tekenen_route();
    kaart_maak(KAART_SPEL, &g_wereld);
    return true;
}
static void begin_rit(int spelers) {
    if (spelers == 1) s_voor_rit = g_keuze;
    g_keuze.spelers = spelers;
    for (int i = g_sg.n_spellen - 1; i >= 0; i--) if (g_sg.spellen[i].soort == MODE_KART && g_sg.spellen[i].anderen > 4) g_keuze.spel = i;
    s_rit = spelers;
    g_zelf = true;
    s_laden = 1;
}
static void einde_rit(bool klaar) {
    if (!s_rit) return;
    s_rit = 0;
    g_zelf = false;
    g_keuze = s_voor_rit;
    menu_spel_weg();
    menu_startscherm(TAB_TOESTEL);
    s_in_menu = true;
    if (!klaar) return;
    char t[400];
    const Meetstand *a = &s_rit_uit[0], *b = &s_rit_uit[1];
    snprintf(t, sizeof(t), "Eén speler: gemiddeld %.0f, traagste 1%% %.0f. Vier spelers: gemiddeld %.0f, traagste 1%% %.0f. %s Alles staat in meting.txt op de SD-kaart.",
             (double)a->fps, (double)a->laagste, (double)b->fps, (double)b->laagste,
             a->laagste >= 40.0f && b->laagste >= 40.0f ? "Overal 40 of meer beelden per seconde." : "Niet overal 40 beelden per seconde.");
    menu_melding("Meetrit klaar", t);
}
static void stap_rit(void) {
    if (!s_rit || s_speelt < RIT_TIJD) return;
    s_rit_uit[s_rit > 1] = meting();
    bewaar_meting();
    if (s_rit == 1) begin_rit(4); else einde_rit(true);
}
static void speel(const Invoer ruw[MAX_SPELERS], const Raak* raak, float dt) {
    Invoer in[MAX_SPELERS];
    memcpy(in, ruw, sizeof(in));
    bool pauze = raak->nieuw && raak->x < 200 && raak->y > SCREEN_H - 80;
    const char* waarom = NULL;
    // na de slaapstand of het HOME-menu rijdt het spel niet zomaar verder
    if (dt > 1.5f && !s_net_geladen) { pauze = true; waarom = "Je was even weg."; }
    for (int i = 0; i < MAX_SPELERS; i++) {
        if (in[i].nieuw & K_PLUS) pauze = true;
        if (in[i].nieuw & K_MIN) g_grote_kaart = !g_grote_kaart;
        if (i < g_players && s_aan[i] && !in[i].aan) { pauze = true; waarom = "Een controller is weg. Maak hem weer vast of koppel een andere."; }
        s_aan[i] = in[i].aan;
    }
    if (pauze) {
        geluid_stap(0.0f, false);
        if (s_rit) { einde_rit(false); return; }
        menu_pauze();
        if (waarom) menu_melding("Pauze", waarom);
        s_in_menu = true;
        return;
    }
    if (dt > 0.1f) dt = 0.1f;
    pedalen(in, dt);
    spel_tijd(dt, in);
    s_speelt += dt;
    for (int i = 0; i < g_players; i++) {
        if (g_keuze.trillen && !g_zelf && g_karts[i].tril > 0.0f) invoer_tril(i, g_karts[i].tril);
        g_karts[i].tril = 0.0f;
    }
    if (g_afgelopen && !s_rit) {
        char t[120];
        hud_uitslag(t, sizeof(t));
        bewaar_meting();
        menu_einde(t);
        s_in_menu = true;
    }
    stap_rit();
}
AppVraag app_beeld(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    AppVraag vraag = APP_DOOR;
    if (dt < 0.0005f) dt = 1.0f / 60.0f;
    const double t0 = tijd_ms();
    // op beide sticks tegelijk drukken (of L, R en -) opent het meetscherm
    for (int i = 0; i < MAX_SPELERS; i++) {
        const uint32_t v = in[i].vast, n = in[i].nieuw, a = K_LS | K_RS, b = K_L | K_R | K_MIN;
        if (((v & a) == a && (n & a)) || ((v & b) == b && (n & b))) { g_meetscherm = !g_meetscherm; menu_meten_mag(); }
    }
    const bool speelde = !s_in_menu && !s_laden;
    if (speelde && !s_net_geladen && s_speelt > 0.0f && dt < 1.5f) kwaliteit_beeld(dt * 1000.0f);
    if (s_laden) {
        // pas laden als er niemand meer aan de bestanden zit
        if (s_laden++ > 2 && net_stand() != NET_BEZIG) {
            s_laden = 0;
            if (laad_spel()) gaan(); else { s_in_menu = true; if (s_rit) einde_rit(false); }
            s_net_geladen = true;
        }
    } else if (s_in_menu) {
        geluid_stap(0.0f, false);
        switch (menu_stap(in, raak, dt > 0.1f ? 0.1f : dt)) {
            case MENU_AFSLUITEN: vraag = APP_STOP; break;
            case MENU_HERSTART: vraag = APP_HERSTART; break;
            case MENU_KOPPEL: vraag = APP_KOPPEL; break;
            case MENU_TYP: vraag = APP_TYP; break;
            case MENU_WEB:
                keuze_bewaar();
                if (web_zet_start(g_keuze.stad, menu_zoekvraag(), s_starter)) vraag = APP_WEB;
                else menu_melding("Openen is niet gelukt", "De SD-kaart laat zich niet beschrijven.");
                break;
            case MENU_START: bewaar_meting(); bijwerken_wijk(); keuze_bewaar(); s_laden = 1; break;
            case MENU_MEETRIT: bijwerken_wijk(); begin_rit(1); break;
            case MENU_OPNIEUW: case MENU_VERDER: {
                bijwerken_wijk();
                menu_rust();
                if (vnet_van() != &g_wereld) vnet_bouw(&g_wereld);
                if (menu_wil_opnieuw()) { bewaar_meting(); setup_race(); gaan(); }
                s_in_menu = false;
                s_net_geladen = true;
                break;
            }
            case MENU_NIETS: break;
        }
    } else {
        speel(in, raak, dt);
        s_net_geladen = false;
    }
    if (vraag == APP_STOP || vraag == APP_HERSTART || vraag == APP_WEB) return vraag;
    const double t1 = tijd_ms();
    if (s_laden || (s_in_menu && !menu_is_pauze())) tekenen_leeg(RGB(0x071D47));
    else { tekenen_spel(); hud_teken(!s_in_menu); }
    if (s_laden) menu_laden(s_rit != 0);
    else if (s_in_menu) menu_teken();
    else if (s_rit) menu_ritbalk(s_rit, RIT_TIJD - s_speelt);
    else menu_spelhulp(s_speelt < 10.0f);
    if (g_meetscherm && speelde) hud_meting();
    tekenen_klaar();
    if (speelde && !s_in_menu) {
        kwaliteit_deel(DEEL_WERELD, (float)(t1 - t0));
        kwaliteit_deel(DEEL_TEKENEN, (float)(tijd_ms() - t1));
        if (kwaliteit_wil_wachten()) { tekenen_wacht(); kwaliteit_gewacht((float)(tijd_ms() - t0)); }
    }
    return vraag;
}
void app_koppel_mislukt(void) {
    menu_melding("Koppelen kan hier niet", "Koppel de controllers in het HOME-menu van het toestel, bij Controllers.");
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
void app_maat(int b, int h, int onder) {
    tekenen_maat(b, h, onder);
    if (h != s_hoog && !s_in_menu) { bewaar_meting(); s_mat = true; kwaliteit_begin(g_players); }
    s_hoog = h;
}
void app_einde(void) {
    bewaar_meting();
    keuze_bewaar();
    menu_rust();
    net_einde();
    wereld_vrij(&g_wereld);
}
