// Landen en uitbreidingen uit het aanbod (aanbod.json). De webversie draait hun code; dit programma leest alleen het
// kleine switch/lijst.json van het pakket, met kleuren en keuzes die het zelf kan tekenen. Dat lijstje is het hele pakket.
#pragma once
#include <stdbool.h>
#include "steden.h"

#define MAX_EXTRAS 64
#define EXTRA_MAX_BYTES 1024

typedef struct {
    char id[32], naam[48], uitleg[160];
    char basis[200];            // de map switch/ van het pakket
    char hier[16], daar[16];    // versies: op de SD-kaart en in het aanbod; leeg = is er niet
    char json[EXTRA_MAX_BYTES + 1], nieuw[EXTRA_MAX_BYTES + 1];
    bool land, aan, niet;       // niet = er is niets voor de Switch
} Extra;

// Wat er nu geldt: alles wat aan staat, en het land van de stad.
typedef struct {
    bool muts, sport, links, politie, plaat;
    float muts_k[3], lak[3], streep[3], plaat_k[3];
} Uiterlijk;

extern Extra g_extras[MAX_EXTRAS];
extern int g_n_extras;
extern Uiterlijk g_uiterlijk;

void extras_begin(const char* sd);
// Landen en uitbreidingen uit aanbod.json; geeft het aantal, of -1. Alleen lezen, voor de draad die ophaalt.
int extras_lees(const char* json, Extra* uit, int max);
// Kijkt het lijstje van een pakket na en bewaart het in e->nieuw.
bool extras_lijstje(const char* json, Extra* e);
// Voegt het aanbod samen met wat er al is; bijwerken = een nieuwere versie meteen bewaren.
void extras_aanbod(const Extra* lijst, int n, bool bijwerken);
// Aan of uit. Staat het er nog niet, dan komt het eerst op de SD-kaart. false als dat niet lukt.
bool extras_zet(Extra* e, bool aan);
// Het land bij deze regio ("Utrecht, NL"), of NULL.
Extra* extras_land(const char* regio);
// Zet g_uiterlijk goed voor een stad; haalt het land er de eerste keer vanzelf bij.
void extras_pas(const char* regio);
