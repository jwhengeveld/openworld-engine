// Zie vakken.h.
#include "vakken.h"
#include "draad.h"
#include "grond.h"
#include "leven.h"
#include "platen.h"
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define VAK 125.0f
#define DICHT 215.0f   // binnen deze afstand hoort alles er te staan
#define WEG 330.0f     // en hierbuiten gaat het weg

enum { LEEG, GEVRAAGD, GELEZEN, STAAT, KAPOT };
typedef struct { int32_t x, y; atomic_int stand; Ding* d; uint32_t n, op_kaart; } Blok;
static Blok* s_b; static uint32_t s_n;
static Blok s_vast;
static char s_map[512];
static Draad* s_draad; static atomic_bool s_stop;
static _Atomic float s_x, s_z;

static bool lees(Blok* b, const char* pad) {
    Pak p;
    if (!pak_open(&p, pad)) return false;
    const uint32_t n = pak_u32(&p);
    b->n = 0; b->op_kaart = 0;
    b->d = n < 20000 ? calloc(n + 1, sizeof(Ding)) : NULL;
    if (b->d) while (b->n < n && ding_lees(&b->d[b->n], &p)) b->n++;
    const bool goed = b->d && b->n == n;
    pak_dicht(&p);
    if (!goed) fprintf(stderr, "vak niet goed: %s (%u van %u)\n", pad, b->n, n);
    return goed;
}
static float ver(const Blok* b, float x, float z) {
    const float x0 = (float)b->x * VAK, z0 = -(float)(b->y + 1) * VAK;
    const float dx = fmaxf(0, fmaxf(x0 - x, x - x0 - VAK)), dz = fmaxf(0, fmaxf(z0 - z, z - z0 - VAK));
    return sqrtf(dx * dx + dz * dz);
}
static void werk(void* arg) {
    (void)arg;
    while (!atomic_load(&s_stop)) {
        Blok* beste = NULL; float d = 1e9f;
        const float x = atomic_load(&s_x), z = atomic_load(&s_z);
        for (uint32_t i = 0; i < s_n; i++) if (atomic_load(&s_b[i].stand) == GEVRAAGD) { const float v = ver(&s_b[i], x, z); if (v < d) { d = v; beste = &s_b[i]; } }
        if (grond_haal(d) || leven_haal()) continue;   // de grond onder de voeten gaat voor
        if (beste) {
            char pad[600];
            snprintf(pad, sizeof(pad), "%s/vak/%d_%d.bin", s_map, beste->x, beste->y);
            const bool goed = lees(beste, pad);
            atomic_store(&beste->stand, goed ? GELEZEN : KAPOT);
            if (!platen_haal()) draad_slaap(1);  // en om en om een plaat
        } else if (!platen_haal()) draad_slaap(8);
    }
}
bool vakken_begin(const char* map) {
    snprintf(s_map, sizeof(s_map), "%s", map);
    char pad[600];
    snprintf(pad, sizeof(pad), "%s/vast.bin", map);
    if (!lees(&s_vast, pad)) return false;
    for (uint32_t i = 0; i < s_vast.n; i++) vorm_kaart(&s_vast.d[i].v);
    s_n = g_stad.vakken;
    s_b = calloc(s_n + 1, sizeof(Blok));
    if (!s_b) return false;
    for (uint32_t i = 0; i < s_n; i++) { s_b[i].x = g_stad.vak[i][0]; s_b[i].y = g_stad.vak[i][1]; }
    atomic_store(&s_stop, false);
    s_draad = draad_start(werk, NULL, 1, false);
    return s_draad != NULL;
}
static void leeg(Blok* b) { for (uint32_t i = 0; i < b->n; i++) ding_weg(&b->d[i]); free(b->d); b->d = NULL; b->n = b->op_kaart = 0; }
void vakken_einde(void) {
    atomic_store(&s_stop, true);
    draad_wacht(s_draad); s_draad = NULL;
    for (uint32_t i = 0; i < s_n; i++) leeg(&s_b[i]);
    leeg(&s_vast);
    free(s_b); s_b = NULL; s_n = 0;
}
// De verre stad wijkt voor een tegel als alle vakken daarin er staan.
static void masker(const Blok* b) {
    const int tx = (int)floorf((float)b->x / 2), ty = (int)floorf((float)b->y / 2);
    bool heel = true;
    for (uint32_t i = 0; i < s_n && heel; i++)
        if ((int)floorf((float)s_b[i].x / 2) == tx && (int)floorf((float)s_b[i].y / 2) == ty) { const int q = atomic_load(&s_b[i].stand); heel = q == STAAT || q == KAPOT; }
    if (heel != schilder_staat(tx, ty)) schilder_masker(tx, ty, heel);
}
void vakken_plek(float x, float z, float vx, float vz) {
    // vooruitkijken in de rijrichting: anderhalve seconde
    x += vx * 1.5f; z += vz * 1.5f;
    atomic_store(&s_x, x); atomic_store(&s_z, z);
    for (uint32_t i = 0; i < s_n; i++) {
        Blok* b = &s_b[i];
        const int st = atomic_load(&b->stand);
        const float d = ver(b, x, z);
        if (st == LEEG && d < DICHT) atomic_store(&b->stand, GEVRAAGD);
        else if (st == GEVRAAGD && d > WEG) { int q = GEVRAAGD; atomic_compare_exchange_strong(&b->stand, &q, LEEG); }
        else if ((st == STAAT || st == GELEZEN) && d > WEG) { atomic_store(&b->stand, LEEG); masker(b); leeg(b); return; }  // één per beeld
    }
}
int vakken_kaart(uint32_t bytes) {
    int nog = 0;
    uint32_t op = 0;
    for (uint32_t i = 0; i < s_n; i++) {
        Blok* b = &s_b[i];
        const int st = atomic_load(&b->stand);
        if (st == GEVRAAGD) nog++;
        if (st != GELEZEN) continue;
        while (b->op_kaart < b->n && op < bytes) { op += b->d[b->op_kaart].v.bytes; vorm_kaart(&b->d[b->op_kaart++].v); }
        if (b->op_kaart == b->n) { atomic_store(&b->stand, STAAT); masker(b); for (uint32_t k = 0; k < b->n; k++) schilder_platen(b->d[k].stof); } else nog++;
        if (op >= bytes) break;
    }
    if (op < bytes && !leven_kaart()) platen_kaart();
    return nog;
}
void vakken_teken(void) {
    for (uint32_t i = 0; i < s_vast.n; i++) schilder_ding(&s_vast.d[i]);
    for (uint32_t i = 0; i < s_n; i++) { const int st = atomic_load(&s_b[i].stand); if (st == GELEZEN || st == STAAT) for (uint32_t k = 0; k < s_b[i].op_kaart; k++) schilder_ding(&s_b[i].d[k]); }
}
