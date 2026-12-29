// Alles van het spel dat geen programma is: spelsoorten, teksten, banen en hoe de karts rijden. Staat in spel.json, in
// het programma en (als er een nieuwere is opgehaald) op de SD-kaart. Een nieuw spel of een nieuwe baan vraagt zo geen
// nieuw programma.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define SG_FORMAAT 1
#define SG_MAX_BYTES (256 * 1024)
#define SG_MAX_SPELLEN 6
#define SG_MAX_BANEN 64
#define SG_MAX_PUNTEN 40
#define SG_BANEN_LIJST 6   // zoveel banen past er in het startscherm

enum { MODE_KART = 0, MODE_FREE = 1, MODE_POLICE = 2, MODE_AANTAL };
typedef enum { THEMA_DAG = 0, THEMA_SCHEMER, THEMA_NACHT, THEMA_AANTAL } Thema;

typedef struct {
    char id[16], naam[32], kort[56], lang[256];
    int soort;           // MODE_...
    int anderen, ronden;  // karts van de computer, en ronden bij een race
    bool spullen;
    float vaart;         // hoe hard de computer rijdt, 1 is even hard als jij
} SpelDef;
typedef struct { float x, z; } BaanPunt;
typedef struct { char stad[32], naam[40]; Thema thema; int n; BaanPunt p[SG_MAX_PUNTEN]; } BaanDef;
typedef struct { float top, gas, rem, uitrol, sturen, driften, gras; } Rijden;
typedef struct {
    char versie[16];
    SpelDef spellen[SG_MAX_SPELLEN]; int n_spellen;
    BaanDef banen[SG_MAX_BANEN]; int n_banen;
    Rijden rijden;
} Spelgegevens;

extern Spelgegevens g_sg;
extern bool g_sg_van_kaart;  // de versie van de SD-kaart is in gebruik

bool spelgegevens_lees(const char* json, Spelgegevens* uit);
// Neemt de nieuwste goede van de SD-kaart en het programma. Is er geen, dan een klein vast spel.
void spelgegevens_begin(const char* sd, const char* rom);
bool spelgegevens_klaar_voor(const char* sd, char* half, size_t maat);
// Kijkt het halve bestand na en zet het op zijn plek; pas bij spelgegevens_begin wordt het gebruikt.
bool spelgegevens_zet(const char* sd);
// De banen van een stad: nummers in g_sg.banen. Heeft de stad er geen, dan de algemene.
int banen_van(const char* stad, int uit[SG_BANEN_LIJST]);
