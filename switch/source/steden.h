// Welke steden er zijn: wat er op de SD-kaart staat (als pakket van het spel, zie web.h) en wat het aanbod noemt.
// Gebruikt alleen gewone C, zodat de proeven in switch/test dezelfde code op een computer kunnen draaien.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define MAX_STEDEN 200

typedef struct {
    char id[32], naam[48], regio[48];
    char basis[200];    // de map switch/ van het pakket; leeg = nu niet op te halen
    char hier[16];      // de versie op de SD-kaart; leeg = staat er niet
    char daar[16];      // de versie in het aanbod; leeg = niet bekend
    // hetzelfde voor de stad zoals ons eigen programma hem tekent, zonder Brewser (stadspel.h)
    char eigen_hier[16], eigen_daar[16];
    uint16_t eigen_mb;  // hoe groot die is
    bool eigen;         // deze stad speelt zonder Brewser; hier en daar gaan dan daarover
} Stad;

extern Stad g_steden[MAX_STEDEN];
extern int g_n_steden;

// Kijkt opnieuw wat er op de kaart staat en voegt het laatste aanbod toe.
void steden_zoek(void);
// true: altijd via Brewser, ook als het zonder kan.
void steden_brewser(bool altijd);
void steden_aanbod(const Stad* lijst, int n);
int steden_index(const char* id);
bool steden_nieuwer(const Stad* s);  // er staat een nieuwere versie klaar

bool steden_id_goed(const char* id);
bool pad_goed(const char* pad);      // alleen letters, cijfers en -_./ en nooit buiten de map
bool sha_goed(const char* sha256);
bool versie_goed(const char* versie);  // begint met een cijfer, dan cijfers en punten
int versie_vergelijk(const char* a, const char* b);
