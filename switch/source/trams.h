// De trams die over de sporen van de stad rijden: op tijd remmen, stoppen bij de haltes, deuren open en dicht, en keren aan het eindpunt.
#pragma once
#include <stdbool.h>
#include "rijtuig.h"

#define MAX_TRAM 16
#define BAKKEN 7
#define TRAM_L 40.3f
typedef struct {
    int k, laatst;                         // op welk spoor, en bij welke halte hij het laatst stond
    float s, v, open, wacht, kant, vrij, vast;   // s: waar de neus is; vrij: meters tot wat ervoor zit
    float hendel;                          // -1 remmen .. 1 rijden, voor de hendel in de cabine
    bool opening, mijn;                    // mijn: de speler rijdt hem
    struct { float x, y, z, h, op; bool er; } m[BAKKEN];
} Tram;
extern Tram g_tram[MAX_TRAM]; extern int g_trams;

void trams_begin(void);
void trams_stap(float dt);
void trams_teken(void);
Tram* tram_neem(int k, float s);           // zet een tram klaar voor de speler; trams in de weg gaan weg
void tram_los(void);
float tram_mag(int k, float s);            // hoe hard het hier mag
int tram_halte(const Tram* t);             // de volgende halte, of -1
void tram_keer(Tram* t);                   // de achterkant wordt de voorkant
int trams_dozen(float (*uit)[4], int max); // x, z, richting en halve lengte van elke bak in de buurt, en waar hij zo is
void spoor_opzij(const Spoor* p, float s, float opzij, float uit[4]);   // hetzelfde voor een los spoor, zoals dat van de trein
void spoor_naast(int k, float s, float opzij, float uit[4]);   // x, y, z en richting; opzij: naar rechts
