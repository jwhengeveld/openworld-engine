#include "wereld.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "nieuwegein_map.h"

void wereld_vrij(Wereld* w) {
    free(w->roads); free(w->bldgs); free(w->waters); free(w->trees);
    memset(w, 0, sizeof(*w));
}

// Alle getallen moeten gewone maten zijn. Op bits, want -ffast-math gooit isfinite() weg.
static bool getallen_goed(const void* p, size_t n) {
    const unsigned char* b = p;
    for (size_t i = 0; i < n; i++) {
        uint32_t u;
        memcpy(&u, b + i * 4, 4);
        if ((u & 0x7FFFFFFFu) > 0x47C35000u) return false;  // groter dan 100000, oneindig of geen getal
    }
    return true;
}
static void* lees_blok(FILE* f, size_t maat, uint32_t n, bool* ok) {
    void* p = malloc(maat * (n ? n : 1));
    if (!p) { *ok = false; return NULL; }
    if (*ok && n && (fread(p, maat, n, f) != n || !getallen_goed(p, maat / 4 * n))) *ok = false;
    return p;
}

bool wereld_lees(Wereld* w, const char* pad) {
    FILE* f = fopen(pad, "rb");
    if (!f) return false;
    char magic[4];
    uint32_t h[5] = {0};
    bool ok = fread(magic, 1, 4, f) == 4 && memcmp(magic, "NGW1", 4) == 0 && fread(h, 4, 5, f) == 5 && h[0] == 1 &&
              h[1] <= WLD_MAX_ROADS && h[2] <= WLD_MAX_BLDGS && h[3] <= WLD_MAX_WATERS && h[4] <= WLD_MAX_TREES;
    if (!ok) { fclose(f); return false; }
    Wereld n = {0};
    n.n_roads = h[1]; n.n_bldgs = h[2]; n.n_waters = h[3]; n.n_trees = h[4];
    n.roads = lees_blok(f, sizeof(WldRoad), n.n_roads, &ok);
    n.bldgs = lees_blok(f, sizeof(WldBldg), n.n_bldgs, &ok);
    n.waters = lees_blok(f, sizeof(WldWater), n.n_waters, &ok);
    n.trees = lees_blok(f, sizeof(WldTree), n.n_trees, &ok);
    if (ok && fgetc(f) != EOF) ok = false;  // er hoort niets meer achter te staan
    fclose(f);
    if (!ok) { wereld_vrij(&n); return false; }
    wereld_vrij(w);
    *w = n;
    return true;
}

void wereld_nood(Wereld* w) {
    wereld_vrij(w);
    w->n_roads = NG_ROAD_COUNT; w->n_bldgs = NG_BLDG_COUNT; w->n_waters = NG_WATER_COUNT; w->n_trees = NG_TREE_COUNT;
    w->roads = malloc(sizeof(WldRoad) * NG_ROAD_COUNT);
    w->bldgs = malloc(sizeof(WldBldg) * NG_BLDG_COUNT);
    w->waters = malloc(sizeof(WldWater) * NG_WATER_COUNT);
    w->trees = malloc(sizeof(WldTree) * NG_TREE_COUNT);
    if (!w->roads || !w->bldgs || !w->waters || !w->trees) { wereld_vrij(w); return; }
    for (uint32_t i = 0; i < w->n_roads; i++) {
        float c = (NG_ROADS[i].k <= 1) ? 0.24f : 0.30f;
        w->roads[i] = (WldRoad){NG_ROADS[i].x0, NG_ROADS[i].z0, NG_ROADS[i].x1, NG_ROADS[i].z1, NG_ROADS[i].w, c, c, c + 0.02f};
    }
    static const float bc[5][3] = {{0.58f,0.34f,0.24f},{0.68f,0.64f,0.58f},{0.42f,0.44f,0.48f},{0.66f,0.50f,0.32f},{0.34f,0.36f,0.40f}};
    for (uint32_t i = 0; i < w->n_bldgs; i++) {
        const float* c = bc[NG_BLDGS[i].style % 5];
        w->bldgs[i] = (WldBldg){NG_BLDGS[i].x, NG_BLDGS[i].z, NG_BLDGS[i].w, NG_BLDGS[i].d, NG_BLDGS[i].h, c[0], c[1], c[2]};
    }
    for (uint32_t i = 0; i < w->n_waters; i++)
        w->waters[i] = (WldWater){NG_WATERS[i][0], NG_WATERS[i][1], NG_WATERS[i][2], NG_WATERS[i][3]};
    for (uint32_t i = 0; i < w->n_trees; i++) w->trees[i] = (WldTree){NG_TREES[i].x, NG_TREES[i].z};
}
