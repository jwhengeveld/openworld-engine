// De kaart van de stad en alles wat erop staat: straten, plekken, bus- en tramlijnen, races en kartbanen (spel.bin, gemaakt door
// tools/switch/opname/spel.mjs). Tekent de kleine kaart in de hoek en het grote kaartscherm, en houdt bij waar je heen wilt.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include "invoer.h"

typedef struct { const char* naam; float x, z; } Punt;
typedef struct { const char* naam; float s; } Halte;                       // s: hoe ver langs de lijn
typedef struct { const char *nr, *naar; int soort; uint32_t kleur; float (*p)[4]; int n; Halte* h; int hn; } Lijn;   // soort: 0 bus, 1 tram; p: x, y, z, s
typedef struct { const char *naam, *tekst; int rondes; float* p; int n; } Baan;   // race: x, z per punt; kartbaan: x, z, breedte
typedef struct {
    float x, z, m; int b, h;               // het plaatje: linksboven, meters per beeldpunt
    Punt* straat; int straten;             // alleen straten waar je heen kunt, op alfabet
    Punt* plek; int plekken;
    Punt ziekenhuis;
    Lijn* lijn; int lijnen;
    Baan* race; int races;
    Baan* kart; int karts;
} KaartGegevens;
extern KaartGegevens g_kaart;

bool kaart_begin(const char* map);         // false: deze stad heeft nog geen kaart
void kaart_einde(void);
bool kaart_er(void);
const char* kaart_straat(float x, float z);   // de straat waar je bent, of ""

// Waar je heen wilt. De route loopt over de weg en wordt opnieuw gezocht als je anders rijdt.
void doel_zet(float x, float z, const char* naam);
void doel_pad(const float (*p)[2], int n, bool stip);   // een vaste route, bijvoorbeeld van een buslijn; stip: aan het eind moet je zijn
void doel_weg(void);
bool doel_er(void);
bool doel_punt(float ver, float* x, float* z);   // waar de route over zoveel meter is
float doel_ver(void);                      // meters over de weg, of rechtdoor zolang er geen route is
void doel_stap(float dt, float x, float z);
void kaart_klein(float x, float z, float h);

typedef enum { KAART_DOOR, KAART_DICHT, KAART_REIS } KaartVraag;
void kaart_open(float x, float z);
KaartVraag kaart_scherm(const Invoer* k, float dt, float* x, float* z);   // KAART_REIS: de speler wil meteen naar x, z
void kaart_teken(float x, float z, float h);
