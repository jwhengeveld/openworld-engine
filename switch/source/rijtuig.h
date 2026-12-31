// Trams, karts en kartbanen: de sporen met hun haltes (rij.bin) en de modellen in rij/, gemaakt door tools/switch/opname/rij.mjs. Hier wordt
// alleen gelezen en getekend; het rijden staat in trams.c en kart.c.
#pragma once
#include "schilder.h"

typedef struct { const char* naam; float s, a, b, kant, w0, w1, eind; } Station;   // s: waar de voorkant stopt; a..b en w0..w1: het perron, langs en opzij
typedef struct { const char *nr, *naar; float (*p)[4], L; int n; Station* st; int sn; } Spoor;   // p: x, y, z, s
extern Spoor* g_spoor; extern int g_sporen;
enum { R_X, R_Y, R_Z, R_W, R_H, R_K, R_WAL, R_DEK, RIJ_KOL = R_DEK + 11 };         // één rij van een kartbaan, om de twee meter
typedef struct {
    float (*r)[RIJ_KOL], L; int n;
    float (*munt)[3], (*kist)[3], (*plaat)[4], (*schans)[4]; int munten, kisten, platen, schansen;
    Ding* d; int dn;
} KartBaan;
extern KartBaan g_baan;

void rijtuig_begin(const char* map);       // zonder rij.bin zijn er gewoon geen trams
void rijtuig_einde(void);
bool rijtuig_baan(int nr);                 // leest de karts en deze baan; false als het niet lukt. Onder 0: ruimt ze op
void spoor_plek(const Spoor* p, float s, float uit[3]);

// Tussen schilder_beeld en schilder_af, na rijtuig_leeg.
void rijtuig_leeg(void);
void rijtuig_bak(int soort, float x, float y, float z, float h, float op, const float vier[4]);
typedef struct { float x, y, z, h, op, rol, maat, stuur, weg, vlam; } KartStand;
bool rijtuig_scherm(int welk, float uit[3]);     // waar een scherm van de tafel is: -1 links, 0 midden, 1 rechts; alleen als die getekend wordt
void rijtuig_cabine(float x, float y, float z, float h, float op, float hendel);   // de tafel voorin; x, y, z van de voorste bak, hendel van -1 (remmen) tot 1
void rijtuig_kart(int nr, const KartStand* k);
void rijtuig_munt(bool kist, float x, float y, float z, float h, float maat);
void rijtuig_teken(int keer);              // van leven_teken
