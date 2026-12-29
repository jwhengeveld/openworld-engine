// De spelregels: karts, banen, spullen en botsingen.
#pragma once
#include <stdbool.h>
#include "banen.h"
#include "invoer.h"
#include "wereld.h"

#define MAX_KARTS 6
#define MAX_HAZARDS 32
#define MAX_PROJ 24

enum { MODE_KART = 0, MODE_FREE = 1, MODE_POLICE = 2, MODE_AANTAL };
enum { ITEM_NONE = 0, ITEM_PADDO, ITEM_BANAAN, ITEM_GROEN, ITEM_ROOD, ITEM_STER, ITEM_BLIKSEM };

typedef struct {
    float x, z, h, vx, vz, v;
    float drift_t, boost_t, spin_t, star_t, shrink_t;
    int item, lap, pt, rank;
    bool is_human, drifting;
    float cam_x, cam_z, cam_y;
} Kart;
typedef struct { float x, z, resp; } ItemBox;
typedef struct { float x, z, life; int owner; } Hazard;
typedef struct { float x, z, vx, vz, life; int owner, kind; } Proj;

extern Wereld g_wereld;
extern int g_mode, g_players;
extern NGTrackDef g_baan;   // de baan van nu, zie baan_voor
extern float g_time, g_flash;
extern Kart g_karts[MAX_KARTS];
extern ItemBox g_boxes[8];
extern Hazard g_haz[MAX_HAZARDS];
extern int g_haz_n;
extern Proj g_proj[MAX_PROJ];
extern int g_proj_n;

// Baan nr voor deze stad. De banen zijn voor Nieuwegein getekend; ergens anders schuift elk punt naar de dichtstbijzijnde
// weg, zodat start en bogen niet in een huis staan.
NGTrackDef baan_voor(int nr, const Wereld* w, const char* stad);

void setup_race(void);
void step_game(float dt, const Invoer in[MAX_SPELERS]);
