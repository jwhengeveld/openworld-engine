// De spelregels: karts, route, spullen en botsingen. Rekent in vaste stappen, los van hoe snel er getekend wordt.
#pragma once
#include <stdbool.h>
#include "invoer.h"
#include "spelgegevens.h"
#include "verkeersnet.h"
#include "wereld.h"

#define MAX_KARTS 8
#define MAX_HAZARDS 32
#define MAX_PROJ 24
#define MAX_BLOKKEN 12
#define STAP (1.0f / 60.0f)

enum { ITEM_NONE = 0, ITEM_PADDO, ITEM_BANAAN, ITEM_GROEN, ITEM_ROOD, ITEM_STER, ITEM_BLIKSEM };

typedef struct {
    float x, z, h, v;
    float px, pz, ph;            // een stap geleden
    float drift_t, boost_t, spin_t, star_t, shrink_t, draai;
    int item, lap, rank;
    bool is_human, drifting, op_gras, klaar;
    int ri;                      // waar op de route
    float lijn;                  // links of rechts op de baan, -1 tot 1 (computer)
    float achteruit;             // zo lang rijdt de computer nog achteruit om los te komen
    float vast_t;                // hoe lang hij al stilstaat terwijl hij wil rijden
    float ronde_t, beste_t, eind_t;
    int pad[16], pad_n;          // knopen die een andere auto nog langs wil (vrij rijden en politie)
    int knoop, van_knoop;
    float cam_x, cam_z, cam_y, cam_px, cam_pz, cam_d, kijk;
    float tril;                  // hoe hard de controller moet trillen, 0 tot 1; app.c geeft het door en zet het terug
    // tussen de vorige en deze stap in: hier wordt getekend
    float tx, tz, th, tcx, tcz;
} Kart;
typedef struct { float x, z, resp; } ItemBox;
typedef struct { float x, z, life; int owner; } Hazard;
typedef struct { float x, z, vx, vz, life; int owner, kind; } Proj;

extern Wereld g_wereld;
extern SpelDef g_spel;           // het spel van nu
extern int g_mode, g_players, g_n_karts;
extern Route g_route;            // alleen bij een race
extern Thema g_thema;
extern float g_time, g_flash;
extern float g_aftel;            // seconden tot de start; onder nul is er begonnen
extern bool g_afgelopen;         // iedereen is binnen, of de politie heeft je
extern bool g_zelf;              // de computer rijdt ook voor de spelers (meetrit)
extern Kart g_karts[MAX_KARTS];
extern ItemBox g_boxes[MAX_BLOKKEN];
extern int g_n_boxes;
extern Hazard g_haz[MAX_HAZARDS];
extern int g_haz_n;
extern Proj g_proj[MAX_PROJ];
extern int g_proj_n;

// Zet het spel klaar in g_wereld; vnet_bouw moet al gedaan zijn. baan = nummer in g_sg.banen of -1.
bool spel_begin(const SpelDef* s, int baan, int spelers);
void setup_race(void);           // opnieuw vanaf het begin
void step_game(const Invoer in[MAX_SPELERS]);  // precies één STAP
// Rekent dt verder in vaste stappen en zet de tekenplekken ertussen. Geeft het aantal stappen.
int spel_tijd(float dt, const Invoer in[MAX_SPELERS]);
// Zet een kart terug op de weg, in de goede richting.
void spel_terug(int kart);
