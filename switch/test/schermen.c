// Doorloopt het startscherm met nagespeelde knoppen en bewaart beelden (PPM).
// Gebruik: schermen <map die de SD-kaart speelt> <map met romfs> <map voor beelden>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include "../source/app.h"
#include "../source/extras.h"
#include "../source/keuze.h"
#include "../source/menustand.h"
#include "../source/net.h"
#include "../source/tegel.h"
#include "../source/tekenen.h"
#include "../source/web.h"

void beeld_bewaar(const char* pad, int breed, int hoog);
extern bool g_verf;
extern long g_te_veel;

static const char* s_uit;
static Invoer s_in[MAX_SPELERS];
static Raak s_raak;
static AppVraag s_laatst;
static int s_fout = 0, s_b = SCREEN_W, s_h = SCREEN_H;

static void beelden(int n) { while (n-- > 0) { s_laatst = app_beeld(s_in, &s_raak, 1.0f / 60.0f); for (int i = 0; i < MAX_SPELERS; i++) s_in[i].nieuw = 0; s_raak.nieuw = false; } }
static void druk(uint32_t k) { s_in[0].vast = s_in[0].nieuw = k; beelden(1); s_in[0].vast = 0; if (s_laatst == APP_DOOR) beelden(1); }
// Alleen het beeld dat bewaard wordt, wordt echt ingekleurd. Dat beeld is er één extra.
static void foto(const char* naam) {
    char p[512];
    snprintf(p, sizeof(p), "%s/%s.ppm", s_uit, naam);
    g_verf = true; beelden(1); g_verf = false;
    beeld_bewaar(p, s_b, s_h);
}
static void klopt(bool ok, const char* wat) { printf("%s %s\n", ok ? "goed" : "FOUT", wat); s_fout += !ok; }
static void wacht(void) { for (int i = 0; i < 3000 && (net_stand() == NET_BEZIG || g_menu.fase == F_KIJKT || g_menu.fase == F_HAALT) && s_laatst == APP_DOOR; i++) { usleep(5000); beelden(1); } }
static void naar(const char* id) {
    for (int i = 0; i < 90; i++) {
        const Stad* s = menu_stad_op(g_menu.rij); const Extra* e = menu_extra_op(g_menu.rij);
        if (g_menu.tab == TAB_STAD ? s && !strcmp(s->id, id) : e && !strcmp(e->id, id)) return;
        druk(K_NEER);
    }
    klopt(false, id);
}
static void rij(ToestelRij r) {
    ToestelRij t[T_AANTAL];
    const int n = menu_toestel(t);
    for (int i = 0; i < n && t[g_menu.rij] != r; i++) druk(K_NEER);
    klopt(t[g_menu.rij] == r, "rij van Toestel");
}

int main(int argc, char** argv) {
    if (argc < 4) return 2;
    char sd[400], p[320], z[1200];
    snprintf(sd, sizeof(sd), "%s/opencity", argv[1]);
    s_uit = argv[3];
    s_in[0].aan = true;
    setvbuf(stdout, NULL, _IOLBF, 0);
    g_verf = false;
    const AppToestel toestel = {.netwerk = true, .zelf_bijwerken = true, .kaart = argv[1], .starter = "sdmc:/switch/openworld/openworld.nro"};
    AppToestel los = toestel; los.netwerk = false;
    klopt(app_begin(sd, argv[2], los), "begint");
    beelden(1); foto("01-begin");
    klopt(g_menu.tab == TAB_START && !menu_stad(), "opent op Start, nog zonder stad");
    druk(K_PLUS); klopt(g_menu.kop[0], "zonder stad start er niets"); foto("02-nog-geen-stad"); druk(K_A); app_einde();
    app_begin(sd, argv[2], toestel); wacht(); beelden(2); druk(K_L);
    klopt(g_menu.tab == TAB_STAD && g_n_steden >= 2, "steden uit het aanbod"); foto("03-steden");
    naar("weg"); druk(K_A); wacht(); beelden(2); if (g_menu.vraag == VRAAG_EERSTE) { druk(K_A); wacht(); beelden(2); } foto("04-niet-te-bereiken"); klopt(g_menu.kop[0], "wat niet op te halen is krijgt uitleg"); druk(K_A);
    naar("dorp"); druk(K_A); beelden(2);
    klopt(g_menu.vraag == VRAAG_EERSTE, "de eerste keer vraagt hij het eerst"); foto("05-eerste-keer");
    druk(K_B); klopt(g_menu.fase == F_NIETS && net_stand() == NET_VRIJ, "nee is nee");
    druk(K_A); beelden(2); druk(K_A); foto("06-ophalen"); wacht(); beelden(2);
    klopt(g_menu.tab == TAB_START && !strcmp(g_keuze.stad, "dorp") && menu_stad()->hier[0], "opgehaald, gekozen en terug op Start"); foto("07-klaar");
    druk(K_A); wacht();
    klopt(s_laatst == APP_WEB, "Start opent het spel");
    snprintf(p, sizeof(p), "%s/brewser/apps/com.jwh.openworld/start.json", argv[1]);
    { FILE* f = fopen(p, "rb"); const size_t n = f ? fread(z, 1, sizeof(z) - 1, f) : 0; z[n] = 0; if (f) fclose(f); }
    klopt(strstr(z, "\"stad\":\"dorp\"") && strstr(z, "\"land-nl\"") && strstr(z, "openworld.nro"), "met de stad, haar land en de weg terug");

    // een stad die zonder Brewser kan
    beelden(2); druk(K_L); naar("echt"); foto("07b-stad-eigen"); druk(K_A); wacht(); beelden(2);
    if (g_menu.vraag == VRAAG_EERSTE) { foto("07c-eigen-eerste-keer"); druk(K_A); wacht(); beelden(2); }
    klopt(!strcmp(g_keuze.stad, "echt") && menu_stad()->eigen && menu_stad()->hier[0], "een eigen stad opgehaald"); foto("07d-start-eigen");
    druk(K_A); wacht();
    klopt(s_laatst == APP_EIGEN && strstr(app_eigen_map(), "/opencity/eigen/echt"), "en Start opent ons eigen programma");
    app_terug("proef: niet genoeg geheugen"); beelden(2); klopt(g_menu.kop[0], "gaat het mis, dan staat er waarom"); foto("07e-eigen-mis"); druk(K_A);
    beelden(1); druk(K_L); naar("dorp"); druk(K_A); wacht(); beelden(2);

    beelden(2); druk(K_R); foto("08-extras");
    klopt(g_menu.tab == TAB_EXTRA && g_n_extras == 3, "extra's uit het aanbod");
    naar("muts"); druk(K_A); wacht(); beelden(1);
    klopt(menu_extra_op(g_menu.rij)->aan && menu_extra_op(g_menu.rij)->hier[0], "aanzetten haalt het meteen op"); foto("09-extra-aan");
    druk(K_LINKS); klopt(g_menu.vraag == VRAAG_MEER, "met alleen het kruisje kan verwijderen ook"); foto("10-meer"); druk(K_B);
    druk(K_A); klopt(!menu_extra_op(g_menu.rij)->aan && menu_extra_op(g_menu.rij)->hier[0], "uitzetten laat het staan");
    druk(K_Y); foto("11-verwijderen"); druk(K_B); klopt(menu_extra_op(g_menu.rij)->hier[0], "B laat het staan");
    druk(K_Y); druk(K_A); klopt(!strcmp(menu_extra_op(g_menu.rij)->id, "muts") && !menu_extra_op(g_menu.rij)->hier[0], "en A haalt het weg");
    naar("land-nl"); druk(K_A); foto("12-land"); klopt(g_menu.kop[0], "een land komt vanzelf mee"); druk(K_A);
    naar("potje"); druk(K_A); wacht();

    druk(K_R); foto("13-toestel");
    rij(T_BREWSER); druk(K_A); klopt(g_keuze.brewser, "alles via Brewser"); druk(K_A); klopt(!g_keuze.brewser, "en weer terug");
    rij(T_VANZELF); druk(K_A); klopt(!g_keuze.vanzelf, "vanzelf bijwerken uit"); druk(K_A);
    rij(T_BRON); druk(K_A); foto("14-bron"); druk(K_A); klopt(s_laatst == APP_TYP, "bron opent het toetsenbord");
    app_getypt("http://fout.nl/"); beelden(1); foto("15-bron-fout"); druk(K_A);
    klopt(!strcmp(net_bron(), app_tekst()), "een verkeerd adres verandert niets");
    rij(T_TEGEL); druk(K_A); foto("16-tegel"); klopt(g_menu.vraag == VRAAG_TEGEL && !tegel_er(p), "de tegel: eerst Sphaira");
    druk(K_A); beelden(2); wacht(); beelden(2); klopt(tegel_er(p) && g_menu.vraag == VRAAG_TEGEL, "opgehaald, en dan staat er wat je moet doen"); foto("17-tegel-stappen");
    druk(K_A); klopt(s_laatst == APP_TEGEL, "A opent Sphaira");
    druk(K_B); klopt(g_menu.tab == TAB_START, "B gaat naar Start"); foto("18-start");
    tekenen_maat(1920, 1080, 0); s_b = 1920; s_h = 1080; foto("19-houder"); tekenen_maat(1280, 720, 0); s_b = 1280; s_h = 720;
    // aanraken: een tabblad, en in een venster alleen de knoppen onderin
    s_raak = (Raak){true, 150, 95}; beelden(2); klopt(g_menu.tab == TAB_STAD, "een tabblad aanraken");
    druk(K_B); druk(K_B); foto("20-afsluiten");
    s_raak = (Raak){true, 90, 690}; beelden(1); klopt(s_laatst == APP_STOP, "afsluiten door de knop onderin aan te raken");
    app_einde();

    // het spel wil de buurstad openen: dan gaat het meteen door
    snprintf(p, sizeof(p), "%s/brewser/apps/com.jwh.openworld/wens.json", argv[1]);
    { FILE* f = fopen(p, "wb"); if (f) { fputs("{\"stad\":\"dorp\",\"zoek\":\"?stad=dorp&mode=tram\"}", f); fclose(f); } }
    klopt(app_begin(sd, argv[2], toestel), "begint met een wens"); beelden(1);
    klopt(s_laatst == APP_WEB, "een wens van het spel opent meteen"); app_einde();
    // zonder internet speelt wat er staat
    app_begin(sd, argv[2], los); beelden(2); klopt(menu_stad() && menu_stad()->hier[0], "zonder internet staat de stad er nog"); foto("21-zonder-internet");
    druk(K_A); wacht(); klopt(s_laatst == APP_WEB, "en opent hij gewoon"); app_einde();
    los.weinig_geheugen = true;
    app_begin(sd, argv[2], los); beelden(2); foto("22-album"); druk(K_A); beelden(2); klopt(s_laatst == APP_DOOR && g_menu.kop[0], "vanuit het album: uitleg in plaats van een spel dat vastloopt"); app_einde();
    klopt(g_te_veel == 0, "alles past in de buffers");
    printf(s_fout ? "%d FOUT\n" : "alles goed\n", s_fout);
    return s_fout != 0;
}
