// Landen, uitbreidingen en losse spellen uit het aanbod (aanbod.json). Wat aan staat gaat mee als het spel opent; web.c
// haalt het dan zo nodig op. Een land komt vanzelf mee met een stad en is niet aan of uit te zetten.
#pragma once
#include <stdbool.h>
#include "steden.h"

#define MAX_EXTRAS 64

typedef struct {
    char id[32], naam[48], uitleg[160];
    char basis[200];            // de map switch/ van het pakket; leeg = nu niet op te halen
    char hier[16], daar[16];    // versies: op de SD-kaart en in het aanbod; leeg = is er niet of niet bekend
    bool land, spel, aan;
} Extra;

extern Extra g_extras[MAX_EXTRAS];
extern int g_n_extras;

void extras_begin(const char* sd);
void extras_zoek(void);  // kijkt opnieuw wat er op de kaart staat
// Landen, uitbreidingen en spellen uit aanbod.json; geeft het aantal, of -1. Alleen lezen, voor de draad die ophaalt.
int extras_lees(const char* json, Extra* uit, int max);
void extras_aanbod(const Extra* lijst, int n);
// Aan of uit, en dat onthouden. false als dat niet lukt.
bool extras_zet(Extra* e, bool aan);
// Het land bij deze regio ("Utrecht, NL"), of NULL.
Extra* extras_land(const char* regio);
