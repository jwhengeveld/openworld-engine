// Zie stadspel.h.
#include "stadspel.h"
#include "draad.h"
#include "geluid.h"
#include "gl3.h"
#include "grond.h"
#include "kaart.h"
#include "platen.h"
#include "leven.h"
#include "rijtuig.h"
#include "speler.h"
#include "taak.h"
#include "tekenen.h"
#include "trams.h"
#include "treinen.h"
#include "vakken.h"
#include "verkeer.h"
#include "wegen.h"
#include "wiskunde.h"
#include <stdio.h>
#include <string.h>

#define WIT RGB(0xffffff)
#define DONKER ((Kleur){ 0.03f, 0.06f, 0.12f, 0.78f })
#define GEEL RGB(0xffc83d)

enum { LAAD, SPEEL, PAUZE, KAART, KIES, LOBBY, MIS };
static int s_stand, s_regel, s_laadt; static float s_tijd, s_start[4], s_klaar, s_uitleg;
static TaakSoort s_soort; static int s_keus, s_kart_n = 1;      // s_kart_n: 1..4 spelers in splitscreen karten
static bool in_all_aan[MAX_SPELERS], in_all_los[MAX_SPELERS];
static bool s_vakken, s_reis;      // s_reis: de speler gaat naar een andere plek, het laadscherm komt dus na het begin
static float s_schaal, s_gem, s_wacht, s_plafond;    // hoe groot de stad getekend wordt, en hoe lang een beeld gemiddeld duurt
static VSpeler s_v;

static const char* s_fout;
static int s_beelden; static float s_som, s_hoogst;    // voor het verslag

bool stadspel_speelt(void) { return s_stand == SPEEL || s_stand == PAUZE || s_stand == KAART || s_stand == KIES || s_stand == LOBBY; }
const char* stadspel_fout(void) { return s_fout; }
static void verslag(const char* wat) { fprintf(stderr, "%s\n", wat); }
// Elke tien tellen een regel: hoe snel, en of het rekenen of het tekenen de tijd kost.
static void meet(float echt, double werk) {
    static float tijd, som_werk; static int n;
    tijd += echt; som_werk += (float)werk; n++;
    if (tijd < 10) return;
    fprintf(stderr, "%.0f per tel, rekenen %.1f ms, %d keer, %d driehoeken, stad op %.0f%%, grof %.2f, bij %.0f %.0f\n", (float)n / tijd, som_werk / (float)n, g_telling.keer,
            g_telling.drie, s_schaal * 100, g_grof, g_ik.x, g_ik.z);
    tijd = som_werk = 0; n = 0;
}
bool stadspel_begin(const char* map) {
    Pak p;
    s_fout = NULL; s_beelden = 0; s_som = s_hoogst = 0;
    pak_bundel(map);
    s_stand = LAAD; s_laadt = 0; s_tijd = s_klaar = 0; s_vakken = false; s_regel = 0; s_uitleg = 14;
    s_schaal = 0.8f; s_plafond = 1; s_gem = 1 / 30.0f; s_wacht = 1; g_grof = 1.3f;
    s_reis = false;
    const bool goed = schilder_begin(map, &p) && wegen_lees(&p);
    if (goed) pak_f32s(&p, s_start, 4);
    if (p.b) pak_dicht(&p);
    verslag(goed ? "basis goed" : "basis.bin niet te lezen");
    if (!goed || !leven_begin(map) || !grond_begin(map) || !vakken_begin(map)) { verslag("leven, grond of vast niet te lezen"); s_stand = MIS; return false; }
    verslag(kaart_begin(map) ? "begin goed" : "begin goed, zonder kaart");
    rijtuig_begin(map); treinstel_begin(map);
    s_vakken = true;
    grond_plek(s_start[2], s_start[3]); vakken_plek(s_start[2], s_start[3], 0, 0);
    return true;
}
void stadspel_einde(void) {
    if (stadspel_speelt() || s_reis) {
        geluid_einde();
        verkeer_einde();
        fprintf(stderr, "%d beelden, gemiddeld %.1f ms, hoogste %.0f ms, stad op %.0f%%, grof %.2f\n", s_beelden, s_beelden ? s_som / (float)s_beelden * 1000 : 0, s_hoogst * 1000, s_schaal * 100, g_grof);
    }
    if (s_vakken) vakken_einde();
    taak_stop(); g_trams = 0; rijtuig_einde(); treinstel_einde(); kaart_einde(); grond_einde(); leven_einde(); wegen_einde(); schilder_einde();
    pak_bundel("");
    s_vakken = false; s_stand = MIS;
    glBindVertexArray(0);
}
static void laadscherm(float deel) {
    tekenen_leeg(RGB(0x05132E));
    ui_verloop(0, 0, 1280, 720, RGB(0x05132E), RGB(0x0B2556));
    ui_rect(0, 0, 1280, 4, GEEL);
    ui_afgerond(96, 290, 48, 48, 12, GEEL);
    ui_tekst(120 - ui_breedte(4, "O") * 0.5f, 300, 4, RGB(0x05132E), "O");
    ui_tekst(164, 296, 6, WIT, g_stad.naam);
    ui_pil(96, 386, 1088, 12, (Kleur){ 1, 1, 1, 0.16f });
    ui_pil(96, 386, fmaxf(12.0f, 1088.0f * clampf(deel, 0, 1)), 12, GEEL);
    ui_tekst(96, 418, 2, RGB(0xB9CBEA), deel < 0.6f ? "Shaders klaarzetten..." : "Stad rondom de startplek laden...");
    tekenen_klaar();
}
static void begin_spel(void) {
    if (s_reis) {      // te voet of in dezelfde auto verder op de nieuwe plek
        s_reis = false;
        const SpelerStand st = g_ik.stand;
        g_ik.x = s_start[2]; g_ik.z = s_start[3]; g_ik.lucht = g_ik.vy = 0;
        speler_op_weg();
        if (st == S_LOPEN) { g_ik.x += sinf(g_ik.h) * 4; g_ik.z += cosf(g_ik.h) * 4; g_ik.y = grond(g_ik.x, g_ik.z, g_ik.y + 1).h; }
        g_ik.kijk = g_ik.h - PI_F / 2;
        verkeer_begin();
        s_stand = SPEEL;
        taak_begin();
        return;
    }
    speler_begin(s_start[2], s_start[3], 0, 1);
    static const float ROOD[3] = { 0.32f, 0.015f, 0.015f };
    const int a = wagen_nr("mini21");
    speler_auto(a < 0 ? 0 : a, ROOD);
    speler_op_weg();
    verkeer_begin();
    trams_begin(); treinen_begin();
    geluid_begin();
    s_stand = SPEEL; s_tijd = 13;
    verslag("spelen");
}
// De stad rond (x, z) klaarzetten en daar verder spelen. Het verkeer begint opnieuw, want dat hoort bij de oude plek.
void stadspel_reis(float x, float z) {
    float y, h;
    if (!weg_bij(x, z, 400, W_AUTO, NULL, NULL, &x, &y, &z, &h)) { s_stand = SPEEL; return; }
    verkeer_einde();
    s_reis = true; s_start[2] = x; s_start[3] = z;
    s_stand = LAAD; s_laadt = 1; s_klaar = 0; g_ik.klap = 0;
    g_ik.v = g_ik.vx = g_ik.vz = 0;
}
static void laden(void) {
    // eerst de shaders, dan de tegels rond het begin; daarna nog even de platen, anders begin je in een grijze stad
    if (s_laadt == 0) { const float d = schilder_klaarzetten(); laadscherm(d * 0.6f); if (d >= 1) { s_laadt = 1; verslag("shaders goed"); } return; }
    vakken_plek(s_start[2], s_start[3], 0, 0);
    if (s_reis) grond_plek(s_start[2], s_start[3]);
    static int meest;
    const int nog = vakken_kaart(6u << 20);
    if (s_laadt == 1) { s_laadt = 2; meest = nog > 0 ? nog : 1; }
    if (nog > meest) meest = nog;
    // en de platen die erbij horen
    const int platen = platen_nog();
    for (int i = 0; i < 3 && platen; i++) platen_kaart();
    if (nog == 0 && !platen && grond_er(s_start[2], s_start[3])) s_klaar += 1;
    laadscherm(0.6f + 0.4f * (1 - fmaxf((float)nog / (float)meest, fminf(1, (float)platen / 200))));
    if (s_klaar > 3) begin_spel();
}
// Zo groot mogelijk tekenen en toch vloeiend blijven: wordt het te zwaar, dan eerst minder beeldpunten en klein spul eerder weg.
static void kwaliteit(float dt) {
    s_gem += (dt - s_gem) * 0.06f;
    if ((s_wacht -= dt) > 0) return;
    if (s_gem > 0.0365f && s_schaal > 0.5f) { s_plafond = s_schaal; s_schaal -= 0.08f; g_grof = fminf(2.4f, g_grof + 0.18f); s_wacht = 1.2f; }
    else if (s_gem < 0.0195f && s_schaal < 1) {
        // niet meteen terug naar wat net te zwaar was
        const float doel = s_schaal + 0.08f;
        if (doel < s_plafond - 0.01f || s_plafond >= 1) { s_schaal = fminf(1, doel); g_grof = fmaxf(1, g_grof - 0.18f); }
        else s_plafond = fminf(1, s_plafond + 0.02f);
        s_wacht = 2.5f;
    }
}
static void klank(void) {
    static int s_pas;
    const Klank k = { g_ik.v, g_ik.gas, g_ik.slip, g_ik.stand != S_LOPEN && g_taak != T_TRAM && g_taak != T_TREIN, g_ik.soort >= 0 && g_wagen[g_ik.soort].groot, g_ik.water, s_stand != SPEEL, taak_sirene(), g_taak == T_TRAM || g_taak == T_TREIN, g_taak == T_KART ? 0 : treinen_bel() };
    geluid_zet(&k);
    if (g_ik.klap > 0) { geluid_klap(g_ik.klap / 14); g_ik.klap = 0; }
    // twee voetstappen in elke ronde van de beweging
    const int pas = (int)floorf(g_ik.fase * 2);
    if (pas != s_pas && g_ik.stand == S_LOPEN && g_ik.v > 0.3f && g_ik.lucht < 0.1f) geluid_stap();
    s_pas = pas;
}
static void tekst_midden(float y, int maat, Kleur k, const char* t) { ui_tekst(640 - ui_breedte(maat, t) / 2, y, maat, k, t); }
static void regel(float y, const char* t) {
    const float b = ui_breedte(3, t) + 48;
    ui_pil(640 - b / 2, y, b, 46, DONKER);
    ui_kader(640 - b / 2, y, b, 46, 23, 1.5f, (Kleur){ 1, 1, 1, 0.18f });
    tekst_midden(y + 14, 3, WIT, t);
}
static void meters(void) {
    kaart_klein(g_ik.x, g_ik.z, g_ik.h);
    if (g_ik.stand != S_LOPEN && !taak_meter()) {
        char t[24];
        const float kmh = fabsf(g_ik.v) * 3.6f;
        snprintf(t, sizeof(t), "%d", (int)(kmh + 0.5f));
        ui_afgerond(1060, 616, 192, 74, 16, DONKER);
        ui_kader(1060, 616, 192, 74, 16, 1.5f, (Kleur){ 1, 1, 1, 0.20f });
        ui_tekst(1164 - ui_breedte(6, t), 628, 6, WIT, t);
        ui_tekst(1174, 646, 2, (Kleur){ 1, 1, 1, 0.75f }, "km/u");
        ui_pil(1078, 672, 156, 6, (Kleur){ 1, 1, 1, 0.16f });
        ui_pil(1078, 672, fmaxf(6.0f, 156.0f * clampf(kmh / 140.0f, 0, 1)), 6, GEEL);
    }
    if (g_ik.water && g_ik.stand == S_AUTO) regel(620, "Je ligt in het water. B zet je terug op de weg");
    else if (s_uitleg > 0) regel(30, g_ik.stand == S_AUTO ? "ZR gas   ZL rem   B handrem   Y uitstappen   - kaart   + menu" : "B rennen   A springen   Y instappen   - kaart   + menu");
    else if (speler_instap()) regel(620, "Y instappen");
}
enum { M_VERDER, M_SPEL, M_KAART, M_WEG, M_AUTO, M_STOP, REGELS };
static const char* MENU[] = { "Verder", "Spellen", "Kaart en straten", "Terug op de weg", "Andere auto", "Stoppen" };
static SpelVraag pauze(const Invoer* k) {
    static float s_oud;
    if ((k->nieuw & K_NEER) || (k->y < -0.5f && s_oud >= -0.5f)) s_regel = (s_regel + 1) % REGELS;
    if ((k->nieuw & K_OP) || (k->y > 0.5f && s_oud <= 0.5f)) s_regel = (s_regel + REGELS - 1) % REGELS;
    s_oud = k->y;
    if (k->nieuw & (K_B | K_PLUS)) { s_stand = SPEEL; return SPEL_DOOR; }
    if (!(k->nieuw & K_A)) return SPEL_DOOR;
    if (s_regel == M_STOP) return SPEL_STOP;
    if (s_regel == M_SPEL && kaart_er()) { s_stand = KIES; s_soort = T_GEEN; s_keus = 0; return SPEL_DOOR; }
    if (s_regel == M_KAART && kaart_er()) { kaart_open(g_ik.x, g_ik.z); s_stand = KAART; return SPEL_DOOR; }
    if (s_regel == M_WEG) speler_op_weg();
    if (s_regel == M_AUTO && g_taak != T_GEEN) taak_stop();
    if (s_regel == M_AUTO) {
        int s = g_ik.soort;
        do s = (s + 1) % g_wagens; while (!strcmp(g_wagen[s].soort, "fiets"));
        const float K[3] = { 0.03f, 0.10f, 0.24f };
        if (g_ik.stand != S_AUTO) speler_op_weg();
        speler_auto(s, K);
        return SPEL_DOOR;
    }
    s_stand = SPEEL;
    return SPEL_DOOR;
}
// Kiezen wat je gaat doen: eerst het spel, dan de baan of de lijn.
static void kies(const Invoer* k) {
    static float s_oud; static TaakSoort s_kan[TAKEN];
    int n = 0;
    if (s_soort == T_GEEN) { for (int i = 0; i < TAKEN; i++) if (taak_keuzes((TaakSoort)i)) s_kan[n++] = (TaakSoort)i; }
    else n = taak_keuzes(s_soort);
    if ((k->nieuw & K_NEER) || (k->y < -0.5f && s_oud >= -0.5f)) s_keus = (s_keus + 1) % n;
    if ((k->nieuw & K_OP) || (k->y > 0.5f && s_oud <= 0.5f)) s_keus = (s_keus + n - 1) % n;
    s_oud = k->y;
    if (k->nieuw & K_R) s_keus = s_keus + 8 < n ? s_keus + 8 : n - 1;
    if (k->nieuw & K_L) s_keus = s_keus > 8 ? s_keus - 8 : 0;
    if (k->nieuw & K_PLUS) { s_stand = SPEEL; return; }
    if (k->nieuw & K_B) { if (s_soort == T_GEEN) s_stand = PAUZE; else { s_soort = T_GEEN; s_keus = 0; } return; }
    if (!(k->nieuw & K_A)) return;
    if (s_soort == T_GEEN) {
        const TaakSoort t = s_kan[s_keus];
        if (t == T_GEEN) { taak_stop(); s_stand = SPEEL; return; }
        if (taak_keuzes(t) > 1) { s_soort = t; s_keus = 0; return; }
        s_soort = t; s_keus = 0;
    }
    if (s_soort == T_KART) {
        int verbonden = 0;
        for (int i = 0; i < MAX_SPELERS; i++) verbonden += in_all_aan[i];
        s_kart_n = verbonden >= 1 && verbonden <= 4 ? verbonden : 1;
        s_stand = LOBBY;
        return;
    }
    float x, z;
    if (!taak_kies(s_soort, s_keus, &x, &z)) return;
    taak_stop();
    s_uitleg = 0;
    stadspel_reis(x, z);
}
static void lobby(const Invoer* k) {
    if (k->nieuw & (K_LINKS | K_L)) s_kart_n = s_kart_n > 1 ? s_kart_n - 1 : 4;
    if (k->nieuw & (K_RECHTS | K_R)) s_kart_n = s_kart_n < 4 ? s_kart_n + 1 : 1;
    if (k->nieuw & K_B) { s_stand = KIES; return; }
    if (k->nieuw & K_PLUS) { s_stand = SPEEL; return; }
    if (!(k->nieuw & K_A)) return;
    taak_kart_spelers(s_kart_n);
    float x, z;
    if (!taak_kies(T_KART, s_keus, &x, &z)) { s_stand = KIES; return; }
    taak_stop();
    s_uitleg = 0;
    stadspel_reis(x, z);
}
static void lobby_teken(void) {
    static const Kleur PK[4] = { {0.94f,0.27f,0.27f,1}, {0.22f,0.74f,0.97f,1}, {0.96f,0.73f,0.11f,1}, {0.12f,0.66f,0.44f,1} };
    ui_rect(0, 0, 1280, 720, (Kleur){ 0.02f, 0.05f, 0.14f, 0.80f });
    ui_afgerond(120, 72, 1040, 576, 24, RGB(0x0B224E));
    ui_kader(120, 72, 1040, 576, 24, 2.0f, (Kleur){ 0.45f, 0.70f, 1.0f, 0.35f });
    ui_tekst(172, 114, 5, WIT, "Karten — Splitscreen");
    ui_rect(172, 162, 64, 4, GEEL);
    char bnaam[80];
    taak_keus(T_KART, s_keus, bnaam, sizeof(bnaam));
    ui_tekst(256, 152, 2, RGB(0xB9CBEA), bnaam);

    // 1..4 Spelers keuze-pillen
    for (int i = 1; i <= 4; i++) {
        const float px = 172 + (float)(i - 1) * 236, py = 200;
        const bool op = i == s_kart_n;
        ui_afgerond(px, py, 212, 66, 14, op ? GEEL : RGB(0x133370));
        if (op) ui_kader(px, py, 212, 66, 14, 2.5f, RGB(0xFFE07D));
        char lb[24];
        snprintf(lb, sizeof(lb), i == 1 ? "1 Speler" : "%d Spelers", i);
        ui_tekst(px + 106 - ui_breedte(3, lb) * 0.5f, py + 23, 3, op ? RGB(0x05132E) : WIT, lb);
    }

    // Controller-kaarten P1..P4
    for (int p = 0; p < 4; p++) {
        const float cx = 172 + (float)p * 236, cy = 296;
        const bool actief = p < s_kart_n;
        const bool aan = in_all_aan[p] || (p == 0 && !in_all_aan[0]);
        ui_afgerond(cx, cy, 212, 188, 16, actief ? RGB(0x112E66) : (Kleur){ 1, 1, 1, 0.04f });
        ui_kader(cx, cy, 212, 188, 16, actief ? 2.5f : 1.0f, actief ? PK[p] : (Kleur){ 1, 1, 1, 0.12f });
        ui_pil(cx + 20, cy + 20, 52, 30, actief ? PK[p] : (Kleur){ 1, 1, 1, 0.15f });
        char pl[8]; snprintf(pl, sizeof(pl), "P%d", p + 1);
        ui_tekst(cx + 46 - ui_breedte(2, pl) * 0.5f, cy + 28, 2, actief ? RGB(0x05132E) : RGB(0x94A3B8), pl);
        ui_tekst(cx + 20, cy + 72, 2, actief ? WIT : RGB(0x64748B), !actief ? "AI Racer" : aan ? (in_all_los[p] ? "Losse Joy-Con" : "Controller") : "Wacht op pad");
        if (actief) {
            ui_tekst(cx + 20, cy + 108, 2, RGB(0xB9CBEA), in_all_los[p] ? "A gas   B rem" : "ZR gas   ZL rem");
            ui_tekst(cx + 20, cy + 132, 2, RGB(0xB9CBEA), in_all_los[p] ? "SR drift SL item" : "B/R drift A/L item");
            ui_tekst(cx + 20, cy + 156, 2, RGB(0x94A3B8), in_all_los[p] ? "Y terug op baan" : "X terug  RS camera");
        }
    }

    ui_pil(172, 540, 260, 56, GEEL);
    ui_tekst(302 - ui_breedte(3, "A  Start race") * 0.5f, 558, 3, RGB(0x05132E), "A  Start race");
    ui_tekst(460, 558, 2, RGB(0xB9CBEA), "Links/Rechts of L/R: aantal spelers     B: terug");
}
static void kies_teken(void) {
    ui_rect(0, 0, 1280, 720, (Kleur){ 0.02f, 0.05f, 0.14f, 0.78f });
    ui_afgerond(72, 48, 704, 624, 22, RGB(0x0B224E));
    ui_kader(72, 48, 704, 624, 22, 1.5f, (Kleur){ 0.45f, 0.70f, 1.0f, 0.30f });
    ui_tekst(104, 76, 5, WIT, s_soort == T_GEEN ? "Spellen" : taak_naam(s_soort));
    ui_rect(104, 124, 54, 4, GEEL);
    int n = 0; char t[64][80];
    if (s_soort == T_GEEN) { for (int i = 0; i < TAKEN; i++) if (taak_keuzes((TaakSoort)i)) snprintf(t[n++], 80, "%s", taak_naam((TaakSoort)i)); }
    else for (n = 0; n < taak_keuzes(s_soort) && n < 64; n++) taak_keus(s_soort, n, t[n], 80);
    const int van = n <= 8 || s_keus < 4 ? 0 : s_keus > n - 5 ? n - 8 : s_keus - 4;
    for (int i = 0; i < 8 && van + i < n; i++) {
        const float y = 148 + 60 * (float)i; const bool ik = van + i == s_keus;
        ui_afgerond(100, y, 648, 52, 12, ik ? GEEL : RGB(0x133370));
        if (ik) ui_kader(100, y, 648, 52, 12, 2.0f, RGB(0xFFE07D));
        ui_tekst_in(124, y + 17, 600, 3, ik ? RGB(0x05132E) : WIT, t[van + i]);
    }
    ui_tekst(104, 636, 2, (Kleur){ 1, 1, 1, 0.72f }, n > 8 ? "A kiezen   B terug   L en R pagina" : "A kiezen   B terug");
}
static void menu(void) {
    ui_rect(0, 0, 1280, 720, (Kleur){ 0.02f, 0.05f, 0.14f, 0.72f });
    ui_afgerond(72, 92, 504, 560, 22, RGB(0x0B224E));
    ui_kader(72, 92, 504, 560, 22, 1.5f, (Kleur){ 0.45f, 0.70f, 1.0f, 0.30f });
    ui_tekst(108, 128, 5, WIT, g_stad.naam);
    ui_rect(108, 174, 52, 4, GEEL);
    for (int i = 0; i < REGELS; i++) {
        const float y = 204 + 68 * (float)i;
        const bool ik = i == s_regel;
        ui_afgerond(104, y, 440, 56, 12, ik ? GEEL : RGB(0x133370));
        if (ik) ui_kader(104, y, 440, 56, 12, 2.0f, RGB(0xFFE07D));
        ui_tekst(130, y + 19, 3, ik ? RGB(0x05132E) : WIT, MENU[i]);
    }
    char t[96];
    snprintf(t, sizeof(t), "%.0f FPS   stad op %.0f%%", 1 / fmaxf(0.001f, s_gem), s_schaal * 100);
    ui_pil(104, 608, 250, 28, (Kleur){ 1, 1, 1, 0.10f });
    ui_tekst(120, 615, 2, (Kleur){ 1, 1, 1, 0.78f }, t);
}
static void verkeer_teken(void) {
    const Drukte* d = verkeer();
    for (int i = 0; i < d->na; i++) {
        const VAuto* a = &d->a[i];
        const WagenSoort* t = &g_wagen[a->soort];
        const WagenStand w = { a->x, a->y, a->z, a->h, a->op, 0, { a->kleur[0], a->kleur[1], a->kleur[2] }, a->weg, (float)(a->id % 997) * 0.998f + 0.001f,
            clampf(a->stuur, -0.7f, 0.7f) + (a->staat ? -10 : a->rem ? 10 : 0), (float)a->licht, false };
        if (!schilder_te_zien(a->x, a->y + 1, a->z, t->L)) continue;
        leven_wagen(a->soort, &w, false);
        const float dx = a->x - g_ik.x, dz = a->z - g_ik.z, v = sqrtf(dx * dx + dz * dz);
        if (v < 95) leven_schaduw(a->x, a->y, a->z, a->h, tanf(a->op), t->L / 2 - 0.06f, t->half + 0.02f, 0.82f * (1 - v / 130));
        if (v < 22 && !a->staat && a->wie >= 0) {
            const float c = cosf(a->h), s = -sinf(a->h);
            const MensStand m = { a->x + c * t->oog[0] - s * t->oog[2], a->y + t->oog[1], a->z + s * t->oog[0] + c * t->oog[2], a->h, 1, a->op, 0, 0, NULL, NULL };
            leven_bestuurder(a->wie, a->soort, &m);
        }
    }
    for (int i = 0; i < d->nf; i++) {
        const VFiets* f = &d->f[i];
        const WagenStand w = { f->x, f->y, f->z, f->h, 0, f->helt, { f->kleur[0], f->kleur[1], f->kleur[2] }, f->weg, 0.3f + 0.01f * (float)i, -f->helt * 1.6f, 0, false };
        leven_wagen(f->soort, &w, false);
        const MensStand m = { f->x, f->y, f->z, f->h, 1, 0, f->helt, 0, KLEREN[i % 12], KLEREN[12 + i % 6] };
        leven_mens(f->wie, H_FIETS, f->weg / leven_pas(f->wie, H_FIETS), &m);
        leven_schaduw(f->x, f->y, f->z, f->h, 0, 0.82f, 0.13f, 0.5f);
    }
    for (int i = 0; i < d->nm; i++) {
        const VMens* q = &d->m[i];
        const MensStand m = { q->x, q->y, q->z, q->h, q->maat, 0, 0, 0, q->jas >= 0 ? KLEREN[q->jas] : NULL, q->broek >= 0 ? KLEREN[q->broek] : NULL };
        leven_mens(q->wie, q->v < 0.2f ? H_STA : q->v > 2.3f ? H_REN : H_LOOP, q->fase, &m);
        const float dx = q->x - g_ik.x, dz = q->z - g_ik.z;
        if (dx * dx + dz * dz < 1600) leven_schaduw(q->x, q->y, q->z, q->h, 0, 0.2f, 0.21f, 0.5f);
    }
}
SpelVraag stadspel_beeld(const Invoer in[MAX_SPELERS], float echt) {
    const float dt = clampf(echt, 0.001f, 0.1f);
    const double begin = draad_ms();
    const Invoer* k = &in[0];
    for (int i = 0; i < MAX_SPELERS; i++) { in_all_aan[i] = in[i].aan; in_all_los[i] = in[i].los; }
    for (int i = 0; i < MAX_SPELERS; i++) if (in[i].vast || in[i].nieuw) { k = &in[i]; break; }   // wie iets doet, speelt
    if (s_stand == MIS) return SPEL_STOP;
    if (s_stand == LAAD) { laden(); return SPEL_DOOR; }
    if (s_stand == KAART) {
        float x, z;
        const KaartVraag v = kaart_scherm(k, dt, &x, &z);
        if (v == KAART_REIS) { taak_stop(); stadspel_reis(x, z); }
        if (v == KAART_DICHT) s_stand = SPEEL;
        if (s_stand == KAART) { kaart_teken(g_ik.x, g_ik.z, g_ik.h); tekenen_klaar(); klank(); }
        return SPEL_DOOR;
    }
    if (s_stand == LOBBY) { lobby(k); if (s_stand == LAAD) return SPEL_DOOR; }
    else if (s_stand == KIES) { kies(k); if (s_stand == LAAD) return SPEL_DOOR; }
    else if (s_stand == PAUZE) { if (pauze(k) == SPEL_STOP) return SPEL_STOP; }
    else if ((k->nieuw & K_MIN) && kaart_er()) { kaart_open(g_ik.x, g_ik.z); s_stand = KAART; return SPEL_DOOR; }
    else if (k->nieuw & K_PLUS) { s_stand = PAUZE; s_regel = 0; }
    else {
        s_tijd += dt; s_uitleg -= dt;
        const bool rijdt = g_ik.stand != S_LOPEN;
        const uint32_t gas = k->los ? K_A : K_ZR, rem = k->los ? K_B : K_ZL;
        Sturing s = { .stuur = k->x, .gas = (k->vast & gas ? 1.0f : 0) - (k->vast & rem ? 1.0f : 0), .lx = k->x, .ly = k->y, .kx = k->kx, .ky = k->ky,
            .rem_hand = k->vast & (k->los ? K_SR : K_B), .ren = k->vast & (K_B | K_LS), .spring = k->nieuw & K_A, .stap = k->nieuw & K_Y,
            .wissel_oog = k->nieuw & K_RS, .achter = rijdt && (k->vast & K_L) };
        if (taak_houdt()) { s.gas = 0; s.stuur = 0; s.rem_hand = true; }
        if (g_taak != T_GEEN) s.stap = false;      // in een dienst blijf je achter het stuur
        if (rijdt && g_ik.water && (k->nieuw & K_B)) speler_op_weg();
        // in gelijke stapjes van ongeveer een zestigste, dan rijdt hij bij 30 beelden net zo als bij 60. Nooit een heel klein stapje: dat telt als botsen
        const int stapjes = (int)ceilf(dt * 60 - 0.25f) > 1 ? (int)ceilf(dt * 60 - 0.25f) : 1;
        for (int i = 0; i < stapjes; i++) { speler_stap(&s, dt / (float)stapjes); s.stap = s.spring = s.wissel_oog = false; }
        if (g_taak != T_KART) { trams_stap(dt); treinen_stap(dt); }
        taak_stap_allen(in, dt);
        doel_stap(dt, g_ik.x, g_ik.z);
        if (g_taak == T_GEEN && doel_er() && doel_ver() > 0 && doel_ver() < 18) doel_weg();
        kwaliteit(dt);
        s_beelden++; s_som += echt;
        if (echt > s_hoogst && s_beelden > 30) s_hoogst = echt;
    }
    klank();
    speler_vraag(&s_v);
    if (g_taak != T_KART) { s_v.trams = treinen_dozen(s_v.tram, 40); s_v.trams += trams_dozen(s_v.tram + s_v.trams, 80 - s_v.trams); }
    s_v.druk = taak_druk(); s_v.sirene = taak_sirene();
    if (s_stand == SPEEL) verkeer_stap(dt, &s_v);
    {
        float fx, fz, fvx, fvz;
        taak_vakken_focus(s_beelden, &fx, &fz, &fvx, &fvz);
        vakken_plek(fx, fz, fvx, fvz);
    }
    vakken_kaart(1u << 20);

    Kijk kijk = { .tijd = s_tijd };
    int b, h, onder;
    tekenen_maten(&b, &h, &onder);
    const int ns = taak_schermen();
    if (ns > 1) {
        const float eff = fminf(s_schaal, ns >= 3 ? 0.78f : 0.88f);
        const float oud_grof = g_grof;
        g_grof = fmaxf(g_grof, ns >= 3 ? 1.85f : 1.50f);
        const int hb = b / 2, hh = h / 2;
        const int vak[4][4] = {
            { 0, onder + hh, ns == 2 ? b : hb, hh },
            { ns == 2 ? 0 : hb, ns == 2 ? onder : onder + hh, ns == 2 ? b : hb, hh },
            { 0, onder, hb, hh },
            { hb, onder, hb, hh },
        };
        for (int p = 0; p < ns; p++) {
            if (!taak_kijk(p, &kijk, s_stand != SPEEL ? 0.0001f : dt)) speler_kijk(&kijk, s_stand != SPEEL ? 0.0001f : dt);
            schilder_beeld(&kijk, vak[p][2], vak[p][3], onder, eff);
            leven_leeg(&kijk);
            rijtuig_leeg(); treinstel_leeg();
            vakken_teken();
            verkeer_teken();
            taak_teken_voor(p);
            schilder_af_vak(vak[p][0], vak[p][1], vak[p][2], vak[p][3]);
        }
        g_grof = oud_grof;
    } else {
        if (!taak_kijk(0, &kijk, s_stand != SPEEL ? 0.0001f : dt)) speler_kijk(&kijk, s_stand != SPEEL ? 0.0001f : dt);
        schilder_beeld(&kijk, b, h, onder, s_schaal);
        leven_leeg(&kijk);
        rijtuig_leeg(); treinstel_leeg();
        vakken_teken();
        verkeer_teken();
        if (g_taak != T_KART) { trams_teken(); treinen_teken(); }
        speler_teken();
        taak_teken();
        schilder_af();
    }
    tekenen_erover();
    if (ns > 1 && s_stand == SPEEL) {
        ui_rect(0, 358, 1280, 4, RGB(0x05132E));
        if (ns >= 3) ui_rect(638, 0, 4, 720, RGB(0x05132E));
    }
    if (s_stand == PAUZE) menu();
    else if (s_stand == LOBBY) lobby_teken();
    else if (s_stand == KIES) kies_teken();
    else { if (ns == 1 && !taak_klaar()) meters(); taak_scherm(); }
    tekenen_klaar();
    if (s_stand == SPEEL) meet(echt, draad_ms() - begin);
    return SPEL_DOOR;
}
