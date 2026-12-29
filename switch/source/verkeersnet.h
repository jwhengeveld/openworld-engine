// De straten als net van kruispunten, en een rooster om snel te weten welke wegen en gebouwen ergens in de buurt zijn.
// Alles staat in vaste blokken; na net_bouw wordt er niets meer aangevraagd.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include "spelgegevens.h"
#include "wereld.h"

#define NET_RAND_X 1480.0f   // hier houdt de stad op
#define NET_RAND_Z 2380.0f
#define ROUTE_MAX 1400
#define ROUTE_STAP 4.0f

typedef struct { float x, z; } P2;
typedef struct {
    int n;                    // punten, ongeveer om de ROUTE_STAP meter, de laatste sluit aan op de eerste
    P2 p[ROUTE_MAX];
    float half[ROUTE_MAX];    // halve breedte van de baan
    float vaart[ROUTE_MAX];   // hoe hard je er hooguit doorheen kunt, in m/s
    uint8_t tegen[ROUTE_MAX]; // hier loopt de baan vlakbij ook de andere kant op: rechts houden
    float lengte;
} Route;

// Bouwt het net en het rooster voor een stad. Mag lang duren; gebeurt voor het rijden.
void vnet_bouw(const Wereld* w);
const Wereld* vnet_van(void);  // de stad waar het net nu bij hoort
int vnet_knopen(void);        // knopen in het grootste aaneengesloten deel
P2 vnet_plek(int knoop);
// Dichtstbijzijnde knoop die bij het grote geheel hoort, of -1.
int vnet_dichtst(float x, float z);
int vnet_buur(int knoop, int i);   // -1 als er niet zoveel zijn
// Rondje langs de punten van een baan, over de straten. false als het niet lukt.
bool vnet_route(const BaanDef* b, Route* uit);
// Rekent voor elke knoop uit welke kant op je naar doel moet; vnet_heen geeft de volgende knoop.
void vnet_wijs(int doel);
int vnet_heen(int knoop);

// Meters tot het wegdek, 0 als je erop staat; hooguit 8.
float weg_afstand(float x, float z);
// Duwt een rondje uit de gebouwen. Geeft true met de richting waarin geduwd is.
bool gebouw_duw(float* x, float* z, float straal, float* nx, float* nz);
// Staat er een gebouw tussen a en b?
bool gebouw_tussen(float ax, float az, float bx, float bz);
// Hoeveel vrije ruimte er rond een punt is, hooguit meest.
float gebouw_ruimte(float x, float z, float meest);
