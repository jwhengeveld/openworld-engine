// Doorloopt het startscherm en het spel met nagespeelde knoppen en bewaart beelden (PPM).
// Gebruik: schermen <map op de "SD-kaart"> <map met romfs> <map voor beelden>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include "../source/app.h"
#include "../source/extras.h"
#include "../source/geluid.h"
#include "../source/menu.h"
#include "../source/net.h"
#include "../source/spel.h"
#include "../source/steden.h"
#include "../source/tekenen.h"

void beeld_bewaar(const char* pad, int breed, int hoog);
extern bool g_verf;
float scherm_x(const float m[16], float x, float y, float z);
void scherm_mvp(float uit[16]);
extern long g_te_veel;
void geluid_stap(float s, bool t) { (void)s; (void)t; }
void geluid_bel(float d) { (void)d; }
void geluid_klap(float d) { (void)d; }
static float s_trilt = 0.0f;
void invoer_tril(int i, float s) { if (i == 0 && s > s_trilt) s_trilt = s; }

static const char* s_uit;
static Invoer s_in[MAX_SPELERS];
static Raak s_raak;
static AppVraag s_laatst;
static int s_fout = 0;

static void beelden(int n) { while (n--) { s_laatst = app_beeld(s_in, &s_raak, 1.0f / 60.0f); for (int i = 0; i < MAX_SPELERS; i++) s_in[i].nieuw = 0; s_raak.nieuw = false; } }
static void druk(uint32_t k) { s_in[0].vast = s_in[0].nieuw = k; beelden(1); s_in[0].vast = 0; if (s_laatst == APP_DOOR) beelden(1); }
static int s_b = SCREEN_W, s_h = SCREEN_H;
// Alleen het beeld dat bewaard wordt, wordt echt ingekleurd; de rest telt alleen mee. Dat beeld is er één extra.
static void foto(const char* naam) {
    char p[512];
    snprintf(p, sizeof(p), "%s/%s.ppm", s_uit, naam);
    g_verf = true; beelden(1); g_verf = false;
    beeld_bewaar(p, s_b, s_h);
}
static void klopt(bool ok, const char* wat) { printf("%s %s\n", ok ? "goed" : "FOUT", wat); s_fout += !ok; }
static void laad(void) { for (int i = 0; i < 100 && net_stand() == NET_BEZIG; i++) { usleep(20000); beelden(1); } beelden(8); }
static void wacht_net(void) { for (int i = 0; i < 900 && net_stand() == NET_BEZIG; i++) { usleep(20000); beelden(1); } beelden(1); }

int main(int argc, char** argv) {
    if (argc < 4) return 2;
    s_uit = argv[3];
    s_in[0].aan = true;
    setvbuf(stdout, NULL, _IOLBF, 0);
    g_verf = false;
    klopt(app_begin(argv[1], argv[2], (AppToestel){.netwerk = true, .zelf_bijwerken = true, .starter = "sdmc:/switch/n.nro"}), "begint");
    beelden(2);
    klopt(!menu_is_pauze(), "opent op Start");
    for (int i = 0; i < 4; i++) druk(K_L);
    beelden(1); foto("01-begin");
    wacht_net(); foto("02-stad");
    const int n = g_n_steden;
    klopt(n >= 2, "steden uit het programma en de lijst");
    // naar een stad die nog opgehaald moet worden, als de lijst die heeft
    int op = -1;
    for (int i = 0; i < n; i++) if (g_steden[i].plek == PLEK_GEEN && g_steden[i].in_lijst) op = i;
    if (op >= 0) {
        char id[32]; snprintf(id, sizeof(id), "%s", g_steden[op].id);
        for (int i = 0, van = steden_index(g_keuze.stad); i < (op - van + n + 1) % (n + 1); i++) druk(K_NEER);
        foto("03-op-te-halen");
        druk(K_A);
        klopt(net_stand() != NET_VRIJ, "ophalen begint");
        beelden(1); usleep(900000); beelden(1); foto("04-ophalen");
        wacht_net(); foto("05-opgehaald");
        op = steden_index(id);
        klopt(op >= 0 && g_steden[op].plek == PLEK_SD && !strcmp(g_keuze.stad, id), "opgehaald en meteen gekozen");
        druk(K_Y); foto("06-verwijderen");
        druk(K_B);
        // hetzelfde met alleen het kruisje, A en B: links opent wat je nog meer kunt
        druk(K_LINKS); foto("06b-meer"); druk(K_NEER); druk(K_B);
        klopt(g_steden[steden_index(id)].plek == PLEK_SD, "terug uit het venster 'Meer' doet niets");
        druk(K_LINKS); druk(K_A); foto("06c-weg-met-kruisje"); druk(K_B);
        klopt(g_steden[steden_index(id)].plek == PLEK_SD, "B laat de stad staan");
    }
    // een stad uit het aanbod zonder switch/: wel te zien, niet te kiezen
    { const int zonder = steden_index("zonder"), nu = steden_index(g_keuze.stad), m = g_n_steden + 1;
      klopt(zonder >= 0 && steden_stand(&g_steden[zonder]) == STAND_NIET_TE_HALEN, "stad uit het aanbod zonder kaart voor de Switch");
      for (int i = 0; i < (zonder - nu + m) % m; i++) druk(K_NEER);
      foto("06d-niet-voor-switch"); druk(K_A); foto("06e-uitleg");
      klopt(net_stand() != NET_BEZIG && strcmp(g_keuze.stad, "zonder"), "kiezen haalt niets en kiest niets");
      druk(K_A); for (int i = 0; i < (nu - zonder + m) % m; i++) druk(K_NEER); }
    druk(K_A); foto("07-spel");
    druk(K_A); foto("08-spelers");
    druk(K_NEER); druk(K_NEER); foto("09-spelers-3"); druk(K_OP); druk(K_OP);
    druk(K_X); klopt(s_laatst == APP_KOPPEL, "X vraagt om het koppelscherm"); app_koppel_mislukt(); beelden(1); foto("10-melding"); druk(K_A);
    for (int i = 0; i < 4; i++) druk(K_NEER);
    druk(K_A); klopt(s_laatst == APP_KOPPEL, "met het kruisje kan koppelen ook");
    s_trilt = 0; druk(K_NEER); druk(K_A); klopt(!g_keuze.trillen, "trillen uit"); foto("10b-trillen"); druk(K_A); klopt(g_keuze.trillen && s_trilt > 0, "trillen weer aan, met een proefje");
    druk(K_NEER);
    druk(K_A); beelden(1); usleep(400000); foto("11-baan");
    druk(K_A); foto("12-start");
    druk(K_A); foto("12b-laden"); laad(); foto("13-race");
    klopt(g_players == 1 && g_mode == MODE_KART && g_wereld.n_roads > 0, "race begonnen");
    const Kart start = g_karts[0];
    s_in[0].vast = K_A; beelden(360); foto("14-race-6s");
    klopt(g_karts[1].x != 0 && g_karts[1].v != 0, "de anderen rijden");
    // welke kant gaat de kart op het scherm? Reken met de camera van het beeld waarin je gaat sturen, voor de stick en het kruisje
    for (int hoe = 0; hoe < 4; hoe++) {
        const int kant = hoe % 2 ? -1 : 1;
        g_karts[0] = start; g_karts[0].v = 15; g_karts[0].spin_t = 0;  // vrij op de weg, anders meet je een muur
        beelden(1);
        const Kart was = g_karts[0];
        float m[16];
        scherm_mvp(m);
        const float recht = scherm_x(m, was.x + sinf(was.h) * 20, 0.8f, was.z + cosf(was.h) * 20);
        if (hoe < 2) s_in[0].x = (float)kant; else s_in[0].vast = K_A | (kant > 0 ? K_RECHTS : K_LINKS);
        beelden(20);
        s_in[0].x = 0; s_in[0].vast = K_A;
        const float dan = scherm_x(m, g_karts[0].x, 0.8f, g_karts[0].z);
        char t[96];
        snprintf(t, sizeof(t), "%s naar %s: de kart gaat op het scherm naar %s (%.2f)", hoe < 2 ? "stick" : "kruisje", kant > 0 ? "rechts" : "links", dan > recht ? "rechts" : "links", dan - recht);
        klopt((dan - recht) * kant > 0.01f, t);
        if (!hoe) foto("15-stick-rechts");
    }
    beelden(400); foto("16-lang");
    s_in[0].vast = 0;
    { const Kart was = g_karts[0]; g_karts[0].spin_t = 0; g_karts[0].star_t = 0; s_trilt = 0;
      g_haz[g_haz_n++] = (Hazard){g_karts[0].x, g_karts[0].z, 20, 5}; beelden(1); klopt(s_trilt > 0.5f, "geraakt worden voel je"); g_karts[0] = was; }
    druk(K_MIN); foto("16b-grote-kaart"); druk(K_MIN);
    druk(K_LS | K_RS); beelden(60); foto("16c-meetscherm");
    // in de houder: het hele venster van 1920 bij 1080
    app_maat(1920, 1080, 0); s_b = 1920; s_h = 1080; beelden(2); foto("16d-houder"); app_maat(1280, 720, 0); s_b = 1280; s_h = 720;
    druk(K_LS | K_RS);
    { const float z = g_karts[0].z; s_in[0].aan = false; beelden(1); klopt(menu_is_pauze(), "controller weg: pauze"); s_in[0].aan = true; foto("16e-controller-weg"); druk(K_A); druk(K_B); beelden(2);
      s_laatst = app_beeld(s_in, &s_raak, 30.0f); klopt(menu_is_pauze(), "na de slaapstand: pauze"); druk(K_A); druk(K_B); klopt(!menu_is_pauze() || z == 0, "en gewoon weer verder"); }
    // aan het eind van de race komt de uitslag; doe alsof de laatste ronde erop zit
    g_karts[0].lap = g_spel.ronden; g_karts[0].ri = g_route.n - 1; { const P2 p = g_route.p[1]; g_karts[0].x = p.x; g_karts[0].z = p.z; }
    beelden(20); klopt(g_karts[0].klaar, "over de streep is klaar"); foto("16f-klaar"); beelden(220); klopt(menu_is_pauze(), "daarna de uitslag"); foto("16g-uitslag");
    druk(K_A); beelden(30); klopt(!g_karts[0].klaar && g_karts[0].lap == 1, "opnieuw begint weer bij ronde 1"); beelden(200);
    { const float x = g_karts[0].x; g_karts[0].x += 60; druk(K_PLUS); foto("17-pauze"); druk(K_NEER); druk(K_A); beelden(1);
      klopt(!menu_is_pauze() && fabsf(g_karts[0].x - x) < 40 && weg_afstand(g_karts[0].x, g_karts[0].z) < 1, "terug op de weg"); }
    druk(K_PLUS); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A); foto("18-ander-spel");
    for (int i = 0; i < 3; i++) druk(K_NEER);
    druk(K_A); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A); foto("19-start-politie");
    druk(K_A); laad(); s_in[0].vast = K_A; beelden(200); s_in[0].vast = 0; foto("20-politie-4");
    klopt(g_mode == MODE_POLICE && g_players == 4, "politiejacht met vier spelers");
    druk(K_PLUS); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A); foto("21-andere-stad");
    druk(K_B); klopt(menu_is_pauze(), "B gaat terug naar het spel dat nog loopt");
    // drie spelers met de kaart in het vierde vak
    druk(K_B); druk(K_PLUS); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A); druk(K_A); druk(K_OP); druk(K_A); druk(K_A); laad(); beelden(60); foto("22-drie-spelers");
    klopt(g_players == 3, "drie spelers");
    druk(K_PLUS); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A);
    // extra's: ophalen, aan en uit
    for (int i = 0; i < 5; i++) druk(K_R);
    foto("23a-extras");
    klopt(g_n_extras == 5 && !strcmp(g_extras[0].id, "kabouters") && !strcmp(g_extras[1].id, "kapot"), "landen en uitbreidingen uit het aanbod");
    { const Extra* nl = extras_land("Utrecht, NL"); klopt(nl && nl->hier[0] && nl->aan && g_uiterlijk.plaat && !g_uiterlijk.links, "het land komt vanzelf mee met de stad"); }
    druk(K_A); klopt(g_extras[0].aan && g_uiterlijk.muts, "kabouters opgehaald en aan"); foto("23b-kabouters");
    druk(K_NEER); druk(K_A); foto("23c-niet-voor-switch"); klopt(!g_extras[1].hier[0], "een pakket zonder deel voor de Switch doet niets"); druk(K_A);
    druk(K_NEER); druk(K_A); klopt(g_uiterlijk.sport, "sportwagens aan");
    druk(K_NEER); druk(K_NEER); druk(K_NEER); extras_begin(argv[1]);
    klopt(g_n_extras == 3 && g_extras[0].aan && g_extras[1].aan && !strcmp(g_extras[2].naam, "Nederland"), "na opnieuw openen staat alles er nog, zonder internet");
    extras_pas("Utrecht, NL");
    druk(K_B); druk(K_B); druk(K_B); druk(K_B); druk(K_B); druk(K_B); beelden(2);
    if (menu_is_pauze()) druk(K_B);
    beelden(60); foto("23d-extras-in-het-spel");
    druk(K_PLUS); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A);
    for (int i = 0; i < 6; i++) druk(K_R);
    foto("23-toestel");
    druk(K_NEER); druk(K_A); klopt(!g_keuze.vanzelf, "vanzelf bijwerken uit"); druk(K_A);
    druk(K_NEER); druk(K_A); foto("24-bron"); druk(K_A); klopt(s_laatst == APP_TYP, "bron opent het toetsenbord");
    app_getypt("http://fout.nl/"); beelden(1); foto("25-bron-fout"); druk(K_A);
    klopt(!strcmp(net_bron(), app_tekst()), "een verkeerd adres verandert niets");
    // de meetrit rijdt vanzelf, eerst met één en dan met vier spelers
    druk(K_NEER); druk(K_NEER); druk(K_A); laad(); beelden(300); foto("26-meetrit"); klopt(g_zelf && g_players == 1 && fabsf(g_karts[0].v) > 5, "meetrit rijdt vanzelf");
    for (int i = 0; i < 3000 && g_players == 1; i++) beelden(1);
    beelden(400); foto("27-meetrit-4"); klopt(g_players == 4, "daarna met vier spelers");
    for (int i = 0; i < 3000 && g_zelf; i++) beelden(1);
    beelden(1); foto("28-meetrit-klaar"); klopt(!g_zelf && !menu_is_pauze(), "en komt terug met de uitslag"); druk(K_A);
    // het echte spel: kiezen, een keer ophalen, en daarna meteen openen
    for (int i = 0; i < 7; i++) druk(K_L);
    { const int d = steden_index("nieuwegein"), nu = steden_index(g_keuze.stad), m = g_n_steden + 1;
      klopt(d >= 0, "de stad met een pakket");
      for (int i = 0; i < (d - nu + m) % m; i++) druk(K_NEER);
      druk(K_A); wacht_net();
      klopt(!strcmp(g_keuze.stad, "nieuwegein"), "gekozen"); }
    for (int i = 0; i < 7; i++) druk(K_L);
    druk(K_R);
    for (int i = 0; i < 12 && !menu_op_web(); i++) druk(K_OP);
    foto("40-echt-spel");
    druk(K_A); foto("41-echt-start"); klopt(g_keuze.echt, "het echte spel gekozen");
    druk(K_L); foto("42-echt-terug"); druk(K_R);
    druk(K_PLUS); beelden(3); foto("43-echt-vraag"); klopt(s_laatst != APP_WEB, "vraagt eerst");
    druk(K_A); foto("44-echt-ophalen");
    for (int i = 0; i < 900 && s_laatst != APP_WEB; i++) { usleep(10000); beelden(1); }
    klopt(s_laatst == APP_WEB, "opgehaald en open");
    druk(K_PLUS); for (int i = 0; i < 20 && s_laatst != APP_WEB; i++) beelden(1);
    klopt(s_laatst == APP_WEB, "de tweede keer opent het meteen");
    beelden(2);
    for (int i = 0; i < 7; i++) druk(K_L);
    druk(K_B);
    foto("22-afsluiten");
    // aanraken: het venster heeft alleen de knoppen onderin
    s_raak = (Raak){true, 90, 690}; beelden(1);
    klopt(s_laatst == APP_STOP, "afsluiten door de knop onderin aan te raken");
    klopt(g_te_veel == 0, "alles past in de buffers");
    app_einde();
    // een nieuw toestel zonder net: er zit geen stad in het programma
    { char sd[600], rom[600];
      snprintf(sd, sizeof(sd), "%s/leeg-sd", s_uit); snprintf(rom, sizeof(rom), "%s/leeg-rom", s_uit);
      klopt(app_begin(sd, rom, (AppToestel){0}), "begint zonder steden");
      beelden(2); foto("29-zonder-steden");
      druk(K_PLUS); foto("30-nog-geen-stad");
      klopt(g_n_steden == 0 && !menu_is_pauze(), "en start dan geen spel");
      druk(K_A); beelden(5);
      app_einde(); }
    return s_fout != 0;
}
