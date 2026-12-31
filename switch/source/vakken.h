// De stad in vakken van 125 m: wat dichtbij komt wordt op een hulpdraad gelezen, wat ver weg is gaat weer weg.
#pragma once
#include "schilder.h"

bool vakken_begin(const char* map);
void vakken_einde(void);
void vakken_plek(float x, float z, float vx, float vz);  // waar de speler is en hoe hard hij gaat
// Eén keer per beeld: zet hooguit zoveel bytes op de videokaart en ruimt op. Geeft terug hoeveel vakken er nog onderweg zijn.
int vakken_kaart(uint32_t bytes);
void vakken_teken(void);
