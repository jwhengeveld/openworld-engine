// Het spel in de stad, zonder browser: laden, rijden, lopen, verkeer, beeld en meldingen. Kent het toestel niet.
#pragma once
#include <stdbool.h>
#include "invoer.h"

typedef enum { SPEL_DOOR, SPEL_STOP } SpelVraag;
bool stadspel_begin(const char* map);     // de map met basis.bin
SpelVraag stadspel_beeld(const Invoer in[MAX_SPELERS], float dt);
bool stadspel_speelt(void);               // het laden is klaar
const char* stadspel_fout(void);          // waarom het stopte, of NULL
void stadspel_einde(void);
void stadspel_reis(float x, float z);      // naar een andere plek, op de dichtstbijzijnde weg
