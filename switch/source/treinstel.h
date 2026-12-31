// De treinen: sporen, dienstregeling, bakken, draaistellen, overwegen en de cabine, uit rij/trein.bin (gemaakt door tools/switch/opname/rij.mjs).
// Hier wordt gelezen en getekend; het rijden staat in treinen.c.
#pragma once
#include "rijtuig.h"

typedef struct { Spoor s; float (*dicht)[2]; int dn; } TreinSpoor;          // dicht: van en tot waar hij in een tunnel zit
typedef struct { float kop, mid, draai[3], deelt, hoog, diep; } TreinMaat;  // zie TYPE in game/engine/spoor/soorten.js
typedef struct { float van, duur, s, d, ta; } Stuk;                         // van stilstand tot stilstand
typedef struct { int spoor, n; Stuk* v; } Deel;
typedef struct { int type, n, delen; float regel, ronde, fase; Deel d[2]; } Dienst;
typedef struct { const char* naam; int spoor, type, n, stops, stop[4]; float regel; } TreinRit;
typedef struct { float x, z, c, s, w, l, stand; int punten, bomen, lampen, bn; struct { int spoor; float s; } p[16]; float (*boom)[4]; Ding *b, *lamp; bool dicht; } Overweg;
extern TreinSpoor* g_tspoor; extern int g_tsporen;
extern TreinMaat g_tmaat[4];
extern Dienst* g_dienst; extern int g_diensten;
extern TreinRit* g_trit; extern int g_tritten;
extern Overweg* g_over; extern int g_overwegen;

void treinstel_begin(const char* map);     // zonder bestand zijn er gewoon geen treinen
void treinstel_einde(void);
void treinstel_leeg(void);
static inline float trein_lang(int type, int n) { return g_tmaat[type].kop * 2 + g_tmaat[type].mid * (float)(n - 2); }
typedef struct { float x, y, z, h, op, L; bool er; } BakStand;
// kop op s; open: hoe ver de deuren open zijn, rechts boven 0 en links eronder. Met cabine wordt de voorste bak niet getekend. Geeft de voorste bak
BakStand treinstel_zet(int type, int n, int spoor, float s, float open, float regel, bool cabine);
BakStand treinstel_kop(int type, int spoor, float s);          // waar de voorste bak dan staat
void treinstel_cabine(int type, const BakStand* b, float hendel);
bool treinstel_scherm(int welk, float uit[3]);   // waar een scherm van de cabine is: -1 links, 0 midden, 1 rechts; alleen als die getekend wordt
void treinstel_teken(int keer);            // van leven_teken
