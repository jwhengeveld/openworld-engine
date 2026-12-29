// Een stad in het compacte formaat NGW1: wegen, gebouwen, water en bomen.
#pragma once
#include <stdbool.h>
#include <stdint.h>

typedef struct { float x0, z0, x1, z1, w, r, g, b; } WldRoad;
typedef struct { float x, z, w, d, h, r, g, b; } WldBldg;
typedef struct { float x0, z0, x1, z1; } WldWater;
typedef struct { float x, z; } WldTree;

#define WLD_MAX_ROADS 8000
#define WLD_MAX_BLDGS 4000
#define WLD_MAX_WATERS 2000
#define WLD_MAX_TREES 2000
#define WLD_KOP 24
// groter dan dit kan een geldig bestand niet zijn
#define WLD_MAX_BYTES (WLD_KOP + WLD_MAX_ROADS * 32 + WLD_MAX_BLDGS * 32 + WLD_MAX_WATERS * 16 + WLD_MAX_TREES * 8)

typedef struct {
    WldRoad* roads;   uint32_t n_roads;
    WldBldg* bldgs;   uint32_t n_bldgs;
    WldWater* waters; uint32_t n_waters;
    WldTree* trees;   uint32_t n_trees;
} Wereld;

// Leest een world.bin en kijkt hem helemaal na. Bij false blijft *w zoals hij was.
bool wereld_lees(Wereld* w, const char* pad);
// Het kleine noodstuk dat in het programma zelf zit.
void wereld_nood(Wereld* w);
void wereld_vrij(Wereld* w);
