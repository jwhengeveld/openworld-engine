#include "menu.h"
#include <stdio.h>
#include <string.h>
#include "bijwerken.h"
#include "extras.h"
#include "hud.h"
#include "net.h"
#include "spel.h"
#include "stadkaart.h"
#include "starter.h"
#include "steden.h"
#include "tekenen.h"
#include "web.h"

// ---- stijl ----
#define DONKER RGB(0x071D47)
#define VLAK RGB(0x0E2C63)
#define BLAUW RGB(0x0B3F9E)
#define GEEL RGB(0xF4B91D)
#define WIT RGB(0xFFFFFF)
#define ZACHT RGB(0xB9CBEA)
#define LIJN RGB(0x2A4B8A)

#define LINKS_X 64.0f
#define LIJST_B 648.0f
#define PANEEL_X 744.0f
#define PANEEL_B 472.0f
#define TOP_Y 160.0f
#define RIJ_H 72.0f
#define RIJ_STAP 80.0f
#define RIJEN 6
#define VLAK_H (RIJEN * RIJ_STAP - 8.0f)
#define VOET_Y 668.0f

static const char* const TABS[TAB_AANTAL] = {"Stad", "Spel", "Spelers", "Baan", "Start", "Extra's", "Toestel"};
enum { P_VERDER, P_TERUG, P_OPNIEUW, P_SPEL, P_STAD, P_STOP, PAUZE_AANTAL };
static const char* const PAUZE[] = {"Verder", "Terug op de weg", "Opnieuw", "Ander spel", "Andere stad", "Afsluiten"};

// ---- stand ----
typedef enum { VRAAG_GEEN, VRAAG_WEG, VRAAG_AFSLUITEN, VRAAG_MEER, VRAAG_UPDATE, VRAAG_HERSTART, VRAAG_BRON, VRAAG_WEB } Vraag;
// rijen van het tabblad Toestel; welke er staan hangt ervan af wat er kan
typedef enum { T_ZOEK, T_ALLES, T_HERSTART, T_VANZELF, T_BRON, T_METEN, T_RIT, T_AANTAL } ToestelRij;
enum { RIJ_KOPPEL = MAX_SPELERS, RIJ_TRIL, SPELERS_RIJEN };
typedef struct { float x, y, w, h; int tab, rij; uint32_t knop; } Zone;

static bool s_pauze = false, s_spel_loopt = false, s_klaar = false, s_opnieuw = false;
static bool s_weinig = false, s_mag_meten = false, s_herstart_gevraagd = false;
static char s_uitslag[120], s_sd[200], s_rom[64];
static Tab s_tab = TAB_STAD;
static int s_rij = 0, s_boven = 0;
static char s_op[32];                 // stad waar de keuze op staat, zodat hij blijft staan als de lijst verandert
static Vraag s_vraag = VRAAG_GEEN;
static int s_meer = 0;                // rij in het venster met wat je nog meer met een stad kunt
static char s_kop[48], s_tekst[400];  // melding
static char s_bericht[160];           // regel onder de lijst
static bool s_stoppen = false;
static void web_wil(void);
static StadInfo s_haalt;                // stad die de speler zelf ophaalt
static bool s_haalt_zelf = false;
static char s_wil[32];                 // wil opgehaald worden zodra het netwerk vrij is
static float s_herhaal = 0.0f;
static uint32_t s_richting = 0;
static bool s_aan[MAX_SPELERS], s_los = false;
static Zone s_zones[40];
static int s_n_zones = 0;

static Stad* stad_op(int i) { return i >= 0 && i < g_n_steden ? &g_steden[i] : NULL; }
static Stad* gekozen(void) { return stad_op(steden_index(g_keuze.stad)); }
static bool haalt_stad(void) { return s_wil[0] || s_haalt_zelf; }
static const SpelDef* spel_nu(void) { return &g_sg.spellen[g_keuze.spel]; }
// Het echte spel staat bovenaan de spellen. Spelers en baan kies je daar in het spel zelf.
#define WEB_NAAM "Het echte spel"
static bool is_race(void) { return !g_keuze.echt && spel_nu()->soort == MODE_KART; }
static const char* spel_naam(void) { return g_keuze.echt ? WEB_NAAM : spel_nu()->naam; }
static bool tab_uit(int t) { return (t == TAB_BAAN && !is_race()) || (t == TAB_SPELERS && g_keuze.echt); }

static int toestel_rijen(ToestelRij uit[T_AANTAL]) {
    int n = 0;
    uit[n++] = T_ZOEK;
    if (bijwerken_samen() && !bijwerken_loopt()) uit[n++] = T_ALLES;
    if (bijwerken_kan_zelf() && bijwerken_klaar_programma()[0]) uit[n++] = T_HERSTART;
    uit[n++] = T_VANZELF;
    uit[n++] = T_BRON;
    if (s_mag_meten) { uit[n++] = T_METEN; uit[n++] = T_RIT; }
    return n;
}
static Extra* extra_op(void) { return s_rij < g_n_extras ? &g_extras[s_rij] : NULL; }
static int banen_hier(int uit[SG_BANEN_LIJST]) { return banen_van(g_keuze.stad, uit); }

static int rijen(void) {
    switch (s_tab) {
        case TAB_STAD: return g_n_steden + 1;  // de laatste rij haalt de lijst opnieuw op
        case TAB_SPEL: return g_sg.n_spellen + 1;
        case TAB_SPELERS: return SPELERS_RIJEN;  // na de spelers: koppelen en trillen
        case TAB_BAAN: { int b[SG_BANEN_LIJST]; return is_race() ? banen_hier(b) : 0; }
        case TAB_EXTRA: return g_n_extras ? g_n_extras : 1;
        case TAB_TOESTEL: { ToestelRij t[T_AANTAL]; return toestel_rijen(t); }
        default: return TAB_START + 1;  // vier keuzes en de startknop
    }
}
static void zet_rij(int r) {
    const int n = rijen();
    s_rij = r < 0 ? 0 : (r >= n ? (n ? n - 1 : 0) : r);
    if (s_rij < s_boven) s_boven = s_rij;
    if (s_rij >= s_boven + RIJEN) s_boven = s_rij - RIJEN + 1;
    if (s_tab == TAB_STAD) snprintf(s_op, sizeof(s_op), "%s", s_rij < g_n_steden ? g_steden[s_rij].id : "");
}
static void naar_tab(Tab t) {
    s_tab = t;
    s_boven = 0;
    int r = 0;
    if (t == TAB_STAD) r = steden_index(g_keuze.stad);
    else if (t == TAB_SPEL) r = g_keuze.echt ? 0 : g_keuze.spel + 1;
    else if (t == TAB_SPELERS) r = g_keuze.spelers - 1;
    else if (t == TAB_BAAN) r = g_keuze.baan;
    else if (t == TAB_START) r = TAB_START;
    zet_rij(r);
}
static bool stad_hier(void) {
    for (int i = 0; i < g_n_steden; i++) if (g_steden[i].plek != PLEK_GEEN) return true;
    return false;
}
// Na een nieuwe lijst of een nieuwe stad: alles opnieuw bekijken, met de keuze op dezelfde stad.
static void ververs(void) {
    char op[32];
    snprintf(op, sizeof(op), "%s", s_op);
    steden_zoek();
    const Stad* g = gekozen();
    if (!g || g->plek == PLEK_GEEN) {
        for (int i = 0; i < g_n_steden; i++)
            if (g_steden[i].plek != PLEK_GEEN) { snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", g_steden[i].id); break; }
    }
    stadkaart_vergeet();
    int b[SG_BANEN_LIJST];
    if (g_keuze.baan >= banen_hier(b)) g_keuze.baan = 0;
    if (s_tab == TAB_STAD) { const int i = steden_index(op); zet_rij(i >= 0 ? i : (op[0] ? s_rij : stad_hier() ? g_n_steden : 0)); }
}

void menu_zoek(void) {
    if (bijwerken_zoek()) snprintf(s_bericht, sizeof(s_bericht), "Kijken of er updates zijn...");
    else if (net_stand() == NET_VRIJ) snprintf(s_bericht, sizeof(s_bericht), stad_hier() ? "Geen netwerk. Je speelt met wat er op dit toestel staat." : "Geen netwerk, en er staat nog geen stad op dit toestel.");
}
void menu_begin(const char* sd, const char* rom, bool weinig_geheugen) {
    snprintf(s_sd, sizeof(s_sd), "%s", sd);
    snprintf(s_rom, sizeof(s_rom), "%s", rom);
    s_weinig = weinig_geheugen;
    extras_begin(sd);
    ververs();
    menu_zoek();
    web_wil();
}
void menu_startscherm(Tab tab) { s_pauze = false; s_vraag = VRAAG_GEEN; naar_tab(stad_hier() ? tab : TAB_STAD); }
void menu_pauze(void) { s_pauze = true; s_spel_loopt = true; s_klaar = false; s_vraag = VRAAG_GEEN; s_rij = P_VERDER; }
void menu_einde(const char* uitslag) { menu_pauze(); s_klaar = true; s_rij = P_OPNIEUW; snprintf(s_uitslag, sizeof(s_uitslag), "%s", uitslag); }
void menu_melding(const char* kop, const char* tekst) {
    snprintf(s_kop, sizeof(s_kop), "%s", kop);
    snprintf(s_tekst, sizeof(s_tekst), "%s", tekst);
}
void menu_meten_mag(void) { s_mag_meten = true; }
void menu_spel_weg(void) { s_spel_loopt = false; s_pauze = false; }
void menu_rust(void) { stadkaart_wacht(); }
bool menu_wil_opnieuw(void) { return s_opnieuw; }

// ---- stap ----
static void maat_tekst(char* uit, size_t n, uint32_t bytes) {
    if (bytes >= 1000000) snprintf(uit, n, "%u,%u MB", (unsigned)(bytes / 1000000), (unsigned)(bytes / 100000 % 10));
    else snprintf(uit, n, "%u kB", (unsigned)((bytes + 999) / 1000));
}
static void begin_halen(void) {
    const Stad* s = stad_op(steden_index(s_wil));
    s_wil[0] = '\0';
    if (!s || !s->in_lijst) return;
    s_haalt = s->daar;
    s_haalt_zelf = net_haal_stad(&s_haalt);
    if (!s_haalt_zelf) menu_melding("Ophalen is niet gelukt", "Het netwerk is niet beschikbaar.");
}
static bool web_haalt(void);
static void volg_net(void) {
    const NetStand st = net_stand();
    if (web_haalt()) return;
    if (s_haalt_zelf) {
        if (st == NET_BEZIG) return;
        char fout[96];
        snprintf(fout, sizeof(fout), "%s", net_fout());
        net_weg();
        s_haalt_zelf = s_stoppen = false;
        if (st == NET_KLAAR) {
            snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", s_haalt.id);
            snprintf(s_bericht, sizeof(s_bericht), "%s staat op de SD-kaart.", s_haalt.naam);
            ververs();
        } else if (st == NET_MIS) menu_melding("Ophalen is niet gelukt", fout);
        return;
    }
    char fout[96];
    snprintf(fout, sizeof(fout), "%s", st == NET_MIS ? net_fout() : "");
    const int rijen_eerst = rijen();
    switch (bijwerken_stap(g_keuze.vanzelf && !s_wil[0])) {
        case MELDING_LIJST: {
            bool gelukt;
            bijwerken_zocht(&gelukt);
            if (gelukt) {
                ververs();
                { const Stad* g = gekozen(); extras_pas(g ? g->regio : ""); }
                if (s_tab == TAB_EXTRA && !s_pauze) zet_rij(s_rij);
                int nieuw = 0;
                for (int i = 0; i < g_n_steden; i++) nieuw += steden_stand(&g_steden[i]) == STAND_OP_TE_HALEN;
                if (bijwerken_aantal()) snprintf(s_bericht, sizeof(s_bericht), "Er %s %d %s.", bijwerken_aantal() == 1 ? "is" : "zijn", bijwerken_aantal(), bijwerken_aantal() == 1 ? "update" : "updates");
                else if (nieuw) snprintf(s_bericht, sizeof(s_bericht), "Alles is bij. %d %s je nog ophalen.", nieuw, nieuw == 1 ? "stad kun" : "steden kun");
                else snprintf(s_bericht, sizeof(s_bericht), "Alles is bij.");
            } else snprintf(s_bericht, sizeof(s_bericht), "%s %s", fout[0] ? fout : "Het overzicht is niet te lezen.",
                            stad_hier() ? "Je speelt met wat er op dit toestel staat." : "Er staat nog geen stad op dit toestel.");
            break;
        }
        case MELDING_STAD: ververs(); break;
        case MELDING_SPEL:
            menu_rust();
            spelgegevens_begin(s_sd, s_rom);
            keuze_pas();
            ververs();
            break;
        case MELDING_PROGRAMMA: case MELDING_NIETS: break;
    }
    if (s_wil[0] && net_stand() == NET_VRIJ) begin_halen();
    // de lijst op Toestel kan korter geworden zijn
    if (s_tab == TAB_TOESTEL && !s_pauze && rijen() != rijen_eerst) zet_rij(s_rij);
    // vragen alleen op het startscherm, nooit bovenop iets anders
    if (s_vraag || s_kop[0] || s_pauze || haalt_stad()) return;
    if (g_keuze.vanzelf && bijwerken_vraagt()) s_vraag = VRAAG_UPDATE;
    else if (!s_spel_loopt && !s_herstart_gevraagd && !bijwerken_loopt() && !bijwerken_samen() && bijwerken_kan_zelf() && bijwerken_klaar_programma()[0]) {
        s_herstart_gevraagd = true;
        s_vraag = VRAAG_HERSTART;
    }
}
// Zelf een stad ophalen gaat voor; wat er vanzelf binnenkwam stopt even en gaat daarna verder.
static void haal(const Stad* s) {
    if (!s || !s->in_lijst) return;
    snprintf(s_wil, sizeof(s_wil), "%s", s->id);
    s_haalt = s->daar;
    s_stoppen = false;
    if (net_stand() == NET_BEZIG && net_taak() != TAAK_LIJST) bijwerken_wijk();
}
static bool stad_speelbaar(void) {
    const Stad* s = gekozen();
    return s && s->plek != PLEK_GEEN;
}
static void geen_stad(void) {
    naar_tab(TAB_STAD);
    menu_melding("Nog geen stad", "Haal eerst een stad op. Daarvoor is internet nodig.");
}
// Waarom een stad uit het aanbod niet te kiezen is.
static const char* niet_te_halen(const Stad* s) {
    return s->daar.sw == SW_NEE ? "Niet voor de Switch" : "Nu niet te bereiken";
}
// Wat je met een stad nog meer kunt; met X en Y kan het meteen, met alleen het kruisje via 'Meer'.
static bool is_nieuwer(const Stad* s) { return s && s->plek != PLEK_GEEN && steden_stand(s) == STAND_NIEUWERE; }
static bool kan_weg(const Stad* s) { return s && s->plek == PLEK_SD; }
static int meer(const Stad* s, const char* uit[3]) {
    int n = 0;
    if (is_nieuwer(s)) uit[n++] = "Bijwerken";
    if (kan_weg(s)) uit[n++] = "Verwijderen";
    if (n) uit[n++] = "Terug";
    return n;
}
// ---- het echte spel ----
typedef enum { W_NIETS, W_KIJKT, W_VRAAGT, W_HAALT } WebStand;
static WebStand s_web = W_NIETS;
static WebVraag s_web_vraag;
static bool s_web_kan = false, s_web_zonder = false, s_web_stil = false;  // zonder = niet meer naar nieuwere versies kijken
static char s_zoekvraag[WEB_ZOEK_MAX], s_web_stad[32];

bool menu_op_web(void) { return s_tab == TAB_SPEL && !s_rij; }
void menu_web_mag(bool kan_openen) { s_web_kan = kan_openen; }
const char* menu_zoekvraag(void) { return s_zoekvraag; }
static void web_weg(void) { s_web = W_NIETS; s_web_stil = false; s_zoekvraag[0] = s_web_stad[0] = '\0'; }
static void web_vraag(void) {
    if (!s_web_kan) menu_melding("Dat kan hier niet", "Een losse tegel kan geen ander programma openen. Start de .nro via het Homebrew Menu.");
    else if (s_weinig) menu_melding("Er is te weinig geheugen", "Het echte spel heeft al het geheugen nodig. Open het Homebrew Menu met R ingedrukt terwijl je een gewoon spel start.");
    else s_web = W_KIJKT;
}
// Het spel wil iets anders openen, bijvoorbeeld de buurstad: dan niet eerst het menu laten zien.
static void web_wil(void) {
    if (!s_web_kan || s_weinig || !web_wens(s_web_stad, s_zoekvraag)) return;
    g_keuze.echt = s_web_stil = true;
    s_web = W_KIJKT;
}
static MenuActie web_open(const char* stad) {
    s_web = W_NIETS;
    snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", stad);
    return MENU_WEB;
}
// Kijkt wat er nog moet komen. Loopt het zoeken naar updates nog, dan wacht dit daar even op: anders opent er een oude versie.
static MenuActie web_stap(void) {
    const Stad* s = s_web_stil ? stad_op(steden_index(s_web_stad)) : gekozen();
    if (s_web == W_HAALT) {
        const NetStand st = net_stand();
        if (st == NET_BEZIG) return MENU_NIETS;
        char fout[96];
        snprintf(fout, sizeof(fout), "%s", net_fout());
        net_weg();
        s_stoppen = false;
        if (st == NET_KLAAR && s) return web_open(s->id);
        web_weg();
        if (st == NET_MIS) { s_web_zonder = true; menu_melding("Ophalen is niet gelukt", fout); }
        return MENU_NIETS;
    }
    if (s_web != W_KIJKT) return MENU_NIETS;
    const char* uitleg = "";
    if (s_web_stil && s && web_nodig(s, false, &s_web_vraag, &uitleg) && web_leeg(&s_web_vraag)) return web_open(s->id);
    if (net_stand() == NET_BEZIG) { if (net_taak() != TAAK_LIJST) bijwerken_wijk(); return MENU_NIETS; }
    if (net_stand() != NET_VRIJ) return MENU_NIETS;  // volg_net handelt hem af
    if (!s) { web_weg(); geen_stad(); return MENU_NIETS; }
    char pad[320], v[16];
    const bool eerste = !web_brewser(pad) || !web_versie("", v);
    if (!web_nodig(s, g_keuze.vanzelf && !s_web_zonder, &s_web_vraag, &uitleg)) { web_weg(); menu_melding("Het echte spel is er nog niet", uitleg); return MENU_NIETS; }
    if (web_leeg(&s_web_vraag)) return web_open(s->id);
    if (eerste) { s_web = W_VRAAGT; s_vraag = VRAAG_WEB; return MENU_NIETS; }
    if (net_haal_web(&s_web_vraag)) s_web = W_HAALT;
    else { web_weg(); menu_melding("Ophalen is niet gelukt", "Het netwerk is niet beschikbaar."); }
    return MENU_NIETS;
}
static MenuActie begin_spel(void) {
    if (!stad_speelbaar()) { geen_stad(); return MENU_NIETS; }
    if (g_keuze.echt) { web_vraag(); return MENU_NIETS; }
    return MENU_START;
}
static MenuActie kies(void) {
    switch (s_tab) {
        case TAB_STAD: {
            Stad* s = stad_op(s_rij);
            if (!s) {
                menu_zoek();
                return MENU_NIETS;
            }
            if (s->plek == PLEK_GEEN && !s->in_lijst)
                menu_melding(niet_te_halen(s), s->daar.sw == SW_NEE ? "Voor deze stad staat er geen kaart voor de Switch klaar." : "De kaart van deze stad is nu niet te bereiken. Zoek later nog eens.");
            else if (s->plek == PLEK_GEEN) haal(s);
            if (s->plek == PLEK_GEEN) return MENU_NIETS;
            snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", s->id);
            naar_tab(TAB_SPEL);
            return MENU_NIETS;
        }
        case TAB_SPEL:
            g_keuze.echt = !s_rij;
            if (g_keuze.echt) { naar_tab(TAB_START); return MENU_NIETS; }
            g_keuze.spel = s_rij - 1; snprintf(g_keuze.spel_id, sizeof(g_keuze.spel_id), "%s", spel_nu()->id); naar_tab(TAB_SPELERS); return MENU_NIETS;
        case TAB_SPELERS:
            if (s_rij == RIJ_KOPPEL) return MENU_KOPPEL;
            if (s_rij == RIJ_TRIL) { g_keuze.trillen = !g_keuze.trillen; if (g_keuze.trillen) invoer_tril(0, 0.8f); return MENU_NIETS; }
            g_keuze.spelers = s_rij + 1; naar_tab(is_race() ? TAB_BAAN : TAB_START); return MENU_NIETS;
        case TAB_BAAN: if (is_race()) g_keuze.baan = s_rij; naar_tab(TAB_START); return MENU_NIETS;
        case TAB_EXTRA: {
            Extra* e = extra_op();
            if (!e) menu_zoek();
            else if (e->niet && !e->hier[0]) menu_melding("Niet voor de Switch", "Dit pakket werkt alleen in de andere versies van het spel.");
            else if (!e->hier[0] && !e->nieuw[0]) menu_melding("Nu niet te bereiken", "Dit pakket is nu niet op te halen. Zoek later nog eens.");
            else if (!extras_zet(e, !e->aan)) menu_melding("Bewaren is niet gelukt", "De SD-kaart laat zich niet beschrijven.");
            else {
                const Stad* g = gekozen();
                extras_pas(g ? g->regio : "");  // ook als er een spel op pauze staat
            }
            return MENU_NIETS;
        }
        case TAB_TOESTEL: {
            ToestelRij t[T_AANTAL];
            const int n = toestel_rijen(t);
            switch (s_rij < n ? t[s_rij] : T_AANTAL) {
                case T_ZOEK: menu_zoek(); break;
                case T_ALLES: bijwerken_antwoord(true); break;
                case T_HERSTART: s_vraag = VRAAG_HERSTART; break;
                case T_VANZELF: g_keuze.vanzelf = !g_keuze.vanzelf; keuze_bewaar(); break;
                case T_BRON: s_vraag = VRAAG_BRON; break;
                case T_METEN: g_meetscherm = !g_meetscherm; break;
                case T_RIT: if (stad_speelbaar()) return MENU_MEETRIT; geen_stad(); break;
                case T_AANTAL: break;
            }
            return MENU_NIETS;
        }
        default:
            if (s_rij == TAB_START) return begin_spel();
            if (!g_keuze.echt || s_rij < TAB_SPELERS) naar_tab((Tab)s_rij);
            return MENU_NIETS;
    }
}
static void terug(void) {
    if (s_tab == TAB_STAD) {
        if (s_spel_loopt) { const bool klaar = s_klaar; menu_pauze(); s_klaar = klaar; s_rij = klaar ? P_OPNIEUW : P_VERDER; }
        else s_vraag = VRAAG_AFSLUITEN;
        return;
    }
    Tab t = (Tab)(s_tab - 1);
    while (tab_uit(t)) t = (Tab)(t - 1);
    naar_tab(t);
}
static void wissel(int kant) {
    int t = s_tab + kant;
    if (g_keuze.echt) while (tab_uit(t)) t += kant;  // zonder spelers en baan
    if (t >= 0 && t < TAB_AANTAL) naar_tab((Tab)t);
}
static int s_wie = 0;  // wie er het laatst op A drukte
static MenuActie stap_pauze(uint32_t k) {
    const int eerst = s_klaar ? P_OPNIEUW : P_VERDER, n = PAUZE_AANTAL - eerst;  // na afloop is er niets meer om mee verder te gaan
    if (k & K_OP) s_rij = eerst + (s_rij - eerst + n - 1) % n;
    if (k & K_NEER) s_rij = eerst + (s_rij - eerst + 1) % n;
    s_opnieuw = false;
    if (!s_klaar && (k & (K_B | K_PLUS))) { s_pauze = false; return MENU_VERDER; }
    if (!(k & K_A)) return MENU_NIETS;
    switch (s_rij) {
        case P_VERDER: s_pauze = false; return MENU_VERDER;
        case P_TERUG: spel_terug(s_wie); s_pauze = false; return MENU_VERDER;
        case P_OPNIEUW: s_opnieuw = true; s_pauze = false; return MENU_OPNIEUW;
        case P_SPEL: menu_startscherm(TAB_SPEL); return MENU_NIETS;
        case P_STAD: menu_startscherm(TAB_STAD); return MENU_NIETS;
        default: s_vraag = VRAAG_AFSLUITEN; return MENU_NIETS;
    }
}
// Verzamelt de knoppen van alle spelers; de stick en ingedrukte pijlen herhalen vanzelf.
static uint32_t toetsen(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    uint32_t k = 0, r = 0;
    for (int i = 0; i < MAX_SPELERS; i++) {
        if ((in[i].nieuw & K_A) && i < g_players) s_wie = i;
        k |= in[i].nieuw & ~(uint32_t)(K_OP | K_NEER | K_LINKS | K_RECHTS);
        r |= in[i].vast & (K_OP | K_NEER | K_LINKS | K_RECHTS);
        if (in[i].y > 0.55f) r |= K_OP;
        if (in[i].y < -0.55f) r |= K_NEER;
        if (in[i].x < -0.7f) r |= K_LINKS;
        if (in[i].x > 0.7f) r |= K_RECHTS;
        s_aan[i] = in[i].aan;
        // alleen de losse Joy-Con heeft SL en SR als schouderknoppen
        if (in[i].los) { if (in[i].nieuw & K_SL) k |= K_L; if (in[i].nieuw & K_SR) k |= K_R; }
    }
    s_los = in[0].los;
    if (r != s_richting) { k |= r & ~s_richting; s_richting = r; s_herhaal = 0.4f; }
    else if (r && (s_herhaal -= dt) <= 0.0f) { k |= r & (K_OP | K_NEER); s_herhaal = 0.11f; }
    if (k & K_MIN) k |= K_PLUS;
    if (raak->nieuw) {
        for (int i = s_n_zones - 1; i >= 0; i--) {
            const Zone* z = &s_zones[i];
            if (raak->x < z->x || raak->x >= z->x + z->w || raak->y < z->y || raak->y >= z->y + z->h) continue;
            if (z->tab >= 0) naar_tab((Tab)z->tab);
            if (z->rij >= 0) { if (s_vraag == VRAAG_MEER) s_meer = z->rij; else if (s_pauze) s_rij = z->rij; else zet_rij(z->rij); }
            k |= z->knop;
            break;
        }
    }
    return k;
}
static bool web_haalt(void) { return s_web == W_HAALT; }
MenuActie menu_stap(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    volg_net();
    const uint32_t k = toetsen(in, raak, dt);
    if (s_kop[0]) { if (k & (K_A | K_B | K_PLUS)) s_kop[0] = '\0'; return MENU_NIETS; }
    if (s_web == W_KIJKT || s_web == W_HAALT) {
        if (k & K_B) {
            if (s_web == W_KIJKT) web_weg(); else { s_stoppen = true; net_stop(); }
            return MENU_NIETS;
        }
        return web_stap();
    }
    if (haalt_stad()) { if (k & K_B) { if (s_haalt_zelf) { s_stoppen = true; net_stop(); } else s_wil[0] = '\0'; } return MENU_NIETS; }
    if (s_vraag == VRAAG_MEER) {
        const char* t[3];
        Stad* s = stad_op(s_rij);
        const int n = meer(s, t);
        if (k & K_OP) s_meer = (s_meer + n - 1) % (n ? n : 1);
        if (k & K_NEER) s_meer = (s_meer + 1) % (n ? n : 1);
        if (!n || (k & K_B)) s_vraag = VRAAG_GEEN;
        else if (k & K_A) {
            s_vraag = VRAAG_GEEN;
            if (t[s_meer][0] == 'B') haal(s);
            else if (t[s_meer][0] == 'V') s_vraag = VRAAG_WEG;
        }
        return MENU_NIETS;
    }
    if (s_vraag) {
        const Vraag v = s_vraag;
        if ((k & K_B) && v == VRAAG_UPDATE) bijwerken_antwoord(false);
        if (k & K_B) { s_vraag = VRAAG_GEEN; if (v == VRAAG_WEB) web_weg(); return MENU_NIETS; }
        if (!(k & K_A)) return MENU_NIETS;
        s_vraag = VRAAG_GEEN;
        if (v == VRAAG_UPDATE) { bijwerken_antwoord(true); return MENU_NIETS; }
        if (v == VRAAG_HERSTART) return MENU_HERSTART;
        if (v == VRAAG_WEB) {
            s_web = net_haal_web(&s_web_vraag) ? W_HAALT : W_NIETS;
            if (!web_haalt()) s_web = W_KIJKT;  // er liep net iets anders: straks nog eens
            return MENU_NIETS;
        }
        if (v == VRAAG_BRON) return MENU_TYP;
        if (v == VRAAG_AFSLUITEN) return MENU_AFSLUITEN;
        const Stad* s = stad_op(s_rij);
        if (!s || strcmp(s->id, s_op)) return MENU_NIETS;
        snprintf(s_bericht, sizeof(s_bericht), "%s is van de SD-kaart gehaald.", s->naam);
        if (!steden_verwijder(s_op)) menu_melding("Verwijderen is niet gelukt", "De SD-kaart laat zich niet beschrijven.");
        ververs();
        return MENU_NIETS;
    }
    if (s_pauze) return stap_pauze(k);

    if (k & K_PLUS) return begin_spel();
    if (k & K_B) { terug(); return MENU_NIETS; }
    if (s_tab == TAB_STAD && (k & K_LINKS)) {
        const char* t[3];
        if (meer(stad_op(s_rij), t)) { s_vraag = VRAAG_MEER; s_meer = 0; }
        return MENU_NIETS;
    }
    if (k & (K_L | K_ZL | K_LINKS)) { wissel(-1); return MENU_NIETS; }
    if (k & (K_R | K_ZR | K_RECHTS)) { wissel(1); return MENU_NIETS; }
    const int n = rijen();
    if (n && (k & K_OP)) zet_rij((s_rij + n - 1) % n);
    if (n && (k & K_NEER)) zet_rij((s_rij + 1) % n);
    if (s_tab == TAB_STAD) {
        const Stad* s = stad_op(s_rij);
        if ((k & K_X) && is_nieuwer(s)) { haal(s); return MENU_NIETS; }
        if ((k & K_Y) && kan_weg(s)) { s_vraag = VRAAG_WEG; return MENU_NIETS; }
    }
    if (s_tab == TAB_SPELERS && (k & K_X)) return MENU_KOPPEL;
    return k & K_A ? kies() : MENU_NIETS;
}

// ---- tekenen ----
static void zone(float x, float y, float w, float h, int tab, int rij, uint32_t knop) {
    if (s_n_zones < (int)(sizeof(s_zones) / sizeof(s_zones[0]))) s_zones[s_n_zones++] = (Zone){x, y, w, h, tab, rij, knop};
}
static void midden(float x, float y, int maat, Kleur k, const char* s) { ui_tekst(x - ui_breedte(maat, s) * 0.5f, y, maat, k, s); }
static void rechts(float x, float y, int maat, Kleur k, const char* s) { ui_tekst(x - ui_breedte(maat, s), y, maat, k, s); }

// Eén knop met wat hij doet; geeft de x van de volgende.
static float hulp(float x, const char* knop, const char* tekst, uint32_t code) {
    const float y = VOET_Y + 26.0f, b = strlen(knop) > 1 ? ui_breedte(2, knop) + 20.0f : 30.0f, begin = x;
    if (strlen(knop) > 1) ui_rect(x, y - 14, b, 28, WIT); else ui_rond(x + 15, y, 15, WIT);
    midden(x + b * 0.5f + 1, y - 7, 2, DONKER, knop);
    x += b + 10.0f;
    ui_tekst(x, y - 7, 2, WIT, tekst);
    x += ui_breedte(2, tekst);
    if (code) zone(begin - 8, VOET_Y, x - begin + 16, SCREEN_H - VOET_Y, -1, -1, code);
    return x + 32.0f;
}
static void voet(void) { ui_rect(0, VOET_Y, SCREEN_W, SCREEN_H - VOET_Y, DONKER); ui_rect(LINKS_X, VOET_Y, SCREEN_W - 2 * LINKS_X, 2, LIJN); }

// Een rij in een lijst: geel als de keuze erop staat, een gele rand als hij gekozen is.
static float rij(int i, int plek, bool is_gekozen, const char* naam, const char* onder, const char* eind) {
    const float y = TOP_Y + plek * RIJ_STAP;
    const bool op = i == s_rij;
    ui_rect(LINKS_X, y, LIJST_B, RIJ_H, op ? GEEL : VLAK);
    if (is_gekozen && !op) ui_rect(LINKS_X, y, 6, RIJ_H, GEEL);
    const Kleur k = op ? DONKER : WIT, z = op ? DONKER : ZACHT;
    const float ruimte = LIJST_B - 48.0f - (eind[0] ? ui_breedte(2, eind) + 24.0f : 0.0f);
    ui_tekst_in(LINKS_X + 24, y + (onder[0] ? 14 : 25), ruimte, 3, k, naam);
    if (onder[0]) ui_tekst_in(LINKS_X + 24, y + 45, ruimte, 2, z, onder);
    if (eind[0]) rechts(LINKS_X + LIJST_B - 24, y + 29, 2, k, eind);
    zone(LINKS_X, y, LIJST_B, RIJ_H, -1, i, K_A);
    return y;
}

// De kaart van een stad, met een baan erop als die er is.
static SkStand kaart(const Stad* s, float x, float y, float b, float h, int baan) {
    ui_rect(x, y, b, h, DONKER);
    const SkStand st = stadkaart(s);
    if (st == SK_BEZIG) { midden(x + b * 0.5f, y + h * 0.5f - 7, 2, ZACHT, "Kaart lezen..."); return st; }
    if (st != SK_KLAAR) return st;
    const Route* r = baan >= 0 ? stadkaart_baan(baan) : NULL;
    // zonder baan de hele stad; met een baan zo groot als past
    float mx = 0.0f, mz = 0.0f, schaal = h / 3000.0f;
    if (r && r->n) {
        float x0 = 1e9f, x1 = -1e9f, z0 = 1e9f, z1 = -1e9f;
        for (int i = 0; i < r->n; i++) {
            if (r->p[i].x < x0) x0 = r->p[i].x;
            if (r->p[i].x > x1) x1 = r->p[i].x;
            if (r->p[i].z < z0) z0 = r->p[i].z;
            if (r->p[i].z > z1) z1 = r->p[i].z;
        }
        mx = (x0 + x1) * 0.5f; mz = (z0 + z1) * 0.5f;
        const float sx = (b - 60.0f) / (x1 - x0 + 1.0f), sz = (h - 60.0f) / (z1 - z0 + 1.0f);
        schaal = sx < sz ? sx : sz;
        if (schaal > 0.6f) schaal = 0.6f;
    }
    ui_kaart(KAART_MENU, x, y, b, h, mx, mz, schaal);
    if (r && r->n) {
        #define KX(v) (x + b * 0.5f + ((v) - mx) * schaal)
        #define KY(v) (y + h * 0.5f + ((v) - mz) * schaal)
        for (int i = 0; i < r->n; i += 2) {
            const P2 p = r->p[i], q = r->p[i + 2 < r->n ? i + 2 : 0];
            ui_lijn(KX(p.x), KY(p.z), KX(q.x), KY(q.z), 5, GEEL);
        }
        ui_rond(KX(r->p[0].x), KY(r->p[0].z), 9, WIT);
        #undef KX
        #undef KY
    } else if (r) midden(x + b * 0.5f, y + h - 40, 2, GEEL, "Past niet in deze stad");
    return st;
}

static void paneel_stad(void) {
    const float x = PANEEL_X + 24, b = PANEEL_B - 48;
    const Stad* s = stad_op(s_rij);
    if (!s) {
        ui_tekst(x, TOP_Y + 28, 3, WIT, "Opnieuw zoeken");
        float y = ui_blok(x, TOP_Y + 72, b, 2, ZACHT, "Kijkt opnieuw welke steden je kunt ophalen en of er nieuwere versies zijn.");
        ui_tekst(x, y + 16, 2, WIT, "Bron");
        const char* bron = net_bron();
        ui_tekst_in(x, y + 42, b, 2, ZACHT, strncmp(bron, "https://", 8) ? bron : bron + 8);
        return;
    }
    const SkStand k = kaart(s, PANEEL_X + 24, TOP_Y + 24, b, 300, -1);
    if (k == SK_STUK || k == SK_LEEG) midden(PANEEL_X + PANEEL_B * 0.5f, TOP_Y + 156, 2, ZACHT, k == SK_STUK ? "Dit bestand is niet te lezen" : s->plek == PLEK_GEEN && !s->in_lijst ? niet_te_halen(s) : "De kaart zie je na het ophalen");
    ui_tekst_in(x, TOP_Y + 344, b, 3, WIT, s->naam);
    char t[96], m[16];
    const StadInfo* n = s->plek == PLEK_GEEN ? &s->daar : &s->hier;
    maat_tekst(m, sizeof(m), n->grootte);
    if (!n->grootte) t[0] = '\0';
    else if (n->versie[0]) snprintf(t, sizeof(t), "Versie %s, %s", n->versie, m);
    else snprintf(t, sizeof(t), "Eigen bestand, %s", m);
    ui_tekst(x, TOP_Y + 382, 2, ZACHT, t);
    ui_tekst(x, TOP_Y + 408, 2, ZACHT, s->plek == PLEK_GEEN ? s->in_lijst ? "Nog niet op dit toestel" : niet_te_halen(s) : s->plek == PLEK_SD ? "Staat op de SD-kaart" : "Zit in het programma");
    if (s->plek != PLEK_GEEN && steden_stand(s) == STAND_NIEUWERE) {
        if (versie_vergelijk(s->daar.versie, s->hier.versie)) snprintf(t, sizeof(t), "Versie %s staat klaar", s->daar.versie);
        else snprintf(t, sizeof(t), "Er staat een verbeterde kaart klaar");
        ui_tekst(x, TOP_Y + 434, 2, GEEL, t);
    }
}
static void paneel_spelers(int n) {
    const float x = PANEEL_X + 24, y = TOP_Y + 24, b = PANEEL_B - 48, h = b * 9.0f / 16.0f;
    for (int i = 0; i < (n > 2 ? 4 : n); i++) {
        float vx = x, vy = y, vb = b, vh = h;
        if (n == 2) { vh = h * 0.5f - 3; vy += i * (vh + 6); }
        if (n > 2) { vb = b * 0.5f - 3; vh = h * 0.5f - 3; vx += (i % 2) * (vb + 6); vy += (i / 2) * (vh + 6); }
        ui_rect(vx, vy, vb, vh, DONKER);
        if (i >= n) { midden(vx + vb * 0.5f, vy + vh * 0.5f - 7, 2, ZACHT, "Kaart"); continue; }
        char t[8];
        snprintf(t, sizeof(t), "%d", i + 1);
        ui_rect(vx, vy + vh - 8, vb, 8, kart_kleur(i));
        midden(vx + vb * 0.5f, vy + vh * 0.5f - 21, 5, WIT, t);
    }
    int aan = 0;
    for (int i = 0; i < MAX_SPELERS; i++) aan += s_aan[i];
    float ty = y + h + 24;
    char t[64];
    snprintf(t, sizeof(t), "%d %s verbonden", aan, aan == 1 ? "controller" : "controllers");
    ui_tekst(x, ty, 2, aan < n ? GEEL : WIT, t);
    ui_blok(x, ty + 30, b, 2, ZACHT, aan < n ? "Koppel er nog wat. Een losse Joy-Con zijwaarts telt ook mee." : "Een losse Joy-Con houd je zijwaarts. Dan zijn SL en SR de schouderknoppen.");
}
static void tab_stad(void) {
    char t[64];
    for (int p = 0; p < RIJEN && s_boven + p < rijen(); p++) {
        const int i = s_boven + p;
        const Stad* s = stad_op(i);
        if (!s) { rij(i, p, false, "Opnieuw zoeken", "", ""); continue; }
        char eind[48] = "Op toestel";
        const Stand st = steden_stand(s);
        if (st == STAND_OP_TE_HALEN) { char m[16]; maat_tekst(m, sizeof(m), s->daar.grootte); snprintf(eind, sizeof(eind), "Ophalen, %s", m); }
        else if (st == STAND_NIEUWERE) snprintf(eind, sizeof(eind), "Bijwerken");
        else if (st == STAND_NIET_TE_HALEN) snprintf(eind, sizeof(eind), "%s", niet_te_halen(s));
        const char* v = s->plek == PLEK_GEEN ? s->daar.versie : s->hier.versie;
        if (s->regio[0] && v[0]) snprintf(t, sizeof(t), "%s, versie %.10s", s->regio, v);
        else snprintf(t, sizeof(t), "%s", s->regio[0] ? s->regio : "Eigen stad");
        rij(i, p, !strcmp(s->id, g_keuze.stad), s->naam, t, eind);
    }
    // staan er meer steden dan er passen, dan zie je rechts van de lijst waar je bent
    if (rijen() > RIJEN) {
        const float h = VLAK_H * RIJEN / rijen();
        ui_rect(LINKS_X + LIJST_B + 8, TOP_Y, 6, VLAK_H, VLAK);
        ui_rect(LINKS_X + LIJST_B + 8, TOP_Y + VLAK_H * s_boven / rijen(), 6, h, ZACHT);
    }
    paneel_stad();
}
static void tab_extra(void) {
    const float x = PANEEL_X + 24, b = PANEEL_B - 48;
    if (!g_n_extras) {
        rij(0, 0, false, "Zoeken", "Kijk welke pakketten er zijn", net_stand() == NET_BEZIG ? "Bezig" : "");
        ui_tekst(x, TOP_Y + 28, 3, WIT, "Extra's");
        ui_blok(x, TOP_Y + 72, b, 2, ZACHT, "Pakketten die iets veranderen in elk spel en elke stad. Ophalen kan alleen met internet.");
        return;
    }
    const Stad* g = gekozen();
    const Extra* land = g ? extras_land(g->regio) : NULL;
    for (int p = 0; p < RIJEN && s_boven + p < g_n_extras; p++) {
        const Extra* e = &g_extras[s_boven + p];
        rij(s_boven + p, p, e->aan && (!e->land || e == land), e->naam, e == land ? "Land van je stad" : e->land ? "Land" : "Uitbreiding",
            e->hier[0] ? e->aan ? "Aan" : "Uit" : e->nieuw[0] ? "Ophalen" : e->niet ? "Niet voor de Switch" : "Nu niet te bereiken");
    }
    if (g_n_extras > RIJEN) {
        ui_rect(LINKS_X + LIJST_B + 8, TOP_Y, 6, VLAK_H, VLAK);
        ui_rect(LINKS_X + LIJST_B + 8, TOP_Y + VLAK_H * s_boven / g_n_extras, 6, VLAK_H * RIJEN / g_n_extras, ZACHT);
    }
    const Extra* e = extra_op();
    if (!e) return;
    char t[64];
    ui_tekst_in(x, TOP_Y + 28, b, 3, WIT, e->naam);
    float y = ui_blok(x, TOP_Y + 72, b, 2, ZACHT, e->uitleg);
    if (e->hier[0]) snprintf(t, sizeof(t), "Versie %s, op de SD-kaart", e->hier); else snprintf(t, sizeof(t), "Nog niet op dit toestel");
    ui_tekst(x, y + 16, 2, WIT, t);
    y = ui_blok(x, y + 48, b, 2, ZACHT, e->land ? "Komt vanzelf mee met een stad uit dit land en geldt alleen daar. Op de Switch zie je het aan de politie en de kentekens, en aan welke kant de anderen rijden."
                                              : "Geldt in elke stad en elk spel, tot je het uitzet. Op de Switch zie je het aan de karts en wie erin zitten.");
}
static void tab_toestel(void) {
    const float x = PANEEL_X + 24, b = PANEEL_B - 48;
    char t[200], m[24];
    ToestelRij r[T_AANTAL];
    const int n = toestel_rijen(r);
    // hooguit zeven rijen; er passen er zes, dus het laatste stuk schuift
    for (int p = 0; p < RIJEN && s_boven + p < n; p++) {
        const int i = s_boven + p;
        switch (r[i]) {
            case T_ZOEK: rij(i, p, false, "Nu zoeken", "Kijk of er updates of nieuwe steden zijn", net_stand() == NET_BEZIG && net_taak() == TAAK_LIJST ? "Bezig" : ""); break;
            case T_ALLES: maat_tekst(m, sizeof(m), bijwerken_samen()); rij(i, p, false, "Alles bijwerken", "", m); break;
            case T_HERSTART: snprintf(t, sizeof(t), "Versie %s staat klaar", bijwerken_klaar_programma()); rij(i, p, false, "Opnieuw starten", t, ""); break;
            case T_VANZELF: rij(i, p, false, "Vanzelf bijwerken", "Kleine updates komen binnen terwijl je kiest", g_keuze.vanzelf ? "Aan" : "Uit"); break;
            case T_BRON: rij(i, p, false, "Bron", "Waar steden en updates vandaan komen", net_eigen_bron() ? "Eigen" : "Gewoon"); break;
            case T_METEN: rij(i, p, false, "Meetscherm", "Laat tijdens het rijden de snelheid zien", g_meetscherm ? "Aan" : "Uit"); break;
            case T_RIT: rij(i, p, false, "Meetrit", "Rijdt vanzelf en meet anderhalve minuut", ""); break;
            case T_AANTAL: break;
        }
    }
    snprintf(t, sizeof(t), "Programma %s", VERSIE);
    ui_tekst(x, TOP_Y + 28, 3, WIT, t);
    snprintf(t, sizeof(t), "Spelgegevens %s%s", g_sg.versie, g_sg_van_kaart ? ", van de SD-kaart" : "");
    ui_tekst(x, TOP_Y + 64, 2, ZACHT, t);
    float y = TOP_Y + 104;
    for (int i = 0; i < bijwerken_aantal() && y < TOP_Y + 330; i++) {
        const BijDeel* d = bijwerken_deel(i);
        snprintf(t, sizeof(t), "%s %s", d->naam, d->versie);
        ui_tekst_in(x, y, b, 2, WIT, t);
        uint32_t nu, totaal;
        net_voortgang(&nu, &totaal);
        maat_tekst(m, sizeof(m), d->grootte);
        if (d->stand == BIJ_BEZIG) snprintf(t, sizeof(t), "Ophalen, %u%% van %s", (unsigned)(totaal ? 100.0f * (float)nu / (float)totaal : 0.0f), m);
        else if (d->stand == BIJ_KLAAR) snprintf(t, sizeof(t), d->taak == TAAK_PROGRAMMA ? "Klaar, gaat in bij de volgende start" : "Bijgewerkt");
        else snprintf(t, sizeof(t), "%s", d->stand == BIJ_MIS ? d->fout[0] ? d->fout : "Niet gelukt" : m);
        ui_tekst_in(x, y + 22, b, 2, d->stand == BIJ_BEZIG ? GEEL : ZACHT, t);
        y += 54;
    }
    bool gelukt;
    if (!bijwerken_aantal()) y = ui_blok(x, y, b, 2, ZACHT, bijwerken_zocht(&gelukt) && gelukt ? "Alles op dit toestel is bij." : "Er is nog niet gezocht, of er is geen internet.");
    if (!bijwerken_kan_zelf()) y = ui_blok(x, y + 14, b, 2, ZACHT, "Als losse tegel kan het programma zichzelf niet vervangen. Steden en spelgegevens werken wel bij. Open de .nro via het Homebrew Menu, dan gaat alles vanzelf.");
    if (s_weinig) ui_blok(x, y + 14, b, 2, GEEL, "Geopend vanuit het album: er is dan minder geheugen. Alles werkt, maar houd liever R ingedrukt terwijl je een gewoon spel opent.");
}
static void tab_inhoud(void) {
    const float x = PANEEL_X + 24, b = PANEEL_B - 48;
    char t[96];
    if (s_tab == TAB_STAD) { tab_stad(); return; }
    if (s_tab == TAB_EXTRA) { tab_extra(); return; }
    if (s_tab == TAB_TOESTEL) { tab_toestel(); return; }
    if (s_tab == TAB_SPEL) {
        for (int p = 0; p < RIJEN && s_boven + p < rijen(); p++) {
            const int i = s_boven + p;
            if (!i) rij(0, p, g_keuze.echt, WEB_NAAM, "De hele stad met alle spellen", "Experimenteel");
            else rij(i, p, !g_keuze.echt && i - 1 == g_keuze.spel, g_sg.spellen[i - 1].naam, g_sg.spellen[i - 1].kort, "");
        }
        if (!s_rij) {
            char v[16];
            ui_tekst(x, TOP_Y + 28, 3, WIT, WEB_NAAM);
            float y = ui_blok(x, TOP_Y + 72, b, 2, ZACHT, "Hetzelfde spel als op de computer en de telefoon: lopen, rijden, trams en treinen, in de echte stad met alle pakketten die je aanzet.");
            y = ui_blok(x, y + 16, b, 2, ZACHT, "Je speelt alleen. Welk spel je doet kies je daar. Het is nieuw op de Switch en kan haperen.");
            if (web_versie("", v)) { snprintf(t, sizeof(t), "Versie %s, op de SD-kaart", v); ui_tekst(x, y + 16, 2, WIT, t); }
            else ui_blok(x, y + 16, b, 2, WIT, "Nog niet op dit toestel. Ophalen gaat vanzelf bij Start.");
            y = TOP_Y + VLAK_H - 62;
            ui_tekst(x, y, 2, ZACHT, "Draait op Brewser");
            ui_tekst_in(x, y + 22, b, 2, ZACHT, "github.com/natureglass/Brewser");
            return;
        }
        const SpelDef* d = &g_sg.spellen[s_rij - 1];
        ui_tekst(x, TOP_Y + 28, 3, WIT, d->naam);
        float y = ui_blok(x, TOP_Y + 72, b, 2, ZACHT, d->lang);
        static const char* const BED[][2] = {{"Sturen", "Stick"}, {"Gas en rem", "A en B, of ZR en ZL"}, {"Driften", "R of SR"}, {"Grote kaart", "-"}, {"Spullen gebruiken", "X, Y, L of SL"}};
        for (int i = 0; i < (d->spullen ? 5 : 4); i++) {
            ui_tekst(x, y + 14 + i * 46, 2, WIT, BED[i][0]);
            ui_tekst(x, y + 34 + i * 46, 2, ZACHT, BED[i][1]);
        }
    } else if (s_tab == TAB_SPELERS) {
        static const char* const N[MAX_SPELERS] = {"1 speler", "2 spelers", "3 spelers", "4 spelers"};
        static const char* const O[MAX_SPELERS] = {"Het hele scherm", "Onder elkaar", "Drie vakken en een kaart", "Vier vakken"};
        for (int i = 0; i < MAX_SPELERS; i++) rij(i, i, i == g_keuze.spelers - 1, N[i], O[i], "");
        rij(RIJ_KOPPEL, RIJ_KOPPEL, false, "Controllers koppelen", "", "");
        rij(RIJ_TRIL, RIJ_TRIL, false, "Trillen", "", g_keuze.trillen ? "Aan" : "Uit");
        paneel_spelers(s_rij < MAX_SPELERS ? s_rij + 1 : g_keuze.spelers);
    } else if (s_tab == TAB_BAAN) {
        const Stad* s = gekozen();
        if (!is_race()) {
            ui_rect(LINKS_X, TOP_Y, LIJST_B, RIJ_H, VLAK);
            ui_tekst(LINKS_X + 24, TOP_Y + 29, 2, WIT, "Een baan kies je alleen bij een race.");
            kaart(s, x, TOP_Y + 24, b, VLAK_H - 48, -1);
            return;
        }
        int bn[SG_BANEN_LIJST];
        const int n = banen_hier(bn);
        const SkStand st = kaart(s, x, TOP_Y + 24, b, VLAK_H - 48, s_rij);
        for (int i = 0; i < n; i++) {
            const BaanDef* d = &g_sg.banen[bn[i]];
            const Route* r = st == SK_KLAAR ? stadkaart_baan(i) : NULL;
            if (!r) snprintf(t, sizeof(t), "Route zoeken...");
            else if (r->n) snprintf(t, sizeof(t), "%d meter over de straten", (int)(r->lengte / 10.0f + 0.5f) * 10);
            else snprintf(t, sizeof(t), "Past niet in deze stad");
            rij(i, i, i == g_keuze.baan, d->naam, t, d->thema == THEMA_NACHT ? "Nacht" : d->thema == THEMA_SCHEMER ? "Schemer" : "");
        }
    } else {
        const Stad* s = gekozen();
        int bn[SG_BANEN_LIJST];
        const int n = banen_hier(bn);
        const bool race = is_race() && n;
        snprintf(t, sizeof(t), "%d %s", g_keuze.spelers, g_keuze.spelers == 1 ? "speler" : "spelers");
        rij(TAB_STAD, 0, false, s ? s->naam : "Nieuwegein", "Stad", "Wijzigen");
        rij(TAB_SPEL, 1, false, spel_naam(), "Spel", "Wijzigen");
        rij(TAB_SPELERS, 2, false, g_keuze.echt ? "1 speler" : t, "Spelers", g_keuze.echt ? "" : "Wijzigen");
        rij(TAB_BAAN, 3, false, g_keuze.echt ? "Kies je in het spel" : race ? g_sg.banen[bn[g_keuze.baan < n ? g_keuze.baan : 0]].naam : "Geen", "Baan", race ? "Wijzigen" : "");
        // de startknop is groter dan een rij
        const float y = TOP_Y + 4 * RIJ_STAP + 16;
        const bool op = s_rij == TAB_START;
        ui_rect(LINKS_X, y, LIJST_B, 96, op ? GEEL : BLAUW);
        midden(LINKS_X + LIJST_B * 0.5f, y + 34, 4, op ? DONKER : WIT, "Start");
        zone(LINKS_X, y, LIJST_B, 96, -1, TAB_START, K_A);
        kaart(s, x, TOP_Y + 24, b, VLAK_H - 48, race ? g_keuze.baan : -1);
    }
}
static void teken_startscherm(void) {
    ui_tekst(LINKS_X, 36, 3, WIT, "Openworld Engine");
    // tabbladen, met de knoppen waarmee je wisselt aan de uiteinden
    float x = LINKS_X;
    const float y = 92;
    const char *l = s_los ? "SL" : "L", *r = s_los ? "SR" : "R";
    ui_rect(x, y - 7, 38, 28, VLAK); midden(x + 19, y, 2, WIT, l);
    zone(x - 10, y - 20, 58, 54, -1, -1, K_L);
    x += 66;
    for (int i = 0; i < TAB_AANTAL; i++) {
        const float b = ui_breedte(2, TABS[i]);
        const bool op = i == (int)s_tab, uit = tab_uit(i);
        ui_tekst(x, y, 2, op ? WIT : uit ? RGB(0x6F87B8) : ZACHT, TABS[i]);
        if (op) ui_rect(x, y + 24, b, 4, GEEL);
        zone(x - 14, y - 20, b + 28, 54, i, -1, 0);
        x += b + 44;
    }
    ui_rect(x - 14, y - 7, 38, 28, VLAK); midden(x + 5, y, 2, WIT, r);
    zone(x - 24, y - 20, 58, 54, -1, -1, K_R);
    ui_rect(LINKS_X, 134, SCREEN_W - 2 * LINKS_X, 2, LIJN);

    ui_rect(PANEEL_X, TOP_Y, PANEEL_B, VLAK_H, BLAUW);
    tab_inhoud();
    voet();
    if (s_tab == TAB_STAD || s_tab == TAB_TOESTEL) ui_tekst_in(LINKS_X, TOP_Y + VLAK_H + 8, SCREEN_W - 2 * LINKS_X, 2, ZACHT, s_bericht);
    // wat er op de achtergrond binnenkomt staat klein bovenin, op elk tabblad
    for (int i = 0; i < bijwerken_aantal(); i++) {
        const BijDeel* d = bijwerken_deel(i);
        if (d->stand != BIJ_BEZIG) continue;
        char t[96];
        uint32_t nu, totaal;
        net_voortgang(&nu, &totaal);
        snprintf(t, sizeof(t), "%s bijwerken, %u%%", d->naam, (unsigned)(totaal ? 100.0f * (float)nu / (float)totaal : 0.0f));
        rechts(SCREEN_W - LINKS_X, 44, 2, GEEL, t);
    }

    float v = LINKS_X;
    const Stad* s = s_tab == TAB_STAD ? stad_op(s_rij) : NULL;
    if (s_tab == TAB_STAD) v = hulp(v, "A", !s ? "Zoeken" : s->plek != PLEK_GEEN ? "Kiezen" : s->in_lijst ? "Ophalen" : "Uitleg", K_A);
    else if (s_tab == TAB_EXTRA) {
        const Extra* e = extra_op();
        v = hulp(v, "A", !e ? "Zoeken" : e->hier[0] ? e->aan ? "Uitzetten" : "Aanzetten" : e->nieuw[0] ? "Ophalen" : "Uitleg", K_A);
    }
    else if (s_tab == TAB_TOESTEL) {
        ToestelRij t[T_AANTAL];
        const int n = toestel_rijen(t);
        const ToestelRij r = s_rij < n ? t[s_rij] : T_ZOEK;
        v = hulp(v, "A", r == T_VANZELF ? (g_keuze.vanzelf ? "Uitzetten" : "Aanzetten") : r == T_METEN ? (g_meetscherm ? "Uitzetten" : "Aanzetten") : r == T_BRON ? "Wijzigen" : r == T_ZOEK ? "Zoeken" : r == T_ALLES ? "Bijwerken" : "Starten", K_A);
    }
    else v = hulp(v, "A", s_tab == TAB_SPELERS && s_rij == RIJ_TRIL ? (g_keuze.trillen ? "Uitzetten" : "Aanzetten") : s_tab == TAB_START ? (s_rij == TAB_START ? "Start" : "Wijzigen") : rijen() ? "Kiezen" : "Verder", K_A);
    v = hulp(v, "B", s_tab == TAB_STAD ? (s_spel_loopt ? "Terug naar het spel" : "Afsluiten") : "Terug", K_B);
    if (is_nieuwer(s)) v = hulp(v, "X", "Bijwerken", K_X);
    if (kan_weg(s)) v = hulp(v, "Y", "Verwijderen", K_Y);
    if (is_nieuwer(s) || kan_weg(s)) v = hulp(v, "<", "Meer", K_LINKS);
    v = hulp(v, s_los ? "SL SR" : "L R", "Tabblad", 0);
    hulp(v, "+", "Start", K_PLUS);
}
static void teken_pauze(void) {
    Kleur dek = DONKER;
    dek.a = 0.72f;
    ui_rect(0, 0, SCREEN_W, SCREEN_H, dek);
    const float b = 520, x = (SCREEN_W - b) * 0.5f, y = 100;
    ui_rect(x, y, b, 500, DONKER);
    ui_tekst(x + 32, y + 32, 4, WIT, s_klaar ? "Uitslag" : "Pauze");
    if (s_klaar) ui_tekst_in(x + 32, y + 92, b - 64, 3, GEEL, s_uitslag);
    for (int i = s_klaar ? P_OPNIEUW : P_VERDER; i < PAUZE_AANTAL; i++) {
        const float ry = y + 88 + i * 67;
        const bool op = i == s_rij && !s_vraag;
        ui_rect(x + 24, ry, b - 48, 60, op ? GEEL : VLAK);
        ui_tekst(x + 48, ry + 20, 3, op ? DONKER : WIT, PAUZE[i]);
        zone(x + 24, ry, b - 48, 60, -1, i, K_A);
    }
    voet();
    const float v = hulp(LINKS_X, "A", "Kiezen", K_A);
    if (!s_klaar) hulp(v, "B", "Verder spelen", K_B);
}
bool menu_is_pauze(void) { return s_pauze; }
void menu_spelhulp(bool lang) {
    Kleur vlak = DONKER;
    vlak.a = 0.82f;
    ui_rect(0, VOET_Y, !lang ? 136 : g_spel.spullen ? 830 : 600, 52, vlak);
    float x = hulp(16, "+", "Pauze", 0);
    if (!lang) return;
    x = hulp(x, "A", "Gas", 0);
    x = hulp(x, "B", "Rem", 0);
    x = hulp(x, s_los ? "SR" : "R", "Driften", 0);
    if (g_spel.spullen) x = hulp(x, "X", "Spullen gebruiken", 0);
    if (!s_los) hulp(x, "-", "Kaart", 0);
}
// Een venster over het scherm; de rest is dan niet aan te raken.
static float venster(const char* kop, float h) {
    s_n_zones = 0;
    Kleur dek = DONKER;
    dek.a = 0.8f;
    ui_rect(0, 0, SCREEN_W, SCREEN_H, dek);
    const float y = (VOET_Y - h) * 0.5f;
    ui_rect(320, y, 640, h, BLAUW);
    ui_tekst_in(360, y + 36, 560, 3, WIT, kop);
    voet();
    return y + 84;
}
static void teken_vensters(void) {
    char t[240];
    if (s_kop[0]) {
        ui_blok(360, venster(s_kop, strlen(s_tekst) > 120 ? 300 : 200), 560, 2, WIT, s_tekst);
        hulp(LINKS_X, "A", "Sluiten", K_A);
    } else if (s_web == W_KIJKT) {
        ui_blok(360, venster(WEB_NAAM, 180), 560, 2, WIT, "Kijken of alles er is...");
        hulp(LINKS_X, "B", "Annuleren", K_B);
    } else if (s_web == W_HAALT) {
        uint32_t nu, totaal;
        char a[24], c[24];
        net_voortgang(&nu, &totaal);
        const float y = venster(s_stoppen ? "Stoppen..." : "Het echte spel ophalen", 250);
        ui_rect(360, y + 4, 560, 28, DONKER);
        ui_rect(360, y + 4, totaal ? 560.0f * ((float)nu / (float)totaal) : 0.0f, 28, GEEL);
        maat_tekst(a, sizeof(a), nu);
        maat_tekst(c, sizeof(c), totaal);
        if (totaal) snprintf(t, sizeof(t), "%s van %s", a, c); else snprintf(t, sizeof(t), "Kijken wat er nodig is...");
        ui_tekst(360, y + 56, 2, WIT, t);
        ui_blok(360, y + 88, 560, 2, ZACHT, "Stop je halverwege, dan gaat het de volgende keer verder waar het was.");
        if (!s_stoppen) hulp(LINKS_X, "B", "Stoppen", K_B);
    } else if (haalt_stad()) {
        uint32_t nu = 0, totaal = 0;
        if (s_haalt_zelf) net_voortgang(&nu, &totaal);
        snprintf(t, sizeof(t), "%s ophalen", s_haalt.naam);
        const float y = venster(t, 220);
        ui_rect(360, y + 4, 560, 28, DONKER);
        ui_rect(360, y + 4, totaal ? 560.0f * ((float)nu / (float)totaal) : 0.0f, 28, GEEL);
        if (s_stoppen) snprintf(t, sizeof(t), "Stoppen...");
        else if (!nu) snprintf(t, sizeof(t), "Verbinding maken...");
        else snprintf(t, sizeof(t), "%u van %u kB", (unsigned)((nu + 512) / 1024), (unsigned)((totaal + 512) / 1024));
        ui_tekst(360, y + 56, 2, WIT, t);
        if (!s_stoppen) hulp(LINKS_X, "B", "Annuleren", K_B);
    } else if (s_vraag == VRAAG_MEER) {
        const char* m[3];
        const Stad* s = stad_op(s_rij);
        const int n = meer(s, m);
        const float y = venster(s ? s->naam : "Stad", 130 + n * 76);
        for (int i = 0; i < n; i++) {
            ui_rect(360, y + i * 76, 560, 68, i == s_meer ? GEEL : VLAK);
            ui_tekst(384, y + i * 76 + 24, 3, i == s_meer ? DONKER : WIT, m[i]);
            zone(360, y + i * 76, 560, 68, -1, i, K_A);
        }
        hulp(hulp(LINKS_X, "A", "Kiezen", K_A), "B", "Terug", K_B);
    } else if (s_vraag == VRAAG_WEG) {
        const Stad* s = stad_op(s_rij);
        snprintf(t, sizeof(t), "%s verwijderen?", s ? s->naam : "Stad");
        ui_blok(360, venster(t, 210), 560, 2, WIT,
                s && s->ook_rom ? "De versie op de SD-kaart gaat weg. De versie in het programma blijft."
                : s && s->in_lijst ? "De stad gaat van de SD-kaart af. Je kunt hem later weer ophalen."
                : "De stad gaat van de SD-kaart af. Hij staat niet in de lijst, dus ophalen kan daarna niet.");
        hulp(hulp(LINKS_X, "A", "Verwijderen", K_A), "B", "Laten staan", K_B);
    } else if (s_vraag == VRAAG_UPDATE) {
        char m[24];
        maat_tekst(m, sizeof(m), bijwerken_samen());
        snprintf(t, sizeof(t), "Er staat voor %s aan updates klaar. Je kunt intussen gewoon kiezen; begin je te rijden, dan gaat het later verder.", m);
        ui_blok(360, venster("Updates ophalen?", 220), 560, 2, WIT, t);
        hulp(hulp(LINKS_X, "A", "Ophalen", K_A), "B", "Niet nu", K_B);
    } else if (s_vraag == VRAAG_HERSTART) {
        snprintf(t, sizeof(t), "Versie %s staat klaar. Het programma sluit en gaat meteen weer open. Doe je het niet, dan gaat hij in bij de volgende start.", bijwerken_klaar_programma());
        ui_blok(360, venster("Nu opnieuw starten?", 220), 560, 2, WIT, t);
        hulp(hulp(LINKS_X, "A", "Opnieuw starten", K_A), "B", "Later", K_B);
    } else if (s_vraag == VRAAG_WEB) {
        ui_blok(360, venster("Het echte spel ophalen?", 270), 560, 2, WIT, "De eerste keer is dat ongeveer 250 MB: het spel, je stad en Brewser, het programma waarin het draait. Daarna komen alleen nieuwe stukken binnen. Houd het toestel aan de lader.");
        hulp(hulp(LINKS_X, "A", "Ophalen", K_A), "B", "Niet nu", K_B);
    } else if (s_vraag == VRAAG_BRON) {
        ui_blok(360, venster("Eigen bron", 270), 560, 2, WIT, "Vul het https-adres in van een map met een eigen overzicht. Leeg laten geeft de gewone bron. Van een bron komen steden en ook nieuwe versies van het programma, dus kies er alleen een die je vertrouwt.");
        hulp(hulp(LINKS_X, "A", "Adres typen", K_A), "B", "Terug", K_B);
    } else if (s_vraag == VRAAG_AFSLUITEN) {
        ui_blok(360, venster("Afsluiten?", 180), 560, 2, WIT, s_spel_loopt ? "Het spel dat nu loopt, stopt dan." : "Je gaat terug naar het toestel.");
        hulp(hulp(LINKS_X, "A", "Afsluiten", K_A), "B", "Terug", K_B);
    }
}
void menu_teken(void) {
    s_n_zones = 0;
    if (s_pauze) teken_pauze(); else teken_startscherm();
    teken_vensters();
}
void menu_laden(bool meetrit) {
    const Stad* s = gekozen();
    char t[96];
    snprintf(t, sizeof(t), "%s laden...", s ? s->naam : "Stad");
    midden(SCREEN_W * 0.5f, 320, 4, WIT, t);
    midden(SCREEN_W * 0.5f, 380, 2, ZACHT, meetrit ? "Meetrit" : spel_naam());
}
void menu_ritbalk(int spelers, float rest) {
    char t[96];
    Kleur vlak = DONKER;
    vlak.a = 0.82f;
    ui_rect(0, VOET_Y, SCREEN_W, SCREEN_H - VOET_Y, vlak);
    snprintf(t, sizeof(t), "Meetrit met %d %s, nog %d seconden", spelers, spelers == 1 ? "speler" : "spelers", (int)rest + 1);
    ui_tekst(LINKS_X, VOET_Y + 19, 2, WIT, t);
    hulp(900, "+", "Stoppen", 0);
}
