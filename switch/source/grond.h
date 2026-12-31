// Waar je op staat en waar je tegenaan botst, per tegel van 250 m. Rekent hetzelfde als game/engine/kern/{ondergrond,botsing}.js.
#pragma once
#include <stdbool.h>

typedef struct { float h; int soort; bool dek; } Vloer;

bool grond_begin(const char* map);
void grond_einde(void);
void grond_plek(float x, float z);               // houdt de tegels rondom binnen
bool grond_haal(float dichterbij);               // op de hulpdraad; false als er niets te lezen valt dat dichterbij is
bool grond_er(float x, float z);                 // staat de tegel er al?
Vloer grond(float x, float z, float y);          // y = de voeten; onder of op een brug
// Duwt een cirkel uit de muren. nx en nz: de kant van de laatste muur.
bool grond_bots(float* x, float* z, float r, float y, float hoog, float* nx, float* nz);
float grond_zicht(float x0, float y0, float z0, float x1, float y1, float z1);  // 0..1: tot waar er geen muur staat
