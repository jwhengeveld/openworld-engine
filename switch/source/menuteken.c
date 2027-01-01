// Het beeld van het startscherm. Kiest zelf niets; alles komt uit g_menu.
#include <math.h>
#include <stdio.h>
#include <string.h>
#include "bijwerken.h"
#include "keuze.h"
#include "menustand.h"
#include "net.h"
#include "starter.h"
#include "tegel.h"
#include "tekenen.h"
#include "web.h"

#define M g_menu
#define DONKER RGB(0x05132E)
#define DIEP RGB(0x0B2556)
#define SCHADUW ((Kleur){ 0.0f, 0.02f, 0.08f, 0.42f })
#define VLAK RGB(0x102D63)
#define VLAK_OP RGB(0x16397A)
#define BLAUW RGB(0x0D3B8E)
#define GEEL RGB(0xF4B91D)
#define GOUD_GLANS ((Kleur){ 0.96f, 0.73f, 0.11f, 0.35f })
#define GROEN RGB(0x1FA971)
#define HEMEL RGB(0x38BDF8)
#define ROOD RGB(0xEF4444)
#define WIT RGB(0xFFFFFF)
#define ZACHT RGB(0xB9CBEA)
#define LIJN RGB(0x2B4D8D)
#define PAD_KL(i) ((i)==0?ROOD:(i)==1?HEMEL:(i)==2?GEEL:GROEN)

#define LINKS_X 64.0f
#define LIJST_B 648.0f
#define PANEEL_X 744.0f
#define PANEEL_B 472.0f
#define TEKST_X (PANEEL_X + 24.0f)
#define TEKST_B (PANEEL_B - 48.0f)
#define TOP_Y 160.0f
#define RIJ_H 72.0f
#define RIJ_STAP 80.0f
#define VLAK_H (RIJEN * RIJ_STAP - 8.0f)
#define VOET_Y 668.0f

static const char* const TABS[TAB_AANTAL] = {"Stad", "Start", "Extra's", "Toestel"};

static void maat_tekst(char* uit, size_t n, uint32_t bytes) {
    if (bytes >= 1000000) snprintf(uit, n, "%u,%u MB", (unsigned)(bytes / 1000000), (unsigned)(bytes / 100000 % 10));
    else snprintf(uit, n, "%u kB", (unsigned)((bytes + 999) / 1000));
}
static void zone(float x, float y, float w, float h, int tab, int rij, uint32_t knop) {
    if (M.n_zones < (int)(sizeof(M.zones) / sizeof(M.zones[0]))) M.zones[M.n_zones++] = (Zone){x, y, w, h, tab, rij, knop};
}
static void midden(float x, float y, int maat, Kleur k, const char* s) { ui_tekst(x - ui_breedte(maat, s) * 0.5f, y, maat, k, s); }
static void rechts(float x, float y, int maat, Kleur k, const char* s) { ui_tekst(x - ui_breedte(maat, s), y, maat, k, s); }

// Eén knop met wat hij doet; geeft de x van de volgende.
static float hulp(float x, const char* knop, const char* tekst, uint32_t code) {
    const float y = VOET_Y + 26.0f, b = strlen(knop) > 1 ? ui_breedte(2, knop) + 22.0f : 28.0f, begin = x;
    if (strlen(knop) > 1) ui_pil(x, y - 14, b, 28, WIT); else ui_rond(x + 14, y, 14, WIT);
    midden(x + b * 0.5f + 1, y - 7, 2, DONKER, knop);
    x += b + 10.0f;
    ui_tekst(x, y - 7, 2, ZACHT, tekst);
    x += ui_breedte(2, tekst);
    if (code) zone(begin - 8, VOET_Y, x - begin + 16, SCREEN_H - VOET_Y, -1, -1, code);
    return x + 28.0f;
}
static void voet(void) {
    ui_verloop(0, VOET_Y, SCREEN_W, SCREEN_H - VOET_Y, (Kleur){ 0.02f, 0.07f, 0.18f, 0.96f }, DONKER);
    ui_rect(LINKS_X, VOET_Y, SCREEN_W - 2 * LINKS_X, 2, LIJN);
}

// Een rij in een lijst: afgeronde kaart met subtiele schaduw, gouden focusrand en gekleurde statuspil.
static void rij(int i, bool gekozen, const char* naam, const char* onder, const char* eind) {
    const float y = TOP_Y + (i - M.boven) * RIJ_STAP;
    const bool op = i == M.rij;
    const Kleur k = op ? DONKER : WIT;
    const bool is_pil = eind[0] && ui_breedte(2, eind) < 220;
    const float pil_b = is_pil ? ui_breedte(2, eind) + 24.0f : 0.0f;
    const float ruimte = LIJST_B - 54.0f - (eind[0] ? pil_b + 20.0f : 0.0f);
    ui_afgerond(LINKS_X + 2, y + 4, LIJST_B, RIJ_H, 14, SCHADUW);
    if (op) ui_afgerond(LINKS_X - 4, y - 4, LIJST_B + 8, RIJ_H + 8, 17, GOUD_GLANS);
    ui_afgerond(LINKS_X, y, LIJST_B, RIJ_H, 14, op ? GEEL : VLAK);
    if (op) ui_kader(LINKS_X, y, LIJST_B, RIJ_H, 14, 2.5f, RGB(0xFFE07D));
    else ui_kader(LINKS_X, y, LIJST_B, RIJ_H, 14, 1.5f, (Kleur){ 0.25f, 0.42f, 0.72f, 0.35f });
    if (gekozen && !op) ui_afgerond(LINKS_X + 6, y + 14, 6, RIJ_H - 28, 3, GEEL);
    ui_tekst_in(LINKS_X + 24, y + (onder[0] ? 15 : 26), ruimte, 3, k, naam);
    if (onder[0]) ui_tekst_in(LINKS_X + 24, y + 46, ruimte, 2, op ? RGB(0x233863) : ZACHT, onder);
    if (eind[0]) {
        if (is_pil) {
            Kleur pk = op ? (Kleur){ 0.03f, 0.09f, 0.22f, 0.16f } : (Kleur){ 0.22f, 0.42f, 0.72f, 0.38f };
            Kleur pt = op ? DONKER : WIT;
            if (!op) {
                if (!strcmp(eind, "Op toestel") || !strcmp(eind, "Aan")) pk = (Kleur){ 0.12f, 0.66f, 0.44f, 0.90f };
                else if (!strcmp(eind, "Bijwerken")) { pk = GEEL; pt = DONKER; }
                else if (!strcmp(eind, "Ophalen") || !strcmp(eind, "Wijzigen")) pk = (Kleur){ 0.22f, 0.74f, 0.97f, 0.26f };
            }
            ui_pil(LINKS_X + LIJST_B - 18 - pil_b, y + 22, pil_b, 28, pk);
            midden(LINKS_X + LIJST_B - 18 - pil_b * 0.5f, y + 29, 2, pt, eind);
        } else rechts(LINKS_X + LIJST_B - 24, y + 29, 2, k, eind);
    }
    zone(LINKS_X, y, LIJST_B, RIJ_H, -1, i, K_A);
}
static void kaart_paneel(void) {
    ui_afgerond(PANEEL_X + 2, TOP_Y + 4, PANEEL_B, VLAK_H, 18, SCHADUW);
    ui_afgerond(PANEEL_X, TOP_Y, PANEEL_B, VLAK_H, 18, BLAUW);
    ui_kader(PANEEL_X, TOP_Y, PANEEL_B, VLAK_H, 18, 1.5f, (Kleur){ 0.42f, 0.65f, 1.0f, 0.28f });
}
// staat er meer in de lijst dan er past, dan zie je ernaast waar je bent
static void balk(int n) {
    if (n <= RIJEN) return;
    ui_pil(LINKS_X + LIJST_B + 10, TOP_Y, 6, VLAK_H, VLAK);
    ui_pil(LINKS_X + LIJST_B + 10, TOP_Y + VLAK_H * M.boven / n, 6, VLAK_H * RIJEN / n, GEEL);
}
static float kop(const char* t) { ui_tekst_in(TEKST_X, TOP_Y + 28, TEKST_B, 3, WIT, t); ui_rect(TEKST_X, TOP_Y + 60, 48, 3, GEEL); return TOP_Y + 78; }
static const char* waar(const char* hier, const char* basis) { return hier[0] ? "Staat op de SD-kaart" : basis[0] ? "Nog niet op dit toestel" : "Nu niet te bereiken"; }

static void tab_stad(void) {
    const int n = menu_rijen();
    char t[80];
    for (int i = M.boven; i < n && i < M.boven + RIJEN; i++) {
        const Stad* s = menu_stad_op(i);
        if (!s) { rij(i, false, "Opnieuw zoeken", "", net_stand() == NET_BEZIG && net_taak() == TAAK_LIJST ? "Bezig" : ""); continue; }
        rij(i, !strcmp(s->id, g_keuze.stad), s->naam, s->regio, steden_nieuwer(s) ? "Bijwerken" : s->hier[0] ? "Op toestel" : s->basis[0] ? "Ophalen" : "Nu niet te bereiken");
    }
    balk(n);
    kaart_paneel();
    const Stad* s = menu_stad_op(M.rij);
    if (!s) {
        const float y = ui_blok(TEKST_X, kop("Opnieuw zoeken"), TEKST_B, 2, ZACHT, "Kijkt welke steden je kunt ophalen en of er nieuwere versies zijn. Daarvoor is internet nodig.");
        ui_blok(TEKST_X, y + 16, TEKST_B, 2, WIT, M.bericht);
        return;
    }
    float y = kop(s->naam);
    ui_tekst_in(TEKST_X, y, TEKST_B, 2, ZACHT, s->regio);
    ui_tekst(TEKST_X, y += 48, 2, WIT, waar(s->hier, s->basis));
    if (s->hier[0]) { snprintf(t, sizeof(t), "Versie %s", s->hier); ui_tekst(TEKST_X, y += 26, 2, ZACHT, t); }
    if (steden_nieuwer(s)) { snprintf(t, sizeof(t), "Versie %s staat klaar", s->daar); ui_tekst(TEKST_X, y += 26, 2, GEEL, t); }
    if (s->eigen) { ui_blok(TEKST_X, y + 48, TEKST_B, 2, ZACHT, "Speelt in ons eigen programma, zonder Brewser. Vrij rijden en lopen; de andere spellen volgen."); return; }
    const Extra* land = extras_land(s->regio);
    if (land) { snprintf(t, sizeof(t), "Hoort bij %s. Dat land komt vanzelf mee.", land->naam); ui_blok(TEKST_X, y + 48, TEKST_B, 2, ZACHT, t); }
}
static void tab_extra(void) {
    static const char* const SOORT[] = {"Uitbreiding", "Los spel", "Land"};
    if (!g_n_extras) {
        rij(0, false, "Zoeken", "Kijk welke pakketten er zijn", net_stand() == NET_BEZIG ? "Bezig" : "");
        kaart_paneel();
        ui_blok(TEKST_X, kop("Extra's"), TEKST_B, 2, ZACHT, "Extra spellen en dingen voor in elke stad. Ophalen kan alleen met internet.");
        return;
    }
    for (int i = M.boven; i < g_n_extras && i < M.boven + RIJEN; i++) {
        const Extra* e = &g_extras[i];
        rij(i, e->aan, e->naam, SOORT[e->land ? 2 : e->spel], e->land ? e->hier[0] ? "Op toestel" : "Vanzelf" : e->aan ? "Aan" : e->hier[0] ? "Uit" : e->basis[0] ? "Ophalen" : "Nu niet te bereiken");
    }
    balk(g_n_extras);
    kaart_paneel();
    const Extra* e = menu_extra_op(M.rij);
    if (!e) return;
    char t[64];
    float y = ui_blok(TEKST_X, kop(e->naam), TEKST_B, 2, ZACHT, e->uitleg) + 16;
    ui_tekst(TEKST_X, y, 2, WIT, waar(e->hier, e->basis));
    if (e->hier[0]) { snprintf(t, sizeof(t), "Versie %s", e->hier); ui_tekst(TEKST_X, y += 26, 2, ZACHT, t); }
    ui_blok(TEKST_X, y + 40, TEKST_B, 2, ZACHT, e->land ? "Komt vanzelf mee met een stad uit dit land." : e->spel ? "Je vindt het tussen de andere spellen, in elke stad." : "Geldt in elke stad en elk spel, tot je het uitzet.");
}
static void tab_toestel(void) {
    char t[96], m[96];
    ToestelRij r[T_AANTAL];
    const int n = menu_toestel(r);
    const BijStand b = bijwerken_stand();
    for (int i = M.boven; i < n && i < M.boven + RIJEN; i++) switch (r[i]) {
        case T_ZOEK: rij(i, false, "Nu zoeken", "Kijk of er updates of nieuwe steden zijn", net_stand() == NET_BEZIG && net_taak() == TAAK_LIJST ? "Bezig" : ""); break;
        case T_BIJ: snprintf(t, sizeof(t), "%d", M.nieuw + (b == BIJ_WACHT || b == BIJ_MIS)); rij(i, false, "Alles bijwerken", "Het spel, je steden en je extra's", t); break;
        case T_HERSTART: snprintf(t, sizeof(t), "Versie %s staat klaar", bijwerken_klaar_programma()); rij(i, false, "Opnieuw starten", t, ""); break;
        case T_VANZELF: rij(i, false, "Vanzelf bijwerken", "Haalt nieuwe versies op als je speelt", g_keuze.vanzelf ? "Aan" : "Uit"); break;
        case T_BREWSER: rij(i, false, "Spelen met", g_keuze.brewser ? "Brewser: alle spellen, maar het kan vastlopen" : "Eigen programma: snel, nog niet alle spellen", g_keuze.brewser ? "Brewser" : "Eigen"); break;
        case T_METING: rij(i, false, "Hoe liep het spel", "Laadtijd en beelden per seconde, voor de maker", ""); break;
        case T_TEGEL: rij(i, false, "Als game op je beginscherm", "Een eigen tegel tussen je andere spellen", ""); break;
        case T_BRON: rij(i, false, "Bron", "Waar steden en updates vandaan komen", net_eigen_bron() ? "Eigen" : "Gewoon"); break;
        case T_AANTAL: break;
    }
    kaart_paneel();
    float y = kop("Op dit toestel");
    snprintf(t, sizeof(t), "Startscherm %s", VERSIE);
    ui_tekst(TEKST_X, y, 2, WIT, t);
    const Deel* spel = &g_overzicht.web;
    if (spel->er) { snprintf(t, sizeof(t), "Nieuwste spel %s", spel->versie); ui_tekst(TEKST_X, y += 26, 2, WIT, t); }
    if (b == BIJ_BEZIG) {
        uint32_t nu, totaal;
        net_voortgang(&nu, &totaal);
        snprintf(m, sizeof(m), "Startscherm %s ophalen, %u%%", bijwerken_versie(), (unsigned)(totaal ? 100.0f * (float)nu / (float)totaal : 0.0f));
        ui_tekst_in(TEKST_X, y += 26, TEKST_B, 2, GEEL, m);
    } else if (b == BIJ_MIS) y = ui_blok(TEKST_X, y + 26, TEKST_B, 2, GEEL, bijwerken_fout()[0] ? bijwerken_fout() : "Het startscherm bijwerken is niet gelukt.");
    ui_blok(TEKST_X, y + 48, TEKST_B, 2, ZACHT, M.bericht);
    ui_tekst(TEKST_X, TOP_Y + VLAK_H - 62, 2, ZACHT, g_keuze.brewser ? "Het spel draait op Brewser" : "");
    if (g_keuze.brewser) ui_tekst_in(TEKST_X, TOP_Y + VLAK_H - 38, TEKST_B, 2, ZACHT, "github.com/natureglass/Brewser");
}
static void tab_start(void) {
    const Stad* s = menu_stad();
    char t[48], v[96] = "";
    const int n = menu_extras_aan();
    snprintf(t, sizeof(t), n ? "%d aan" : "Geen", n);
    size_t l = 0;
    for (int i = 0; i < g_n_extras && l < sizeof(v) - 1; i++)
        if (!g_extras[i].land && g_extras[i].aan) l += (size_t)snprintf(v + l, sizeof(v) - l, "%s%s", l ? ", " : "", g_extras[i].naam);
    rij(S_STAD, false, s ? s->naam : "Kies een stad", s ? s->regio : "", "Wijzigen");
    rij(S_EXTRA, false, "Extra's", v, t);
    // de startknop is een opvallende afgeronde hero-knop
    const float y = TOP_Y + 2 * RIJ_STAP + 24, h = 128, foto = TEKST_B * 9.0f / 16.0f;
    const bool op = M.rij == S_START;
    ui_afgerond(LINKS_X + 2, y + 6, LIJST_B, h, 18, SCHADUW);
    if (op) ui_afgerond(LINKS_X - 5, y - 5, LIJST_B + 10, h + 10, 22, GOUD_GLANS);
    ui_afgerond(LINKS_X, y, LIJST_B, h, 18, op ? GEEL : BLAUW);
    ui_kader(LINKS_X, y, LIJST_B, h, 18, 2.5f, op ? RGB(0xFFE07D) : (Kleur){ 0.45f, 0.68f, 1.0f, 0.35f });
    midden(LINKS_X + LIJST_B * 0.5f, y + h * 0.5f - 17, 5, op ? DONKER : WIT, "Spelen");
    zone(LINKS_X, y, LIJST_B, h, -1, S_START, K_A);
    ui_blok(LINKS_X + 4, y + h + 24, LIJST_B - 8, 2, M.weinig ? GEEL : ZACHT, M.start);
    // de foto ligt onder alles, dus het vlak eromheen laat hem vrij
    const bool er = ui_foto(TEKST_X, TOP_Y + 24, TEKST_B, foto);
    if (er) {
        ui_rect(PANEEL_X, TOP_Y, PANEEL_B, 24, BLAUW);
        ui_rect(PANEEL_X, TOP_Y + 24, 24, foto, BLAUW);
        ui_rect(TEKST_X + TEKST_B, TOP_Y + 24, 24, foto, BLAUW);
        ui_rect(PANEEL_X, TOP_Y + 24 + foto, PANEEL_B, VLAK_H - 24 - foto, BLAUW);
        ui_kader(TEKST_X, TOP_Y + 24, TEKST_B, foto, 4, 2.0f, (Kleur){ 1, 1, 1, 0.28f });
        ui_kader(PANEEL_X, TOP_Y, PANEEL_B, VLAK_H, 0, 1.5f, (Kleur){ 0.42f, 0.65f, 1.0f, 0.28f });
    } else kaart_paneel();
    ui_blok(TEKST_X, TOP_Y + 48 + (er ? foto : 0), TEKST_B, 2, WIT, s && s->eigen ? "Een open wereld in een echte stad. Rij, loop, vaar of race samen in 2–4 spelers splitscreen." : "Een open wereld in een echte stad. Loop rond, rijd de tram of de trein, blus een brand of race door de straten.");
    ui_blok(TEKST_X, TOP_Y + 132 + (er ? foto : 0), TEKST_B, 2, ZACHT, s && s->eigen ? "Eigen Switch-versie met native controllersteun voor losse Joy-Cons en Pro Controllers." : "Welk spel je doet, kies je straks. Dit is nieuw op de Switch en kan haperen.");
}
static void startscherm(void) {
    // Moderne diepblauwe achtergrond; laat op TAB_START de plek voor de stadfoto open zodat die scherp doorkomt
    const float fx = TEKST_X, fy = TOP_Y + 24, fw = TEKST_B, fh = TEKST_B * 9.0f / 16.0f;
    if (M.tab == TAB_START) {
        ui_verloop(0, 0, SCREEN_W, fy, DONKER, RGB(0x07193B));
        ui_verloop(0, fy + fh, SCREEN_W, SCREEN_H - (fy + fh), RGB(0x091F49), DIEP);
        ui_verloop(0, fy, fx, fh, RGB(0x07193B), RGB(0x091F49));
        ui_verloop(fx + fw, fy, SCREEN_W - (fx + fw), fh, RGB(0x07193B), RGB(0x091F49));
    } else {
        ui_verloop(0, 0, SCREEN_W, SCREEN_H, DONKER, DIEP);
    }
    ui_rect(0, 0, SCREEN_W, 4, GEEL);
    // Openworld merkbadge linksboven
    ui_afgerond(LINKS_X, 30, 38, 38, 10, GEEL);
    midden(LINKS_X + 19, 39, 3, DONKER, "O");
    ui_tekst(LINKS_X + 52, 36, 4, WIT, "Openworld");
    // Verbonden controllers P1..P4 rechtsboven
    int n_pad = 0;
    for (int i = 0; i < 4; i++) n_pad += M.pad_aan[i];
    if (n_pad == 0) n_pad = 1;
    float cx = SCREEN_W - LINKS_X;
    for (int i = 3; i >= 0; i--) {
        const bool aan = M.pad_aan[i] || (i == 0 && n_pad == 1);
        const char* lab = i == 0 ? "P1" : i == 1 ? "P2" : i == 2 ? "P3" : "P4";
        cx -= 44;
        ui_pil(cx, 36, 38, 26, aan ? PAD_KL(i) : (Kleur){ 1, 1, 1, 0.12f });
        midden(cx + 19, 42, 2, aan ? DONKER : (Kleur){ 1, 1, 1, 0.45f }, lab);
        cx -= 8;
    }
    if (net_stand() == NET_BEZIG && net_taak() == TAAK_LIJST) rechts(cx - 12, 43, 2, ZACHT, "Zoeken...");

    float x = LINKS_X;
    const float y = 92;
    ui_pil(x, y - 8, 42, 28, VLAK_OP); midden(x + 21, y - 1, 2, WIT, M.los ? "SL" : "L");
    zone(x - 10, y - 20, 62, 54, -1, -1, K_L);
    x += 58;
    for (int i = 0; i < TAB_AANTAL; i++) {
        const float b = ui_breedte(2, TABS[i]) + 28.0f;
        const bool op = i == (int)M.tab;
        if (op) ui_pil(x, y - 10, b, 34, GEEL);
        else ui_pil(x, y - 10, b, 34, (Kleur){ 1, 1, 1, 0.08f });
        midden(x + b * 0.5f, y, 2, op ? DONKER : ZACHT, TABS[i]);
        zone(x - 4, y - 20, b + 8, 54, i, -1, 0);
        x += b + 12;
    }
    ui_pil(x + 2, y - 8, 42, 28, VLAK_OP); midden(x + 23, y - 1, 2, WIT, M.los ? "SR" : "R");
    zone(x - 6, y - 20, 58, 54, -1, -1, K_R);
    ui_rect(LINKS_X, 136, SCREEN_W - 2 * LINKS_X, 2, LIJN);

    const char* a = "Kiezen";
    if (M.tab == TAB_STAD) {
        const Stad* s = menu_stad_op(M.rij);
        tab_stad();
        a = !s ? "Zoeken" : s->hier[0] ? "Kiezen" : s->basis[0] ? "Ophalen" : "Uitleg";
    } else if (M.tab == TAB_EXTRA) {
        const Extra* e = menu_extra_op(M.rij);
        tab_extra();
        a = !e ? "Zoeken" : e->land ? "Uitleg" : e->aan ? "Uitzetten" : e->hier[0] ? "Aanzetten" : e->basis[0] ? "Ophalen" : "Uitleg";
    } else if (M.tab == TAB_TOESTEL) tab_toestel();
    else { tab_start(); a = M.rij == S_START ? "Start" : "Wijzigen"; }
    voet();
    const char* m[3];
    const int n = menu_meer(m);
    float v = hulp(LINKS_X, "A", a, K_A);
    v = hulp(v, "B", M.tab == TAB_START ? "Afsluiten" : "Terug", K_B);
    if (n > 2) v = hulp(v, "X", "Bijwerken", K_X);
    if (n) v = hulp(hulp(v, "Y", "Verwijderen", K_Y), "<", "Meer", K_LINKS);
    v = hulp(v, M.los ? "SL SR" : "L R", "Tabblad", 0);
    if (M.tab != TAB_START || M.rij != S_START) hulp(v, "+", "Start", K_PLUS);
}

// Een venster over het scherm; de rest is dan niet aan te raken.
static float venster(const char* t, float h) {
    M.n_zones = 0;
    Kleur dek = DONKER;
    dek.a = 0.82f;
    ui_rect(0, 0, SCREEN_W, SCREEN_H, dek);
    const float y = (VOET_Y - h) * 0.5f;
    ui_afgerond(324, y + 6, 640, h, 20, SCHADUW);
    ui_afgerond(320, y, 640, h, 20, BLAUW);
    ui_kader(320, y, 640, h, 20, 2.0f, (Kleur){ 0.45f, 0.70f, 1.0f, 0.35f });
    ui_tekst_in(360, y + 36, 560, 3, WIT, t);
    ui_rect(360, y + 68, 48, 3, GEEL);
    voet();
    return y + 88;
}
static void vraag(const char* titel, float h, const char* tekst, const char* a, const char* b) {
    ui_blok(360, venster(titel, h), 560, 2, WIT, tekst);
    hulp(hulp(LINKS_X, "A", a, K_A), "B", b, K_B);
}
static void venster_ophalen(void) {
    char t[80], a[24], c[24];
    uint32_t nu, totaal;
    net_voortgang(&nu, &totaal);
    snprintf(t, sizeof(t), "%s %s", M.naam, M.doel == D_OPENEN ? "klaarzetten" : "ophalen");
    const float y = venster(M.stopt ? "Stoppen..." : t, 250);
    ui_pil(360, y + 4, 560, 28, DONKER);
    if (totaal) ui_pil(360, y + 4, fmaxf(28.0f, 560.0f * ((float)nu / (float)totaal)), 28, GEEL);
    maat_tekst(a, sizeof(a), nu);
    maat_tekst(c, sizeof(c), totaal);
    if (totaal) snprintf(t, sizeof(t), "%s van %s", a, c); else snprintf(t, sizeof(t), "Kijken wat er nodig is...");
    ui_tekst(360, y + 56, 2, WIT, t);
    ui_blok(360, y + 88, 560, 2, ZACHT, "Stop je halverwege, dan gaat het de volgende keer verder waar het was.");
    if (!M.stopt) hulp(LINKS_X, "B", "Stoppen", K_B);
}
static void venster_tegel(void) {
    char pad[320];
    if (!tegel_er(pad)) {
        vraag("Als game op je beginscherm", 350, "Een tegel maak je met Sphaira, een gratis programma van anderen. We halen het voor je op bij de makers (9 MB) en zetten het op je SD-kaart. Daarna staat hier wat je moet doen.", "Ophalen", "Terug");
        ui_tekst(360, 430, 2, ZACHT, "Vrije software (GPL-3.0), ongewijzigd:");
        ui_tekst(360, 456, 2, ZACHT, "github.com/NaGaa95/sphaira");
        return;
    }
    static const char* const STAP[] = {"Ga in Sphaira op Openworld staan.", "Druk op X voor de opties.", "Kies Install Forwarder en bevestig.", "Klaar: Openworld staat op je beginscherm. Begin voortaan daar."};
    float y = venster("Zo maak je de tegel", 430);
    for (int i = 0; i < 4; i++) {
        char n[2] = {(char)('1' + i), 0};
        ui_rond(376, y + 8, 16, GEEL);
        midden(377, y + 1, 2, DONKER, n);
        y = ui_blok(408, y + 1, 512, 2, WIT, STAP[i]) + 24;
    }
    ui_blok(360, y, 560, 2, ZACHT, "Zegt Sphaira dat installeren uit staat? Zet het dan aan bij de instellingen van Sphaira.");
    hulp(hulp(LINKS_X, "A", "Sphaira openen", K_A), "B", "Terug", K_B);
}
static void vensters(void) {
    char t[240];
    if (M.kop[0]) {
        ui_blok(360, venster(M.kop, strlen(M.tekst) > 120 ? 300 : 200), 560, 2, WIT, M.tekst);
        hulp(LINKS_X, "A", "Sluiten", K_A);
    } else if (M.fase == F_KIJKT) {
        ui_blok(360, venster(M.naam, 180), 560, 2, WIT, "Kijken of alles er is...");
        hulp(LINKS_X, "B", "Annuleren", K_B);
    } else if (M.fase == F_HAALT) venster_ophalen();
    else if (M.vraag == VRAAG_MEER) {
        const char* m[3];
        const int n = menu_meer(m);
        const Stad* s = M.tab == TAB_STAD ? menu_stad_op(M.rij) : NULL;
        const Extra* e = M.tab == TAB_EXTRA ? menu_extra_op(M.rij) : NULL;
        const float y = venster(s ? s->naam : e ? e->naam : "", 130 + n * 76);
        for (int i = 0; i < n; i++) {
            ui_afgerond(360, y + i * 76, 560, 66, 14, i == M.meer ? GEEL : VLAK);
            if (i == M.meer) ui_kader(360, y + i * 76, 560, 66, 14, 2.0f, RGB(0xFFE07D));
            ui_tekst(384, y + i * 76 + 24, 3, i == M.meer ? DONKER : WIT, m[i]);
            zone(360, y + i * 76, 560, 66, -1, i, K_A);
        }
        hulp(hulp(LINKS_X, "A", "Kiezen", K_A), "B", "Terug", K_B);
    } else if (M.vraag == VRAAG_WEG) vraag("Verwijderen?", 210, "Het gaat van de SD-kaart af. Je kunt het later weer ophalen.", "Verwijderen", "Laten staan");
    else if (M.vraag == VRAAG_HERSTART) {
        snprintf(t, sizeof(t), "Versie %s staat klaar. Openworld sluit en gaat meteen weer open. Doe je het niet, dan gaat hij in bij de volgende start.", bijwerken_klaar_programma());
        vraag("Nu opnieuw starten?", 220, t, "Opnieuw starten", "Later");
    } else if (M.vraag == VRAAG_EERSTE && menu_stad_doel() && menu_stad_doel()->eigen) {
        snprintf(t, sizeof(t), "Deze stad is ongeveer %d MB. Je haalt hem één keer op; daarna speel je zonder internet. Houd het toestel aan de lader.", menu_stad_doel()->eigen_mb);
        vraag("De stad ophalen?", 230, t, "Ophalen", "Niet nu");
    } else if (M.vraag == VRAAG_EERSTE) vraag("Het spel ophalen?", 270, "De eerste keer is dat ongeveer 250 MB: het spel, je stad en Brewser, het programma waarin het draait. Daarna komen alleen nieuwe stukken binnen. Houd het toestel aan de lader.", "Ophalen", "Niet nu");
    else if (M.vraag == VRAAG_BRON) vraag("Eigen bron", 270, "Vul het https-adres in van een map met een eigen overzicht. Leeg laten geeft de gewone bron. Van een bron komen steden en ook nieuwe versies van het programma, dus kies er alleen een die je vertrouwt.", "Adres typen", "Terug");
    else if (M.vraag == VRAAG_AFSLUITEN) vraag("Afsluiten?", 180, "Je gaat terug naar het toestel.", "Afsluiten", "Terug");
    else if (M.vraag == VRAAG_TEGEL) venster_tegel();
}
void menu_teken(void) {
    M.n_zones = 0;
    startscherm();
    vensters();
}
