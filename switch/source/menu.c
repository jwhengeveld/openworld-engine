#include "menu.h"
#include <stdio.h>
#include <string.h>
#include "net.h"
#include "spel.h"
#include "steden.h"
#include "tekenen.h"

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

static const char* const TABS[TAB_AANTAL] = {"Stad", "Spel", "Spelers", "Baan", "Start"};
static const char* const SPELLEN[MODE_AANTAL] = {"Kart GP", "Vrij rondrijden", "Politiejacht"};
static const char* const SPEL_KORT[MODE_AANTAL] = {"Racen op een baan door de stad", "Rijd waar je wilt", "Blijf de politie voor"};
static const char* const SPEL_LANG[MODE_AANTAL] = {
    "Race met zes karts langs de bogen. Rijd door de gele blokken voor een banaan, een schild of een turbo. Laat je de kart lang genoeg driften, dan krijg je een zetje.",
    "Geen wedstrijd en geen haast. Rijd op je gemak door de straten en bekijk de stad.",
    "De andere auto's zijn van de politie en komen achter je aan. Hoe lang blijf jij ze voor?",
};
static const char* const PAUZE[] = {"Verder", "Opnieuw", "Ander spel", "Andere stad", "Afsluiten"};
enum { PAUZE_AANTAL = 5 };

// ---- stand ----
typedef enum { VRAAG_GEEN, VRAAG_WEG, VRAAG_AFSLUITEN } Vraag;
typedef struct { float x, y, w, h; int tab, rij; uint32_t knop; } Zone;

Keuze g_keuze = {"nieuwegein", MODE_KART, 0, 1};
static bool s_pauze = false, s_spel_loopt = false;
static Tab s_tab = TAB_STAD;
static int s_rij = 0, s_boven = 0;
static char s_op[32];                 // stad waar de keuze op staat, zodat hij blijft staan als de lijst verandert
static Vraag s_vraag = VRAAG_GEEN;
static char s_kop[48], s_tekst[160];  // melding
static char s_bericht[160];           // regel onder de lijst
static bool s_stoppen = false;
static StadInfo s_haalt;
static float s_herhaal = 0.0f;
static uint32_t s_richting = 0;
static bool s_aan[MAX_SPELERS], s_los = false;
static Zone s_zones[40];
static int s_n_zones = 0;
// kaart van de stad waar de keuze op staat
static Wereld s_kaart;
static char s_kaart_pad[320], s_kaart_sha[65];

static Stad* stad_op(int i) { return i >= 0 && i < g_n_steden ? &g_steden[i] : NULL; }
static Stad* gekozen(void) { return stad_op(steden_index(g_keuze.stad)); }
static bool haalt_stad(void) { return net_stand() != NET_VRIJ && net_taak() == TAAK_STAD; }

static int rijen(void) {
    switch (s_tab) {
        case TAB_STAD: return g_n_steden + 1;  // de laatste rij haalt de lijst opnieuw op
        case TAB_SPEL: return MODE_AANTAL;
        case TAB_SPELERS: return MAX_SPELERS;
        case TAB_BAAN: return g_keuze.spel == MODE_KART ? NG_TRACK_COUNT : 0;
        default: return TAB_AANTAL;  // vier keuzes en de startknop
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
    else if (t == TAB_SPEL) r = g_keuze.spel;
    else if (t == TAB_SPELERS) r = g_keuze.spelers - 1;
    else if (t == TAB_BAAN) r = g_keuze.baan;
    else if (t == TAB_START) r = TAB_START;
    zet_rij(r);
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
    s_kaart_pad[0] = '\0';
    if (s_tab == TAB_STAD) { const int i = steden_index(op); zet_rij(i >= 0 ? i : (op[0] ? s_rij : g_n_steden)); }
}

void menu_begin(void) {
    ververs();
    if (net_haal_lijst()) snprintf(s_bericht, sizeof(s_bericht), "De lijst met steden wordt opgehaald...");
    else snprintf(s_bericht, sizeof(s_bericht), "Geen netwerk. Je speelt met de steden op dit toestel.");
}
void menu_startscherm(Tab tab) { s_pauze = false; s_vraag = VRAAG_GEEN; naar_tab(tab); }
void menu_pauze(void) { s_pauze = true; s_spel_loopt = true; s_vraag = VRAAG_GEEN; s_rij = 0; }
void menu_melding(const char* kop, const char* tekst) {
    snprintf(s_kop, sizeof(s_kop), "%s", kop);
    snprintf(s_tekst, sizeof(s_tekst), "%s", tekst);
}

// ---- stap ----
static void volg_net(void) {
    const NetStand st = net_stand();
    if (st == NET_VRIJ || st == NET_BEZIG) return;
    const NetTaak taak = net_taak();
    char fout[96];
    snprintf(fout, sizeof(fout), "%s", net_fout());
    if (taak == TAAK_LIJST) {
        const int n = st == NET_KLAAR ? steden_lijst(net_lijst()) : -1;
        net_weg();
        if (n >= 0) {
            ververs();
            int nieuw = 0;
            for (int i = 0; i < g_n_steden; i++) nieuw += steden_stand(&g_steden[i]) != STAND_OP_TOESTEL;
            if (nieuw) snprintf(s_bericht, sizeof(s_bericht), "%d %s.", nieuw, nieuw == 1 ? "stad kun je ophalen of bijwerken" : "steden kun je ophalen of bijwerken");
            else snprintf(s_bericht, sizeof(s_bericht), "Alle steden zijn bij.");
        } else if (st == NET_KLAAR) snprintf(s_bericht, sizeof(s_bericht), "De lijst is niet te lezen. Je speelt met de steden op dit toestel.");
        else snprintf(s_bericht, sizeof(s_bericht), "%s Je speelt met de steden op dit toestel.", fout);
        return;
    }
    net_weg();
    s_stoppen = false;
    if (st == NET_KLAAR) {
        snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", s_haalt.id);
        snprintf(s_bericht, sizeof(s_bericht), "%s staat op de SD-kaart.", s_haalt.naam);
        ververs();
    } else if (st == NET_MIS) menu_melding("Ophalen is niet gelukt", fout);
}
static void haal(const Stad* s) {
    if (!s || !s->in_lijst) return;
    if (net_stand() != NET_VRIJ) { menu_melding("Nog even", "De lijst wordt nog opgehaald."); return; }
    s_haalt = s->daar;
    s_stoppen = false;
    if (!net_haal_stad(&s_haalt)) menu_melding("Ophalen is niet gelukt", "Het netwerk is niet beschikbaar.");
}
static bool stad_speelbaar(void) {
    const Stad* s = gekozen();
    if (s && s->plek != PLEK_GEEN) return true;
    // zonder één enkele stad is er nog het noodstuk in het programma
    for (int i = 0; i < g_n_steden; i++) if (g_steden[i].plek != PLEK_GEEN) return false;
    return true;
}
static MenuActie begin_spel(void) {
    if (!stad_speelbaar()) { naar_tab(TAB_STAD); return MENU_NIETS; }
    return MENU_START;
}
static MenuActie kies(void) {
    switch (s_tab) {
        case TAB_STAD: {
            Stad* s = stad_op(s_rij);
            if (!s) {
                if (net_haal_lijst()) snprintf(s_bericht, sizeof(s_bericht), "De lijst met steden wordt opgehaald...");
                return MENU_NIETS;
            }
            if (s->plek == PLEK_GEEN) { haal(s); return MENU_NIETS; }
            snprintf(g_keuze.stad, sizeof(g_keuze.stad), "%s", s->id);
            naar_tab(TAB_SPEL);
            return MENU_NIETS;
        }
        case TAB_SPEL: g_keuze.spel = s_rij; naar_tab(TAB_SPELERS); return MENU_NIETS;
        case TAB_SPELERS: g_keuze.spelers = s_rij + 1; naar_tab(g_keuze.spel == MODE_KART ? TAB_BAAN : TAB_START); return MENU_NIETS;
        case TAB_BAAN: if (g_keuze.spel == MODE_KART) g_keuze.baan = s_rij; naar_tab(TAB_START); return MENU_NIETS;
        default:
            if (s_rij == TAB_START) return begin_spel();
            naar_tab((Tab)s_rij);
            return MENU_NIETS;
    }
}
static void terug(void) {
    if (s_tab == TAB_STAD) {
        if (s_spel_loopt) menu_pauze();
        else s_vraag = VRAAG_AFSLUITEN;
        return;
    }
    Tab t = (Tab)(s_tab - 1);
    if (t == TAB_BAAN && g_keuze.spel != MODE_KART) t = TAB_SPELERS;
    naar_tab(t);
}
static MenuActie stap_pauze(uint32_t k) {
    if (k & K_OP) s_rij = (s_rij + PAUZE_AANTAL - 1) % PAUZE_AANTAL;
    if (k & K_NEER) s_rij = (s_rij + 1) % PAUZE_AANTAL;
    if (k & (K_B | K_PLUS)) return MENU_VERDER;
    if (!(k & K_A)) return MENU_NIETS;
    switch (s_rij) {
        case 0: return MENU_VERDER;
        case 1: return MENU_OPNIEUW;
        case 2: menu_startscherm(TAB_SPEL); return MENU_NIETS;
        case 3: menu_startscherm(TAB_STAD); return MENU_NIETS;
        default: s_vraag = VRAAG_AFSLUITEN; return MENU_NIETS;
    }
}
// Verzamelt de knoppen van alle spelers; de stick en ingedrukte pijlen herhalen vanzelf.
static uint32_t toetsen(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    uint32_t k = 0, r = 0;
    for (int i = 0; i < MAX_SPELERS; i++) {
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
            if (z->rij >= 0) { if (s_pauze) s_rij = z->rij; else zet_rij(z->rij); }
            k |= z->knop;
            break;
        }
    }
    return k;
}
MenuActie menu_stap(const Invoer in[MAX_SPELERS], const Raak* raak, float dt) {
    volg_net();
    const uint32_t k = toetsen(in, raak, dt);
    if (s_kop[0]) { if (k & (K_A | K_B | K_PLUS)) s_kop[0] = '\0'; return MENU_NIETS; }
    if (haalt_stad()) { if (k & K_B) { s_stoppen = true; net_stop(); } return MENU_NIETS; }
    if (s_vraag) {
        if (k & K_B) s_vraag = VRAAG_GEEN;
        if (!(k & K_A)) return MENU_NIETS;
        const Vraag v = s_vraag;
        s_vraag = VRAAG_GEEN;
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
    if (k & (K_L | K_ZL | K_LINKS)) { if (s_tab > 0) naar_tab((Tab)(s_tab - 1)); return MENU_NIETS; }
    if (k & (K_R | K_ZR | K_RECHTS)) { if (s_tab < TAB_AANTAL - 1) naar_tab((Tab)(s_tab + 1)); return MENU_NIETS; }
    const int n = rijen();
    if (n && (k & K_OP)) zet_rij((s_rij + n - 1) % n);
    if (n && (k & K_NEER)) zet_rij((s_rij + 1) % n);
    if (s_tab == TAB_STAD) {
        const Stad* s = stad_op(s_rij);
        if (s && (k & K_X) && s->plek != PLEK_GEEN && steden_stand(s) == STAND_NIEUWERE) { haal(s); return MENU_NIETS; }
        if (s && (k & K_Y) && s->plek == PLEK_SD) { s_vraag = VRAAG_WEG; return MENU_NIETS; }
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

static const Wereld* kaart_van(const Stad* s) {
    char pad[320];
    if (!s || s->plek == PLEK_GEEN) return NULL;
    steden_pad(s, pad, sizeof(pad));
    if (strcmp(pad, s_kaart_pad) || strcmp(s->hier.sha256, s_kaart_sha)) {
        if (!wereld_lees(&s_kaart, pad)) wereld_vrij(&s_kaart);
        snprintf(s_kaart_pad, sizeof(s_kaart_pad), "%s", pad);
        snprintf(s_kaart_sha, sizeof(s_kaart_sha), "%s", s->hier.sha256);
    }
    return s_kaart.n_roads ? &s_kaart : NULL;
}
static void kaart(const Wereld* w, float x, float y, float b, float h, const NGTrackDef* baan) {
    ui_rect(x, y, b, h, DONKER);
    const float s = h / 2700.0f, mx = x + b * 0.5f, my = y + h * 0.5f;
    #define KX(v) (mx + (v) * s)
    #define KY(v) (my + (v) * s)
    if (w) {
        for (uint32_t i = 0; i < w->n_waters; i++) {
            const WldWater* q = &w->waters[i];
            ui_rect(KX(q->x0), KY(q->z0), (q->x1 - q->x0) * s, (q->z1 - q->z0) * s, RGB(0x2F6FC4));
        }
        for (uint32_t i = 0; i < w->n_roads; i++) {
            const WldRoad* q = &w->roads[i];
            const float x0 = KX(q->x0), y0 = KY(q->z0), x1 = KX(q->x1), y1 = KY(q->z1);
            if (x0 < x || x0 > x + b || x1 < x || x1 > x + b || y0 < y || y0 > y + h || y1 < y || y1 > y + h) continue;
            const bool groot = q->w > 6.0f;
            ui_lijn(x0, y0, x1, y1, groot ? 2.0f : 1.2f, groot ? WIT : RGB(0x7E9BD0));
        }
    }
    if (baan) {
        for (int i = 0; i < baan->count; i++) {
            const BaanPunt a = baan->pts[i], c = baan->pts[(i + 1) % baan->count];
            ui_lijn(KX(a.x), KY(a.z), KX(c.x), KY(c.z), 5, GEEL);
            ui_rond(KX(a.x), KY(a.z), i ? 5 : 9, i ? GEEL : WIT);
        }
    }
    #undef KX
    #undef KY
}
static void maat_tekst(char* uit, size_t n, uint32_t bytes) { snprintf(uit, n, "%u kB", (unsigned)((bytes + 512) / 1024)); }

static int baan_meter(const NGTrackDef* t) {
    float m = 0.0f;
    for (int j = 0; j < t->count; j++) {
        const BaanPunt a = t->pts[j], b = t->pts[(j + 1) % t->count];
        m += __builtin_sqrtf((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));
    }
    return (int)(m / 10.0f + 0.5f) * 10;
}

static void paneel_stad(void) {
    const float x = PANEEL_X + 24, b = PANEEL_B - 48;
    const Stad* s = stad_op(s_rij);
    if (!s) {
        ui_tekst(x, TOP_Y + 28, 3, WIT, "Lijst verversen");
        float y = ui_blok(x, TOP_Y + 72, b, 2, ZACHT, "Kijkt opnieuw welke steden je kunt ophalen en of er nieuwere versies zijn.");
        ui_tekst(x, y + 16, 2, WIT, "Bron");
        const char* bron = net_bron();
        ui_tekst_in(x, y + 42, b, 2, ZACHT, strncmp(bron, "https://", 8) ? bron : bron + 8);
        return;
    }
    const Wereld* w = kaart_van(s);
    kaart(w, PANEEL_X + 24, TOP_Y + 24, b, 300, NULL);
    if (!w) {
        const bool stuk = s->plek != PLEK_GEEN;
        midden(PANEEL_X + PANEEL_B * 0.5f, TOP_Y + 156, 2, ZACHT, stuk ? "Dit bestand is niet te lezen" : "De kaart zie je na het ophalen");
    }
    ui_tekst_in(x, TOP_Y + 344, b, 3, WIT, s->naam);
    char t[96], m[16];
    const StadInfo* n = s->plek == PLEK_GEEN ? &s->daar : &s->hier;
    maat_tekst(m, sizeof(m), n->grootte);
    if (n->versie[0]) snprintf(t, sizeof(t), "Versie %s, %s", n->versie, m);
    else snprintf(t, sizeof(t), "Eigen bestand, %s", m);
    ui_tekst(x, TOP_Y + 382, 2, ZACHT, t);
    ui_tekst(x, TOP_Y + 408, 2, ZACHT, s->plek == PLEK_GEEN ? "Nog niet op dit toestel" : s->plek == PLEK_SD ? "Staat op de SD-kaart" : "Zit in het programma");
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
    ui_blok(x, ty + 30, b, 2, ZACHT, aan < n ? "Koppel er nog wat met X. Een losse Joy-Con zijwaarts telt ook mee." : "Een losse Joy-Con houd je zijwaarts. Dan zijn SL en SR de schouderknoppen.");
}
static void tab_stad(void) {
    char t[64];
    for (int p = 0; p < RIJEN && s_boven + p < rijen(); p++) {
        const int i = s_boven + p;
        const Stad* s = stad_op(i);
        if (!s) { rij(i, p, false, "Lijst verversen", "", ""); continue; }
        char eind[48] = "Op toestel";
        const Stand st = steden_stand(s);
        if (st == STAND_OP_TE_HALEN) { char m[16]; maat_tekst(m, sizeof(m), s->daar.grootte); snprintf(eind, sizeof(eind), "Ophalen, %s", m); }
        else if (st == STAND_NIEUWERE) snprintf(eind, sizeof(eind), "Bijwerken");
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
static void tab_inhoud(void) {
    const float x = PANEEL_X + 24, b = PANEEL_B - 48;
    char t[96];
    if (s_tab == TAB_STAD) { tab_stad(); return; }
    if (s_tab == TAB_SPEL) {
        for (int i = 0; i < MODE_AANTAL; i++) rij(i, i, i == g_keuze.spel, SPELLEN[i], SPEL_KORT[i], "");
        ui_tekst(x, TOP_Y + 28, 3, WIT, SPELLEN[s_rij]);
        float y = ui_blok(x, TOP_Y + 72, b, 2, ZACHT, SPEL_LANG[s_rij]);
        static const char* const BED[][2] = {{"Sturen", "Stick"}, {"Gas en rem", "A en B, of ZR en ZL"}, {"Driften", "R of SR"}, {"Spullen gebruiken", "X, Y, L of SL"}};
        for (int i = 0; i < (s_rij == MODE_KART ? 4 : 3); i++) {
            ui_tekst(x, y + 24 + i * 50, 2, WIT, BED[i][0]);
            ui_tekst(x, y + 46 + i * 50, 2, ZACHT, BED[i][1]);
        }
    } else if (s_tab == TAB_SPELERS) {
        static const char* const N[MAX_SPELERS] = {"1 speler", "2 spelers", "3 spelers", "4 spelers"};
        static const char* const O[MAX_SPELERS] = {"Het hele scherm", "Onder elkaar", "Drie vakken en een kaart", "Vier vakken"};
        for (int i = 0; i < MAX_SPELERS; i++) rij(i, i, i == g_keuze.spelers - 1, N[i], O[i], "");
        paneel_spelers(s_rij + 1);
    } else if (s_tab == TAB_BAAN) {
        const Stad* s = gekozen();
        if (g_keuze.spel != MODE_KART) {
            ui_rect(LINKS_X, TOP_Y, LIJST_B, RIJ_H, VLAK);
            ui_tekst(LINKS_X + 24, TOP_Y + 29, 2, WIT, "Een baan kies je alleen bij Kart GP.");
            kaart(kaart_van(s), x, TOP_Y + 24, b, VLAK_H - 48, NULL);
            return;
        }
        const Wereld* w = kaart_van(s);
        for (int i = 0; i < NG_TRACK_COUNT; i++) {
            const NGTrackDef d = baan_voor(i, w, g_keuze.stad);
            snprintf(t, sizeof(t), "%d meter, %d bogen", baan_meter(&d), d.count);
            rij(i, i, i == g_keuze.baan, d.name, t, d.theme == 3 ? "Avond" : d.theme == 4 ? "Schemer" : "");
            if (i == s_rij) kaart(w, x, TOP_Y + 24, b, VLAK_H - 48, &d);
        }
    } else {
        const Stad* s = gekozen();
        const Wereld* w = kaart_van(s);
        const bool kart = g_keuze.spel == MODE_KART;
        const NGTrackDef d = baan_voor(g_keuze.baan, w, g_keuze.stad);
        snprintf(t, sizeof(t), "%d %s", g_keuze.spelers, g_keuze.spelers == 1 ? "speler" : "spelers");
        rij(TAB_STAD, 0, false, s ? s->naam : "Nieuwegein", "Stad", "Wijzigen");
        rij(TAB_SPEL, 1, false, SPELLEN[g_keuze.spel], "Spel", "Wijzigen");
        rij(TAB_SPELERS, 2, false, t, "Spelers", "Wijzigen");
        rij(TAB_BAAN, 3, false, kart ? d.name : "Geen", "Baan", kart ? "Wijzigen" : "");
        // de startknop is groter dan een rij
        const float y = TOP_Y + 4 * RIJ_STAP + 16;
        const bool op = s_rij == TAB_START;
        ui_rect(LINKS_X, y, LIJST_B, 96, op ? GEEL : BLAUW);
        midden(LINKS_X + LIJST_B * 0.5f, y + 34, 4, op ? DONKER : WIT, "Start");
        zone(LINKS_X, y, LIJST_B, 96, -1, TAB_START, K_A);
        kaart(w, x, TOP_Y + 24, b, VLAK_H - 48, kart ? &d : NULL);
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
        const bool op = i == (int)s_tab, uit = i == TAB_BAAN && g_keuze.spel != MODE_KART;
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
    if (s_tab == TAB_STAD) ui_tekst_in(LINKS_X, TOP_Y + VLAK_H + 8, SCREEN_W - 2 * LINKS_X, 2, ZACHT, s_bericht);

    float v = LINKS_X;
    const Stad* s = s_tab == TAB_STAD ? stad_op(s_rij) : NULL;
    if (s_tab == TAB_STAD) v = hulp(v, "A", !s ? "Verversen" : s->plek == PLEK_GEEN ? "Ophalen" : "Kiezen", K_A);
    else v = hulp(v, "A", s_tab == TAB_START ? (s_rij == TAB_START ? "Start" : "Wijzigen") : rijen() ? "Kiezen" : "Verder", K_A);
    v = hulp(v, "B", s_tab == TAB_STAD ? (s_spel_loopt ? "Terug naar het spel" : "Afsluiten") : "Terug", K_B);
    if (s && s->plek != PLEK_GEEN && steden_stand(s) == STAND_NIEUWERE) v = hulp(v, "X", "Bijwerken", K_X);
    if (s && s->plek == PLEK_SD) v = hulp(v, "Y", "Verwijderen", K_Y);
    if (s_tab == TAB_SPELERS) v = hulp(v, "X", "Controllers koppelen", K_X);
    v = hulp(v, s_los ? "SL SR" : "L R", "Tabblad", 0);
    hulp(v, "+", "Start", K_PLUS);
}
static void teken_pauze(void) {
    Kleur dek = DONKER;
    dek.a = 0.72f;
    ui_rect(0, 0, SCREEN_W, SCREEN_H, dek);
    const float b = 520, x = (SCREEN_W - b) * 0.5f, y = 100;
    ui_rect(x, y, b, 500, DONKER);
    ui_tekst(x + 32, y + 32, 4, WIT, "Pauze");
    for (int i = 0; i < PAUZE_AANTAL; i++) {
        const float ry = y + 92 + i * 76;
        const bool op = i == s_rij && !s_vraag;
        ui_rect(x + 24, ry, b - 48, 68, op ? GEEL : VLAK);
        ui_tekst(x + 48, ry + 24, 3, op ? DONKER : WIT, PAUZE[i]);
        zone(x + 24, ry, b - 48, 68, -1, i, K_A);
    }
    voet();
    hulp(hulp(LINKS_X, "A", "Kiezen", K_A), "B", "Verder spelen", K_B);
}
bool menu_is_pauze(void) { return s_pauze; }
void menu_spelhulp(bool lang) {
    Kleur vlak = DONKER;
    vlak.a = 0.82f;
    ui_rect(0, VOET_Y, !lang ? 136 : g_keuze.spel == MODE_KART ? 730 : 500, 52, vlak);
    float x = hulp(16, "+", "Pauze", 0);
    if (!lang) return;
    x = hulp(x, "A", "Gas", 0);
    x = hulp(x, "B", "Rem", 0);
    x = hulp(x, s_los ? "SR" : "R", "Driften", 0);
    if (g_keuze.spel == MODE_KART) hulp(x, "X", "Spullen gebruiken", 0);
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
    char t[128];
    if (s_kop[0]) {
        ui_blok(360, venster(s_kop, 200), 560, 2, WIT, s_tekst);
        hulp(LINKS_X, "A", "Sluiten", K_A);
    } else if (haalt_stad()) {
        uint32_t nu, totaal;
        net_voortgang(&nu, &totaal);
        snprintf(t, sizeof(t), "%s ophalen", s_haalt.naam);
        const float y = venster(t, 220);
        ui_rect(360, y + 4, 560, 28, DONKER);
        ui_rect(360, y + 4, totaal ? 560.0f * ((float)nu / (float)totaal) : 0.0f, 28, GEEL);
        if (s_stoppen) snprintf(t, sizeof(t), "Stoppen...");
        else if (!nu) snprintf(t, sizeof(t), "Verbinding maken...");
        else snprintf(t, sizeof(t), "%u van %u kB", (unsigned)((nu + 512) / 1024), (unsigned)((totaal + 512) / 1024));
        ui_tekst(360, y + 56, 2, WIT, t);
        if (!s_stoppen) hulp(LINKS_X, "B", "Annuleren", K_B);
    } else if (s_vraag == VRAAG_WEG) {
        const Stad* s = stad_op(s_rij);
        snprintf(t, sizeof(t), "%s verwijderen?", s ? s->naam : "Stad");
        ui_blok(360, venster(t, 210), 560, 2, WIT,
                s && s->ook_rom ? "De versie op de SD-kaart gaat weg. De versie in het programma blijft."
                : s && s->in_lijst ? "De stad gaat van de SD-kaart af. Je kunt hem later weer ophalen."
                : "De stad gaat van de SD-kaart af. Hij staat niet in de lijst, dus ophalen kan daarna niet.");
        hulp(hulp(LINKS_X, "A", "Verwijderen", K_A), "B", "Laten staan", K_B);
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
