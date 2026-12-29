// Doorloopt het startscherm en het spel met nagespeelde knoppen en bewaart beelden (PPM).
// Gebruik: schermen <map op de "SD-kaart"> <map met romfs> <map voor beelden>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include "../source/app.h"
#include "../source/geluid.h"
#include "../source/menu.h"
#include "../source/net.h"
#include "../source/spel.h"
#include "../source/steden.h"
#include "../source/tekenen.h"

void beeld_bewaar(const char* pad);
extern long g_te_veel;
void geluid_stap(float s, bool t) { (void)s; (void)t; }
void geluid_bel(float d) { (void)d; }
void geluid_klap(float d) { (void)d; }

static const char* s_uit;
static Invoer s_in[MAX_SPELERS];
static Raak s_raak;
static AppVraag s_laatst;
static int s_fout = 0;

static void beelden(int n) { while (n--) { s_laatst = app_beeld(s_in, &s_raak, 1.0f / 60.0f); for (int i = 0; i < MAX_SPELERS; i++) s_in[i].nieuw = 0; s_raak.nieuw = false; } }
static void druk(uint32_t k) { s_in[0].vast = s_in[0].nieuw = k; beelden(1); s_in[0].vast = 0; if (s_laatst == APP_DOOR) beelden(1); }
static void foto(const char* naam) { char p[512]; snprintf(p, sizeof(p), "%s/%s.ppm", s_uit, naam); beeld_bewaar(p); }
static void klopt(bool ok, const char* wat) { printf("%s %s\n", ok ? "goed" : "FOUT", wat); s_fout += !ok; }
static void wacht_net(void) { for (int i = 0; i < 900 && net_stand() == NET_BEZIG; i++) { usleep(20000); beelden(1); } beelden(1); }

int main(int argc, char** argv) {
    if (argc < 4) return 2;
    s_uit = argv[3];
    s_in[0].aan = true;
    klopt(app_begin(argv[1], argv[2], true), "begint");
    beelden(1); foto("01-begin");
    wacht_net(); foto("02-stad");
    const int n = g_n_steden;
    klopt(n >= 2, "steden uit het programma en de lijst");
    // naar een stad die nog opgehaald moet worden, als de lijst die heeft
    int op = -1;
    for (int i = 0; i < n; i++) if (g_steden[i].plek == PLEK_GEEN) op = i;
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
        klopt(g_steden[steden_index(id)].plek == PLEK_SD, "B laat de stad staan");
    }
    druk(K_A); foto("07-spel");
    druk(K_A); foto("08-spelers");
    druk(K_NEER); druk(K_NEER); foto("09-spelers-3"); druk(K_OP); druk(K_OP);
    druk(K_X); klopt(s_laatst == APP_KOPPEL, "X vraagt om het koppelscherm"); app_koppel_mislukt(); beelden(1); foto("10-melding"); druk(K_A);
    druk(K_A); foto("11-baan");
    druk(K_A); foto("12-start");
    druk(K_A); foto("13-race");
    klopt(g_players == 1 && g_mode == MODE_KART && g_wereld.n_roads > 0, "race begonnen");
    s_in[0].vast = K_A; beelden(360); foto("14-race-6s");
    klopt(g_karts[1].x != 0 && g_karts[1].v != 0, "de anderen rijden");
    // welke kant draait de kart op het scherm als de stick naar rechts gaat?
    { const float h = g_karts[0].h, x = g_karts[0].x, z = g_karts[0].z; s_in[0].x = 1; beelden(20); s_in[0].x = 0;
      const float rx = -__builtin_cosf(h), rz = __builtin_sinf(h), d = (g_karts[0].x - x) * rx + (g_karts[0].z - z) * rz;
      printf("ter info: stick naar rechts, de kart gaat %.1f m naar %s op het scherm\n", d < 0 ? -d : d, d > 0 ? "rechts" : "links"); foto("15-stick-rechts"); }
    beelden(400); foto("16-lang");
    s_in[0].vast = 0;
    druk(K_PLUS); foto("17-pauze");
    druk(K_NEER); druk(K_NEER); druk(K_A); foto("18-ander-spel");
    druk(K_NEER); druk(K_NEER); druk(K_A); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A); foto("19-start-politie");
    druk(K_A); s_in[0].vast = K_A; beelden(200); s_in[0].vast = 0; foto("20-politie-4");
    klopt(g_mode == MODE_POLICE && g_players == 4, "politiejacht met vier spelers");
    druk(K_PLUS); druk(K_NEER); druk(K_NEER); druk(K_NEER); druk(K_A); foto("21-andere-stad");
    druk(K_B); klopt(menu_is_pauze(), "B gaat terug naar het spel dat nog loopt");
    druk(K_OP); druk(K_A); foto("22-afsluiten");
    // aanraken: het venster heeft alleen de knoppen onderin
    s_raak = (Raak){true, 90, 690}; beelden(1);
    klopt(s_laatst == APP_STOP, "afsluiten door de knop onderin aan te raken");
    klopt(g_te_veel == 0, "alles past in de buffers");
    app_einde();
    return s_fout != 0;
}
