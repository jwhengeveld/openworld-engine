#include "menu.h"
#include <stdio.h>
#include <string.h>
#include "bijwerken.h"
#include "keuze.h"
#include "menustand.h"
#include "net.h"
#include "tegel.h"
#include "web.h"

MenuStand g_menu;
#define M g_menu
static bool s_kan_openen = false, s_zonder = false, s_stil = false, s_herstart_gevraagd = false;  // zonder = niet meer naar nieuwere versies kijken
static char s_op[32];            // waar de keuze op staat, zodat hij blijft staan als de lijst verandert
static char s_doel_id[32], s_zoekvraag[WEB_ZOEK_MAX];
static WebVraag s_web;
static uint32_t s_richting = 0;
static float s_herhaal = 0.0f;

Stad* menu_stad_op(int i) { return i >= 0 && i < g_n_steden ? &g_steden[i] : NULL; }
Extra* menu_extra_op(int i) { return i >= 0 && i < g_n_extras ? &g_extras[i] : NULL; }
Stad* menu_stad(void) { return menu_stad_op(steden_index(g_keuze.stad)); }
Stad* menu_stad_doel(void) { return menu_stad_op(steden_index(s_doel_id)); }
const char* menu_zoekvraag(void) { return s_zoekvraag; }
int menu_extras_aan(void) {
    int n = 0;
    for (int i = 0; i < g_n_extras; i++) n += !g_extras[i].land && g_extras[i].aan;
    return n;
}
static char s_meting[420];
int menu_toestel(ToestelRij uit[T_AANTAL]) {
    int n = 0;
    const BijStand b = bijwerken_stand();
    uit[n++] = T_ZOEK;
    if (M.nieuw || b == BIJ_WACHT || b == BIJ_MIS) uit[n++] = T_BIJ;
    if (bijwerken_klaar_programma()[0] && s_kan_openen) uit[n++] = T_HERSTART;
    uit[n++] = T_VANZELF;
    uit[n++] = T_BREWSER;
    if (s_meting[0]) uit[n++] = T_METING;
    if (s_kan_openen) uit[n++] = T_TEGEL;
    uit[n++] = T_BRON;
    return n;
}
int menu_rijen(void) {
    ToestelRij t[T_AANTAL];
    switch (M.tab) {
        case TAB_STAD: return g_n_steden + 1;  // de laatste rij zoekt opnieuw
        case TAB_EXTRA: return g_n_extras ? g_n_extras : 1;
        case TAB_TOESTEL: return menu_toestel(t);
        default: return S_AANTAL;
    }
}
static void zet_rij(int r) {
    const int n = menu_rijen();
    M.rij = r < 0 ? 0 : r >= n ? n - 1 : r;
    if (M.boven > n - RIJEN) M.boven = n > RIJEN ? n - RIJEN : 0;
    if (M.rij < M.boven) M.boven = M.rij;
    if (M.rij >= M.boven + RIJEN) M.boven = M.rij - RIJEN + 1;
    const Stad* s = M.tab == TAB_STAD ? menu_stad_op(M.rij) : NULL;
    const Extra* e = M.tab == TAB_EXTRA ? menu_extra_op(M.rij) : NULL;
    snprintf(s_op, sizeof(s_op), "%s", s ? s->id : e ? e->id : "");
}
// Leest van de kaart, dus alleen als er iets veranderd kan zijn.
static void kijk_start(void) {
    const Stad* s = menu_stad();
    const char* uitleg = "";
    WebVraag v;
    if (!s) snprintf(M.start, sizeof(M.start), "Kies eerst een stad.");
    else if (M.weinig) snprintf(M.start, sizeof(M.start), "Vanuit het album is er te weinig geheugen om te spelen. Houd R ingedrukt terwijl je een gewoon spel opent, en kies daar Openworld.");
    else if (!web_nodig(s, false, &v, &uitleg)) snprintf(M.start, sizeof(M.start), "%s", uitleg);
    else if (web_leeg(&v)) snprintf(M.start, sizeof(M.start), s->eigen ? "Alles staat klaar. Rijden, lopen, race, tram, bus, karten, ambulance en politie; de andere spellen komen er één voor één bij." : "Alles staat klaar.");
    else snprintf(M.start, sizeof(M.start), "Wat er nog mist wordt opgehaald als je op Start drukt.");
}
void menu_tab(Tab t) {
    M.tab = t;
    M.boven = 0;
    zet_rij(t == TAB_STAD ? steden_index(g_keuze.stad) : t == TAB_START ? S_START : 0);
    if (t == TAB_START) kijk_start();
}
// Na een nieuwe lijst of een nieuw pakket: alles opnieuw bekijken, met de keuze op dezelfde regel.
static void ververs(void) {
    char op[32];
    WebVraag v;
    snprintf(op, sizeof(op), "%s", s_op);
    web_vergeet();
    steden_zoek();
    extras_zoek();
    M.nieuw = web_nieuwer(&v);
    if (!menu_stad() && g_n_steden) snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", g_steden[0].id);
    int r = M.rij;
    if (M.tab == TAB_STAD && op[0]) r = steden_index(op);
    if (M.tab == TAB_EXTRA) for (int i = 0; i < g_n_extras; i++) if (!strcmp(g_extras[i].id, op)) r = i;
    zet_rij(r);
    kijk_start();
}
void menu_ververs(void) { ververs(); }
void menu_melding(const char* kop, const char* tekst) {
    snprintf(M.kop, sizeof(M.kop), "%s", kop);
    snprintf(M.tekst, sizeof(M.tekst), "%s", tekst);
}
static void zeg(const char* t) { snprintf(M.bericht, sizeof(M.bericht), "%s", t); }
void menu_zoek(void) {
    if (bijwerken_zoek()) zeg("Zoeken naar steden en updates...");
    else if (net_stand() == NET_VRIJ) zeg("Geen internet. Je speelt met wat er op dit toestel staat.");
}

// ---- ophalen en openen ----
static void haal(Doel d, const char* id, const char* naam) {
    M.doel = d;
    M.fase = F_KIJKT;
    M.stopt = false;
    snprintf(s_doel_id, sizeof(s_doel_id), "%s", id);
    snprintf(M.naam, sizeof(M.naam), "%s", naam);
}
static void klaar(void) { M.fase = F_NIETS; M.stopt = s_stil = false; }
static void begin_spel(void) {
    const Stad* s = menu_stad();
    s_zoekvraag[0] = '\0';
    if (!s) { menu_tab(TAB_STAD); menu_melding("Nog geen stad", "Kies eerst een stad. De eerste keer is daar internet voor nodig."); }
    else if (!s->eigen && !s_kan_openen) menu_melding("Dat kan hier niet", "Dit programma kan hier geen ander programma openen. Start het via het Homebrew Menu.");
    else if (M.weinig) menu_melding("Er is te weinig geheugen", M.start);
    else haal(D_OPENEN, s->id, s->naam);
}
static MenuActie open_spel(void) {
    snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", s_doel_id);
    klaar();
    return menu_stad() && menu_stad()->eigen ? MENU_EIGEN : MENU_WEB;
}
// Het spel wil iets anders openen, bijvoorbeeld de buurstad: dan niet eerst het startscherm laten zien.
static void wens(void) {
    char stad[32];
    if (!s_kan_openen || M.weinig || !web_wens(stad, s_zoekvraag)) return;
    haal(D_OPENEN, stad, stad);
    s_stil = true;
}
static MenuActie stap_haalt(void) {
    const NetStand st = net_stand();
    if (st == NET_BEZIG) return MENU_NIETS;
    char fout[96], t[160];
    snprintf(fout, sizeof(fout), "%s", net_fout());
    net_weg();
    ververs();
    if (st == NET_KLAAR && M.doel == D_OPENEN) return open_spel();
    klaar();
    if (st == NET_MIS) {
        s_zonder = M.doel == D_OPENEN;  // de volgende keer openen met wat er al staat
        menu_melding("Ophalen is niet gelukt", fout);
    }
    if (st != NET_KLAAR) return MENU_NIETS;
    snprintf(t, sizeof(t), "%s staat op de SD-kaart.", M.naam);
    zeg(M.doel == D_BIJ ? "Alles is bijgewerkt." : t);
    if (M.doel == D_STAD) { snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", s_doel_id); menu_tab(TAB_START); }
    if (M.doel == D_TEGEL) M.vraag = VRAAG_TEGEL;
    return MENU_NIETS;
}
// Kijkt wat er nog moet komen. Loopt het zoeken naar updates nog, dan wacht dit daar even op: anders opent er een oude versie.
static MenuActie stap_kijkt(void) {
    const Stad* s = menu_stad_op(steden_index(s_doel_id));
    const char* uitleg = "Dit is nu niet te bereiken. Zoek later nog eens.";
    if (s_stil && s && web_nodig(s, false, &s_web, &uitleg) && web_leeg(&s_web)) return open_spel();
    if (net_stand() == NET_BEZIG) { if (net_taak() != TAAK_LIJST) bijwerken_wijk(); return MENU_NIETS; }
    if (net_stand() != NET_VRIJ) return MENU_NIETS;  // volg_net handelt hem af
    bool kan = true, eerste = false;
    if (M.doel == D_OPENEN || M.doel == D_STAD) {
        char pad[320], v[16];
        eerste = s && s->eigen ? !s->hier[0] : !web_brewser(pad) || !web_versie("", v);
        kan = s && web_nodig(s, M.doel == D_STAD || (g_keuze.vanzelf && !s_zonder), &s_web, &uitleg);
        if (kan && web_leeg(&s_web)) {
            if (M.doel == D_OPENEN) return open_spel();
            klaar();
            return MENU_NIETS;
        }
    } else if (M.doel == D_PAK) {
        const Extra* e = NULL;
        for (int i = 0; i < g_n_extras; i++) if (!strcmp(g_extras[i].id, s_doel_id)) e = &g_extras[i];
        kan = e && web_los(e->id, e->naam, e->basis, &s_web);
    } else if (M.doel == D_BIJ && !web_nieuwer(&s_web)) { klaar(); return MENU_NIETS; }
    if (!kan) { klaar(); menu_melding("Dat lukt nu niet", uitleg); return MENU_NIETS; }
    if (eerste) { M.fase = F_VRAAGT; M.vraag = VRAAG_EERSTE; return MENU_NIETS; }
    if (M.doel == D_TEGEL ? net_haal_tegel(&g_overzicht.sphaira) : net_haal_web(&s_web)) M.fase = F_HAALT;
    else { klaar(); menu_melding("Ophalen is niet gelukt", "Er is geen internet."); }
    return MENU_NIETS;
}
static void volg_net(void) {
    if (M.fase == F_HAALT) return;
    char fout[96];
    snprintf(fout, sizeof(fout), "%s", net_stand() == NET_MIS ? net_fout() : "");
    const int eerst = menu_rijen();
    if (bijwerken_stap(g_keuze.vanzelf && M.fase == F_NIETS) == MELDING_LIJST) {
        bool gelukt;
        bijwerken_zocht(&gelukt);
        if (gelukt) {
            char t[80];
            ververs();
            snprintf(t, sizeof(t), "Er %s %d %s.", M.nieuw == 1 ? "is" : "zijn", M.nieuw, M.nieuw == 1 ? "update" : "updates");
            zeg(M.nieuw ? t : "Alles is bij.");
        } else snprintf(M.bericht, sizeof(M.bericht), "%s Je speelt met wat er op dit toestel staat.", fout[0] ? fout : "Zoeken is niet gelukt.");
    }
    if (M.tab == TAB_TOESTEL && menu_rijen() != eerst) zet_rij(M.rij);
    // een vraag komt nooit bovenop iets anders
    if (M.vraag || M.kop[0] || M.fase || s_herstart_gevraagd || !bijwerken_klaar_programma()[0] || !s_kan_openen) return;
    s_herstart_gevraagd = true;
    M.vraag = VRAAG_HERSTART;
}
void menu_begin(const char* sd, bool kan_openen, bool weinig) {
    memset(&g_menu, 0, sizeof(g_menu));
    s_zonder = s_stil = s_herstart_gevraagd = false;
    s_kan_openen = kan_openen;
    M.weinig = weinig;
    extras_begin(sd);
    steden_brewser(g_keuze.brewser);
    menu_tab(TAB_START);
    ververs();
    menu_zoek();
    char t[sizeof(M.tekst)];
    if (!web_meting(s_meting, sizeof(s_meting))) s_meting[0] = '\0';  // één keer lezen, niet elk beeld
    if (web_gestopt(t, sizeof(t))) menu_melding("Het spel stopte tijdens het laden", t);
    wens();
}

// ---- kiezen ----
static const char* aangewezen(void) {
    const Stad* s = M.tab == TAB_STAD ? menu_stad_op(M.rij) : NULL;
    const Extra* e = M.tab == TAB_EXTRA ? menu_extra_op(M.rij) : NULL;
    return s && s->hier[0] ? s->naam : e && e->hier[0] ? e->naam : NULL;
}
static bool nieuwer(void) {
    const Stad* s = M.tab == TAB_STAD ? menu_stad_op(M.rij) : NULL;
    return s && steden_nieuwer(s);
}
int menu_meer(const char* uit[3]) {
    int n = 0;
    if (nieuwer()) uit[n++] = "Bijwerken";
    if (aangewezen()) uit[n++] = "Verwijderen";
    if (n) uit[n++] = "Terug";
    return n;
}
static void kies_stad(void) {
    const Stad* s = menu_stad_op(M.rij);
    if (!s) menu_zoek();
    else if (s->hier[0]) { snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", s->id); menu_tab(TAB_START); }
    else if (s->basis[0]) haal(D_STAD, s->id, s->naam);
    else menu_melding("Nu niet te bereiken", "Deze stad is nu niet op te halen. Zoek later nog eens.");
}
static void kies_extra(void) {
    Extra* e = menu_extra_op(M.rij);
    if (!e) menu_zoek();
    else if (e->land) menu_melding(e->naam, "Een land komt vanzelf mee met een stad uit dat land. Je hoeft er niets voor te doen.");
    else if (!e->hier[0] && !e->basis[0] && !e->aan) menu_melding("Nu niet te bereiken", "Dit pakket is nu niet op te halen. Zoek later nog eens.");
    else if (!extras_zet(e, !e->aan)) menu_melding("Bewaren is niet gelukt", "De SD-kaart laat zich niet beschrijven.");
    else if (e->aan && !e->hier[0]) haal(D_PAK, e->id, e->naam);
}
static void kies_toestel(void) {
    ToestelRij t[T_AANTAL];
    const int n = menu_toestel(t);
    char pad[320];
    switch (M.rij < n ? t[M.rij] : T_AANTAL) {
        case T_ZOEK: menu_zoek(); break;
        case T_BIJ: bijwerken_nu(); if (M.nieuw) haal(D_BIJ, "", "Updates"); break;
        case T_HERSTART: M.vraag = VRAAG_HERSTART; break;
        case T_VANZELF: g_keuze.vanzelf = !g_keuze.vanzelf; keuze_bewaar(); break;
        case T_BREWSER: g_keuze.brewser = !g_keuze.brewser; keuze_bewaar(); steden_brewser(g_keuze.brewser); ververs(); break;
        case T_METING: menu_melding("Hoe het spel de laatste keer liep", s_meting); break;
        case T_TEGEL:
            if (tegel_er(pad) || g_overzicht.sphaira.er) M.vraag = VRAAG_TEGEL;
            else menu_melding("Eerst zoeken", "Hiervoor is een keer internet nodig. Kies Nu zoeken als er verbinding is.");
            break;
        case T_BRON: M.vraag = VRAAG_BRON; break;
        case T_AANTAL: break;
    }
}
static void kies(void) {
    if (M.tab == TAB_STAD) kies_stad();
    else if (M.tab == TAB_EXTRA) kies_extra();
    else if (M.tab == TAB_TOESTEL) kies_toestel();
    else if (M.rij == S_START) begin_spel();
    else menu_tab(M.rij == S_STAD ? TAB_STAD : TAB_EXTRA);
}
static MenuActie antwoord(uint32_t k) {
    const Vraag v = M.vraag;
    char pad[320];
    if (k & K_B) { M.vraag = VRAAG_GEEN; if (v == VRAAG_EERSTE) klaar(); return MENU_NIETS; }
    if (v == VRAAG_MEER) {
        const char* t[3];
        const int n = menu_meer(t);
        if (!n) { M.vraag = VRAAG_GEEN; return MENU_NIETS; }
        if (k & K_OP) M.meer = (M.meer + n - 1) % n;
        if (k & K_NEER) M.meer = (M.meer + 1) % n;
        if (!(k & K_A)) return MENU_NIETS;
        const Stad* s = menu_stad_op(M.rij);
        M.vraag = t[M.meer][0] == 'V' ? VRAAG_WEG : VRAAG_GEEN;
        if (t[M.meer][0] == 'B' && s) haal(D_STAD, s->id, s->naam);
        return MENU_NIETS;
    }
    if (!(k & K_A)) return MENU_NIETS;
    M.vraag = VRAAG_GEEN;
    switch (v) {
        case VRAAG_AFSLUITEN: return MENU_AFSLUITEN;
        case VRAAG_HERSTART: return MENU_HERSTART;
        case VRAAG_BRON: return MENU_TYP;
        case VRAAG_EERSTE:
            M.fase = net_haal_web(&s_web) ? F_HAALT : F_KIJKT;  // liep er net iets anders, dan straks nog eens
            return MENU_NIETS;
        case VRAAG_TEGEL:
            if (tegel_er(pad)) return MENU_TEGEL;
            haal(D_TEGEL, "", "Sphaira");
            return MENU_NIETS;
        case VRAAG_WEG: {
            const char* naam = aangewezen();
            if (!naam) return MENU_NIETS;
            snprintf(M.bericht, sizeof(M.bericht), "%s is van de SD-kaart gehaald.", naam);
            Extra* e = M.tab == TAB_EXTRA ? menu_extra_op(M.rij) : NULL;
            if (e && e->aan) extras_zet(e, false);
            const Stad* s = M.tab == TAB_STAD ? menu_stad_op(M.rij) : NULL;
            if (!web_verwijder(s_op, s && s->eigen)) menu_melding("Verwijderen is niet gelukt", "De SD-kaart laat zich niet beschrijven.");
            ververs();
            return MENU_NIETS;
        }
        default: return MENU_NIETS;
    }
}
// Verzamelt de knoppen van alle controllers; de stick en ingedrukte pijlen herhalen vanzelf.
static uint32_t toetsen(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    const uint32_t pijlen = K_OP | K_NEER | K_LINKS | K_RECHTS;
    uint32_t k = 0, r = 0;
    for (int i = 0; i < MAX_SPELERS; i++) {
        M.pad_aan[i] = in[i].aan;
        M.pad_los[i] = in[i].los;
        k |= in[i].nieuw & ~pijlen;
        r |= in[i].vast & pijlen;
        if (in[i].y > 0.55f) r |= K_OP;
        if (in[i].y < -0.55f) r |= K_NEER;
        if (in[i].x < -0.7f) r |= K_LINKS;
        if (in[i].x > 0.7f) r |= K_RECHTS;
        // alleen de losse Joy-Con heeft SL en SR als schouderknoppen
        if (in[i].los) { if (in[i].nieuw & K_SL) k |= K_L; if (in[i].nieuw & K_SR) k |= K_R; }
    }
    M.los = in[0].los;
    if (r != s_richting) { k |= r & ~s_richting; s_richting = r; s_herhaal = 0.4f; }
    else if (r && (s_herhaal -= dt) <= 0.0f) { k |= r & (K_OP | K_NEER); s_herhaal = 0.11f; }
    for (int i = M.n_zones - 1; raak->nieuw && i >= 0; i--) {
        const Zone* z = &M.zones[i];
        if (raak->x < z->x || raak->x >= z->x + z->w || raak->y < z->y || raak->y >= z->y + z->h) continue;
        if (z->tab >= 0) menu_tab((Tab)z->tab);
        if (z->rij >= 0) { if (M.vraag == VRAAG_MEER) M.meer = z->rij; else zet_rij(z->rij); }
        k |= z->knop;
        break;
    }
    return k;
}
MenuActie menu_stap(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    volg_net();
    const uint32_t k = toetsen(in, raak, dt);
    if (M.kop[0]) { if (k & (K_A | K_B | K_PLUS)) M.kop[0] = '\0'; return MENU_NIETS; }
    if (M.fase == F_KIJKT || M.fase == F_HAALT) {
        if (!(k & K_B)) return M.fase == F_KIJKT ? stap_kijkt() : stap_haalt();
        if (M.fase == F_KIJKT) klaar(); else { M.stopt = true; net_stop(); }
        return MENU_NIETS;
    }
    if (M.vraag) return antwoord(k);

    if (k & K_PLUS) { begin_spel(); return MENU_NIETS; }
    if (k & K_B) { if (M.tab == TAB_START) M.vraag = VRAAG_AFSLUITEN; else menu_tab(TAB_START); return MENU_NIETS; }
    if (k & K_LINKS) {
        const char* t[3];
        if (menu_meer(t)) { M.vraag = VRAAG_MEER; M.meer = 0; return MENU_NIETS; }
    }
    const int kant = k & (K_L | K_ZL | K_LINKS) ? -1 : k & (K_R | K_ZR | K_RECHTS) ? 1 : 0;
    if (kant) { if (M.tab + kant >= 0 && M.tab + kant < TAB_AANTAL) menu_tab((Tab)(M.tab + kant)); return MENU_NIETS; }
    const int n = menu_rijen();
    if (k & K_OP) zet_rij((M.rij + n - 1) % n);
    if (k & K_NEER) zet_rij((M.rij + 1) % n);
    if ((k & K_X) && nieuwer()) { const Stad* s = menu_stad_op(M.rij); haal(D_STAD, s->id, s->naam); return MENU_NIETS; }
    if ((k & K_Y) && aangewezen()) { M.vraag = VRAAG_WEG; return MENU_NIETS; }
    if (k & K_A) kies();
    return MENU_NIETS;
}
