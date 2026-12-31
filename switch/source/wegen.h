// Het wegennet en een route daarover, zoals game/engine/wereld/net.js. Een route kiest op elke kruising zelf waar hij heen gaat.
#pragma once
#include "pak.h"

typedef struct { float x, y, z, ruim; } WegPunt;
typedef struct { uint32_t a, b; int k; bool een; uint32_t n; WegPunt* p; float L; } Weg;  // k: 0 snelweg .. 6 erf, 7 fietspad, 8+ stoep en voetpad
extern Weg* g_weg; extern uint32_t g_wegen;
bool wegen_lees(Pak* p);      // het laatste stuk van basis.bin
void wegen_einde(void);

typedef enum { W_AUTO, W_FIETS, W_VOET } WegVoor;
bool weg_mag(const Weg* e, WegVoor v);
typedef struct { float x, y, z, dx, dz, s, v; int k; } RoutePunt;
#define ROUTE 128
typedef struct {
    WegVoor voor; float opzij;     // opzij: extra plek naast de as, voor wie loopt
    uint32_t e, nog; int kant;     // nog: het volgende punt van weg e dat er nog niet bij staat
    RoutePunt p[ROUTE]; int n, i;
    float s; bool eind;
} Route;
// begint op weg e, op deel (0..1) daarvan
void route_begin(Route* r, WegVoor voor, float opzij, uint32_t e, int kant, float deel);
void route_verder(Route* r);       // zorgt dat er altijd 70 m vooruit ligt
void route_op(Route* r, float s, RoutePunt* uit);
// dichtstbijzijnde rijweg; geeft false als er binnen r niets is
bool weg_bij(float x, float z, float r, WegVoor voor, uint32_t* e, uint32_t* k, float* px, float* py, float* pz, float* h);
// De kortste rit over de weg van (x0, z0) naar (x1, z1): zet de punten in uit en geeft hoeveel, of 0 als er geen weg is. De snelste
// straten tellen lichter, en eenrichting telt mee.
int weg_zoek(float x0, float z0, float x1, float z1, float (*uit)[2], int max);
// een eigen dobbelsteen per draad
float kans(void);
